export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

export interface Source {
  document: string;
  chunk_id: number;
  content: string;
  score: number;
}

export interface ChatResponse {
  response: string;
  sources: Source[];
  conversation_id?: string;
}

export interface DocumentInfo {
  filename: string;
  size: number;
  upload_date?: string;
  chunk_count?: number;
}

export interface ChatRequest {
  message: string;
  conversation_history: ChatMessage[];
  conversation_id?: string;
  document_filter?: string;
}

// Conversation types
export interface MessageResponse {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  created_at: string;
}

export interface Conversation {
  id: string;
  title?: string;
  created_at: string;
  updated_at: string;
  messages: MessageResponse[];
}

export interface ConversationListItem {
  id: string;
  title?: string;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message?: string;
}

export interface ApiStatus {
  message: string;
  database_enabled: boolean;
}
