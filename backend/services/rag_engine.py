from typing import List, Dict, Optional
from models.schemas import ChatResponse, ChatMessage, Source
from services.embeddings import EmbeddingService
from services.ollama_client import OllamaClient

class RAGEngine:
    def __init__(self, embedding_service: EmbeddingService, ollama_client: OllamaClient):
        self.embedding_service = embedding_service
        self.ollama_client = ollama_client

    def create_context_from_sources(self, sources: List[Dict], max_context_length: int = 4000) -> str:
        """Create context string from retrieved sources"""
        context_parts = []
        current_length = 0

        for source in sources:
            content = source['content']
            document = source.get('metadata', {}).get('document', 'Unknown Document')

            # Truncate content if too long
            if len(content) > max_context_length - 100:  # Leave space for document name
                content = content[:max_context_length - 100] + "..."

            # Add source with document reference
            source_text = f"[Source: {document}]\n{content}\n"

            print(f"[DEBUG] Adding source: {document}, content length: {len(content)}, source_text length: {len(source_text)}")

            if current_length + len(source_text) > max_context_length:
                # If this is the first source and it's still too big, truncate it
                if len(context_parts) == 0:
                    max_first_source = max_context_length - 50
                    truncated_content = content[:max_first_source] + "..."
                    source_text = f"[Source: {document}]\n{truncated_content}\n"
                    context_parts.append(source_text)
                    print(f"[DEBUG] Truncated first source to {len(source_text)} characters")
                break

            context_parts.append(source_text)
            current_length += len(source_text)

        print(f"[DEBUG] Total context parts: {len(context_parts)}")
        return "\n".join(context_parts)

    def create_system_prompt(self) -> str:
        """Create system prompt for the LLM"""
        return """You are a helpful AI assistant that answers questions based on the provided context from PDF documents.

Instructions:
- Answer questions using ONLY the information provided in the context
- If the answer is not in the context, say "I don't have enough information in the provided documents to answer this question"
- Be concise and accurate
- Always cite which document you're referencing when possible
- If multiple documents contain relevant information, mention all relevant sources

Format your response in a natural, conversational way while being informative."""

    def format_conversation_history(self, history: List[ChatMessage]) -> List[Dict[str, str]]:
        """Format conversation history for Ollama chat API"""
        messages = []

        # Add system message
        messages.append({
            "role": "system",
            "content": self.create_system_prompt()
        })

        # Add conversation history
        for msg in history[-6:]:  # Keep last 6 messages for context
            messages.append({
                "role": msg.role,
                "content": msg.content
            })

        return messages

    async def generate_response(self, query: str, conversation_history: List[ChatMessage] = None, document_filter: str = None) -> ChatResponse:
        """Generate response using RAG approach"""
        if conversation_history is None:
            conversation_history = []

        # Step 1: Retrieve relevant documents (optionally filtered by document name)
        search_results = self.embedding_service.similarity_search(
            query=query,
            n_results=5,
            document_filter=document_filter
        )

        print(f"[DEBUG] Search results: {len(search_results)} documents found")
        if search_results:
            print(f"[DEBUG] First result score: {search_results[0].get('score', 'N/A')}")
            print(f"[DEBUG] First result structure: {search_results[0].keys()}")
            print(f"[DEBUG] First result content preview: {search_results[0].get('content', 'NO CONTENT')[:100]}...")

        # Step 2: Create context from retrieved documents
        context = self.create_context_from_sources(search_results)
        print(f"[DEBUG] Context length: {len(context)} characters")
        print(f"[DEBUG] Context preview: {context[:200]}...")

        # Step 3: Format sources for response
        sources = []
        for i, result in enumerate(search_results):
            source = Source(
                document=result['metadata']['document'],
                chunk_id=result['metadata']['chunk_id'],
                content=result['content'][:300] + "..." if len(result['content']) > 300 else result['content'],
                score=float(result['score'])
            )
            sources.append(source)

        # Step 4: Generate response using LLM
        if context.strip():
            # Use chat format if we have conversation history
            if conversation_history:
                messages = self.format_conversation_history(conversation_history)

                # Add the current query with context
                user_message = f"Context from documents:\n{context}\n\nQuestion: {query}"
                messages.append({
                    "role": "user",
                    "content": user_message
                })

                response_text = self.ollama_client.chat_response(messages)
            else:
                # Use simple generation for first message
                response_text = self.ollama_client.generate_response(
                    prompt=query,
                    context=context,
                    system_prompt=self.create_system_prompt()
                )
        else:
            response_text = "I don't have any relevant documents to answer your question. Please upload some PDF documents first."
            sources = []

        return ChatResponse(
            response=response_text,
            sources=sources
        )

    def get_relevant_context(self, query: str, max_sources: int = 3) -> tuple[str, List[Source]]:
        """Get relevant context and sources for a query (utility method)"""
        search_results = self.embedding_service.similarity_search(
            query=query,
            n_results=max_sources
        )

        context = self.create_context_from_sources(search_results)

        sources = []
        for result in search_results:
            source = Source(
                document=result['metadata']['document'],
                chunk_id=result['metadata']['chunk_id'],
                content=result['content'],
                score=float(result['score'])
            )
            sources.append(source)

        return context, sources