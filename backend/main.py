from fastapi import FastAPI, File, UploadFile, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
import os
import tempfile
from pathlib import Path
from typing import List, Optional
from sqlalchemy.orm import Session
from dotenv import load_dotenv

from models.schemas import (
    ChatRequest, ChatResponse, DocumentInfo,
    ConversationResponse, ConversationListItem, ConversationCreate, ConversationUpdate,
    MessageResponse, Source
)
from services.pdf_processor import PDFProcessor
from services.embeddings import EmbeddingService
from services.rag_engine import RAGEngine
from services.ollama_client import OllamaClient

# Load environment variables
load_dotenv()

app = FastAPI(title="PDF Chat RAG API", version="1.0.0")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize services
pdf_processor = PDFProcessor()
embedding_service = EmbeddingService()
ollama_client = OllamaClient()
rag_engine = RAGEngine(embedding_service, ollama_client)


# Database setup (optional - only if DATABASE_URL is set)
db_enabled = False
_get_db = None
Conversation = None
Message = None

Document = None

if os.getenv("DATABASE_URL"):
    try:
        from database.config import get_db, init_db
        from database.models import Conversation as ConvModel, Message as MsgModel, Document as DocModel
        init_db()
        db_enabled = True
        _get_db = get_db
        Conversation = ConvModel
        Message = MsgModel
        Document = DocModel
        print("Database connected successfully")
    except Exception as e:
        print(f"Database connection failed: {e}")
        print("Running without database - conversation history will not be persisted")
else:
    print("DATABASE_URL not set - running without database")


def get_db_session():
    """Get database session if available"""
    if db_enabled and _get_db:
        db = next(_get_db())
        try:
            yield db
        finally:
            db.close()
    else:
        yield None


@app.get("/")
async def root():
    return {
        "message": "PDF Chat RAG API is running",
        "database_enabled": db_enabled
    }


@app.post("/upload-pdf")
async def upload_pdf(file: UploadFile = File(...), db: Optional[Session] = Depends(get_db_session)):
    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    # Read file content
    file_content = await file.read()
    file_size = len(file_content)

    try:
        # Create temp file for PDF processing (pdf_processor needs a file path)
        with tempfile.NamedTemporaryFile(delete=False, suffix='.pdf') as tmp_file:
            tmp_file.write(file_content)
            tmp_path = tmp_file.name

        try:
            text_chunks = pdf_processor.extract_and_chunk(tmp_path)
            embedding_service.store_document(file.filename, text_chunks)
        finally:
            # Clean up temp file
            os.unlink(tmp_path)

        # Save document to database if enabled
        if db_enabled and db and Document:
            # Check if document already exists
            existing_doc = db.query(Document).filter(Document.filename == file.filename).first()
            if existing_doc:
                # Update existing document
                existing_doc.file_data = file_content
                existing_doc.file_size = file_size
                existing_doc.chunk_count = len(text_chunks)
            else:
                # Create new document
                doc = Document(
                    filename=file.filename,
                    file_data=file_content,
                    file_size=file_size,
                    chunk_count=len(text_chunks)
                )
                db.add(doc)
            db.commit()

        return {"message": f"PDF {file.filename} uploaded and processed successfully",
                "chunks": len(text_chunks)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, db: Optional[Session] = Depends(get_db_session)):
    try:
        conversation_history = request.conversation_history
        conversation = None

        # Get conversation history from DB if conversation_id provided
        if db_enabled and db and request.conversation_id and Conversation:
            conversation = db.query(Conversation).filter(Conversation.id == request.conversation_id).first()
            if conversation:
                conversation_history = [
                    {"role": msg.role, "content": msg.content}
                    for msg in conversation.messages
                ]

        # Generate response (with optional document filter)
        response = await rag_engine.generate_response(
            request.message,
            conversation_history,
            document_filter=request.document_filter
        )

        # Save to database if enabled
        if db_enabled and db and Conversation and Message:
            if not conversation:
                conversation = Conversation(
                    title=request.message[:50] + "..." if len(request.message) > 50 else request.message
                )
                db.add(conversation)
                db.flush()

            # Save user message
            user_msg = Message(
                conversation_id=conversation.id,
                role="user",
                content=request.message
            )
            db.add(user_msg)

            # Save assistant message with sources
            sources_data = [s.model_dump() for s in response.sources] if response.sources else None
            assistant_msg = Message(
                conversation_id=conversation.id,
                role="assistant",
                content=response.response,
                sources=sources_data
            )
            db.add(assistant_msg)
            db.commit()

            response.conversation_id = conversation.id

        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/documents", response_model=List[DocumentInfo])
async def list_documents(db: Optional[Session] = Depends(get_db_session)):
    try:
        documents = []
        # Get documents from database if enabled
        if db_enabled and db and Document:
            db_docs = db.query(Document).all()
            for doc in db_docs:
                documents.append(DocumentInfo(
                    filename=doc.filename,
                    size=doc.file_size
                ))
        return documents
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/documents/{filename}")
async def delete_document(filename: str, db: Optional[Session] = Depends(get_db_session)):
    try:
        embedding_service.delete_document(filename)

        # Delete from database if enabled
        if db_enabled and db and Document:
            doc = db.query(Document).filter(Document.filename == filename).first()
            if doc:
                db.delete(doc)
                db.commit()
            else:
                raise HTTPException(status_code=404, detail="Document not found")
        else:
            raise HTTPException(status_code=503, detail="Database not configured")

        return {"message": f"Document {filename} deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============ Conversation Endpoints ============

@app.get("/conversations", response_model=List[ConversationListItem])
async def list_conversations(db: Optional[Session] = Depends(get_db_session)):
    """List all conversations"""
    if not db_enabled or not db or not Conversation:
        raise HTTPException(status_code=503, detail="Database not configured")

    conversations = db.query(Conversation).order_by(Conversation.updated_at.desc()).all()

    result = []
    for conv in conversations:
        last_msg = conv.messages[-1].content if conv.messages else None
        result.append(ConversationListItem(
            id=conv.id,
            title=conv.title,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
            message_count=len(conv.messages),
            last_message=last_msg[:100] if last_msg else None
        ))

    return result


@app.post("/conversations", response_model=ConversationResponse)
async def create_conversation(data: ConversationCreate, db: Optional[Session] = Depends(get_db_session)):
    """Create a new conversation"""
    if not db_enabled or not db or not Conversation:
        raise HTTPException(status_code=503, detail="Database not configured")

    conversation = Conversation(title=data.title)
    db.add(conversation)
    db.commit()
    db.refresh(conversation)

    return ConversationResponse(
        id=conversation.id,
        title=conversation.title,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        messages=[]
    )


@app.get("/conversations/{conversation_id}", response_model=ConversationResponse)
async def get_conversation(conversation_id: str, db: Optional[Session] = Depends(get_db_session)):
    """Get a specific conversation with all messages"""
    if not db_enabled or not db or not Conversation:
        raise HTTPException(status_code=503, detail="Database not configured")

    conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    messages = []
    for msg in conversation.messages:
        sources = None
        if msg.sources:
            sources = [Source(**s) for s in msg.sources]
        messages.append(MessageResponse(
            id=msg.id,
            role=msg.role,
            content=msg.content,
            sources=sources,
            created_at=msg.created_at
        ))

    return ConversationResponse(
        id=conversation.id,
        title=conversation.title,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        messages=messages
    )


@app.patch("/conversations/{conversation_id}", response_model=ConversationResponse)
async def update_conversation(
    conversation_id: str,
    data: ConversationUpdate,
    db: Optional[Session] = Depends(get_db_session)
):
    """Update conversation title"""
    if not db_enabled or not db or not Conversation:
        raise HTTPException(status_code=503, detail="Database not configured")

    conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    conversation.title = data.title
    db.commit()
    db.refresh(conversation)

    return await get_conversation(conversation_id, db)


@app.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: str, db: Optional[Session] = Depends(get_db_session)):
    """Delete a conversation"""
    if not db_enabled or not db or not Conversation:
        raise HTTPException(status_code=503, detail="Database not configured")

    conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    db.delete(conversation)
    db.commit()

    return {"message": "Conversation deleted successfully"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
