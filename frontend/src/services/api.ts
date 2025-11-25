import axios from 'axios';
import { ChatRequest, ChatResponse, DocumentInfo, Conversation, ConversationListItem, ApiStatus } from '../types';

const API_BASE_URL = 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

export const apiService = {
  // Upload PDF file
  async uploadPDF(file: File): Promise<{ message: string; chunks: number }> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await api.post('/upload-pdf', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  // Send chat message
  async sendMessage(request: ChatRequest): Promise<ChatResponse> {
    const response = await api.post('/chat', request);
    return response.data;
  },

  // Get list of documents
  async getDocuments(): Promise<DocumentInfo[]> {
    const response = await api.get('/documents');
    return response.data;
  },

  // Delete document
  async deleteDocument(filename: string): Promise<{ message: string }> {
    const response = await api.delete(`/documents/${filename}`);
    return response.data;
  },

  // Health check
  async healthCheck(): Promise<ApiStatus> {
    const response = await api.get('/');
    return response.data;
  },

  // ============ Conversation API ============

  // List all conversations
  async getConversations(): Promise<ConversationListItem[]> {
    const response = await api.get('/conversations');
    return response.data;
  },

  // Get a specific conversation
  async getConversation(conversationId: string): Promise<Conversation> {
    const response = await api.get(`/conversations/${conversationId}`);
    return response.data;
  },

  // Create a new conversation
  async createConversation(title?: string): Promise<Conversation> {
    const response = await api.post('/conversations', { title });
    return response.data;
  },

  // Update conversation title
  async updateConversation(conversationId: string, title: string): Promise<Conversation> {
    const response = await api.patch(`/conversations/${conversationId}`, { title });
    return response.data;
  },

  // Delete a conversation
  async deleteConversation(conversationId: string): Promise<{ message: string }> {
    const response = await api.delete(`/conversations/${conversationId}`);
    return response.data;
  },
};
