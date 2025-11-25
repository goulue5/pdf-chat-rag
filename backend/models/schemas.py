from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime


class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str
    timestamp: Optional[str] = None


class ChatRequest(BaseModel):
    message: str
    conversation_history: List[ChatMessage] = []
    conversation_id: Optional[str] = None  # If provided, continue existing conversation
    document_filter: Optional[str] = None  # If provided, only search in this document


class Source(BaseModel):
    document: str
    chunk_id: int
    content: str
    score: float


class ChatResponse(BaseModel):
    response: str
    sources: List[Source]
    conversation_id: Optional[str] = None


class DocumentInfo(BaseModel):
    filename: str
    size: int
    upload_date: Optional[str] = None
    chunk_count: Optional[int] = None


class ProcessingStatus(BaseModel):
    status: str  # "processing", "completed", "error"
    message: str
    progress: Optional[float] = None


# Conversation schemas
class MessageResponse(BaseModel):
    id: int
    role: str
    content: str
    sources: Optional[List[Source]] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ConversationResponse(BaseModel):
    id: str
    title: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    messages: List[MessageResponse] = []

    class Config:
        from_attributes = True


class ConversationListItem(BaseModel):
    id: str
    title: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    message_count: int = 0
    last_message: Optional[str] = None

    class Config:
        from_attributes = True


class ConversationCreate(BaseModel):
    title: Optional[str] = None


class ConversationUpdate(BaseModel):
    title: str
