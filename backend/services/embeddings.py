import chromadb
from chromadb.config import Settings
from sentence_transformers import SentenceTransformer
from typing import List, Dict, Optional
import os
from pathlib import Path

class EmbeddingService:
    def __init__(self, model_name: str = "all-MiniLM-L6-v2", db_path: str = "./chroma_db"):
        self.model_name = model_name
        self.db_path = db_path

        # Initialize sentence transformer
        print(f"Loading embedding model: {model_name}")
        self.encoder = SentenceTransformer(model_name)

        # Initialize ChromaDB
        Path(db_path).mkdir(parents=True, exist_ok=True)
        self.chroma_client = chromadb.PersistentClient(path=db_path)

        # Get or create collection
        self.collection = self.chroma_client.get_or_create_collection(
            name="pdf_chunks",
            metadata={"description": "PDF document chunks with embeddings"}
        )

    def generate_embeddings(self, texts: List[str]) -> List[List[float]]:
        """Generate embeddings for a list of texts"""
        embeddings = self.encoder.encode(texts, normalize_embeddings=True)
        return embeddings.tolist()

    def store_document(self, document_name: str, chunks: List[Dict]) -> None:
        """Store document chunks with their embeddings in ChromaDB"""
        if not chunks:
            raise ValueError("No chunks to store")

        texts = [chunk['content'] for chunk in chunks]
        embeddings = self.generate_embeddings(texts)

        # Prepare data for ChromaDB
        ids = [f"{document_name}_{chunk['id']}" for chunk in chunks]
        metadatas = []

        for chunk in chunks:
            metadata = {
                "document": document_name,
                "chunk_id": chunk['id'],
                "start_idx": chunk.get('start_idx', 0),
                "end_idx": chunk.get('end_idx', 0),
                "source_path": chunk.get('source_path', ''),
                "content_length": len(chunk['content'])
            }
            metadatas.append(metadata)

        # Store in ChromaDB
        self.collection.add(
            embeddings=embeddings,
            documents=texts,
            metadatas=metadatas,
            ids=ids
        )

        print(f"Stored {len(chunks)} chunks for document: {document_name}")

    def similarity_search(self, query: str, n_results: int = 5, document_filter: Optional[str] = None) -> List[Dict]:
        """Search for similar chunks based on query"""
        # Generate embedding for query
        query_embedding = self.generate_embeddings([query])[0]

        # Prepare where clause for filtering
        where_clause = None
        if document_filter:
            where_clause = {"document": document_filter}

        # Search in ChromaDB
        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=n_results,
            where=where_clause
        )

        # Format results
        formatted_results = []
        for i in range(len(results['ids'][0])):
            result = {
                'id': results['ids'][0][i],
                'content': results['documents'][0][i],
                'metadata': results['metadatas'][0][i],
                'score': 1 - results['distances'][0][i]  # Convert distance to similarity score
            }
            formatted_results.append(result)

        return formatted_results

    def delete_document(self, document_name: str) -> None:
        """Delete all chunks for a specific document"""
        # Get all chunks for this document
        results = self.collection.get(
            where={"document": document_name}
        )

        if results['ids']:
            self.collection.delete(ids=results['ids'])
            print(f"Deleted {len(results['ids'])} chunks for document: {document_name}")
        else:
            print(f"No chunks found for document: {document_name}")

    def list_documents(self) -> List[Dict]:
        """List all documents in the database"""
        results = self.collection.get()
        documents = {}

        for metadata in results['metadatas']:
            doc_name = metadata['document']
            if doc_name not in documents:
                documents[doc_name] = {
                    'name': doc_name,
                    'chunk_count': 0
                }
            documents[doc_name]['chunk_count'] += 1

        return list(documents.values())

    def get_collection_stats(self) -> Dict:
        """Get statistics about the collection"""
        count = self.collection.count()
        return {
            'total_chunks': count,
            'model_name': self.model_name,
            'db_path': self.db_path
        }