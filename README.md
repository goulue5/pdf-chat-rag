# PDF Chat RAG

A full-stack application to chat with your PDF documents using RAG (Retrieval-Augmented Generation) with a local LLM.

![Demo Screenshot](screenshots/demo.png)
<!-- Add your screenshots in a /screenshots folder -->

## Features

- **PDF Upload**: Drag & drop PDF documents
- **Semantic Search**: Vector embeddings with ChromaDB
- **Local LLM**: Powered by Ollama (Llama 3.2)
- **Document Filtering**: Query specific documents or search all
- **Conversation History**: Persistent storage with PostgreSQL/Supabase
- **Source Citations**: See which passages were used to generate answers
- **Modern UI**: Clean React interface

## Tech Stack

| Backend | Frontend |
|---------|----------|
| FastAPI | React 18 |
| ChromaDB | TypeScript |
| Sentence Transformers | Vite |
| Ollama | Axios |
| PostgreSQL/Supabase | |
| SQLAlchemy | |

## Prerequisites

- Python 3.11+
- Node.js 18+
- [Ollama](https://ollama.ai/) installed
- PostgreSQL database (optional)

## Quick Start

### 1. Clone & Setup

```bash
git clone https://github.com/YOUR_USERNAME/pdf-chat-rag.git
cd pdf-chat-rag
```

### 2. Backend

```bash
cd backend
python -m venv myenv
source myenv/bin/activate  # Windows: myenv\Scripts\activate
pip install -r requirements.txt

# Configure (optional - for conversation persistence)
cp .env.example .env
# Edit .env with your database URL

python main.py
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

### 4. Ollama

```bash
ollama pull llama3.2
ollama serve
```

## Usage

1. Open `http://localhost:5173`
2. Upload a PDF (drag & drop)
3. Select a document filter (optional)
4. Ask questions about your documents

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/upload-pdf` | Upload and process a PDF |
| `POST` | `/chat` | Send a message |
| `GET` | `/documents` | List documents |
| `DELETE` | `/documents/{filename}` | Delete a document |
| `GET` | `/conversations` | List conversations |
| `GET` | `/conversations/{id}` | Get conversation |

## Project Structure

```
.
├── backend/
│   ├── main.py              # FastAPI app
│   ├── database/            # Models & config
│   ├── models/              # Pydantic schemas
│   └── services/
│       ├── embeddings.py    # ChromaDB
│       ├── rag_engine.py    # RAG logic
│       ├── pdf_processor.py # PDF extraction
│       └── ollama_client.py # LLM client
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── services/
│   │   └── types.ts
│   └── package.json
└── README.md
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL URL | None |
| `OLLAMA_HOST` | Ollama API | `http://localhost:11434` |
| `OLLAMA_MODEL` | Model name | `llama3.2` |
| `EMBEDDING_MODEL` | Embeddings | `all-MiniLM-L6-v2` |

## Troubleshooting

**Ollama not responding:**
```bash
ollama list    # Check if running
ollama serve   # Start if needed
```

**Database connection failed:**
- Check your `DATABASE_URL` in `.env`
- The app works without a database (no conversation history)

## License

MIT

## Author

Matteo Khan
