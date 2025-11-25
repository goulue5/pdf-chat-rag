import { useState, useRef, useEffect } from 'react';
import { Send, RotateCcw, FileText } from 'lucide-react';
import { ChatMessage, Source, DocumentInfo } from '../types';
import { apiService } from '../services/api';
import { MessageList } from './MessageList';

interface ChatInterfaceProps {
  hasDocuments: boolean;
  documents: DocumentInfo[];
  conversationId?: string;
  onConversationCreated: (conversationId: string) => void;
  onNewConversation: () => void;
  dbEnabled: boolean;
}

export const ChatInterface = ({
  hasDocuments,
  documents,
  conversationId,
  onConversationCreated,
  onNewConversation,
  dbEnabled
}: ChatInterfaceProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sources, setSources] = useState<{ [key: number]: Source[] }>({});
  const [currentConversationId, setCurrentConversationId] = useState<string | undefined>(conversationId);
  const [selectedDocument, setSelectedDocument] = useState<string>('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load conversation when conversationId changes
  useEffect(() => {
    const loadConversation = async () => {
      if (conversationId && dbEnabled) {
        try {
          const conversation = await apiService.getConversation(conversationId);
          const loadedMessages: ChatMessage[] = conversation.messages.map(msg => ({
            role: msg.role,
            content: msg.content
          }));
          setMessages(loadedMessages);

          // Load sources for assistant messages
          const loadedSources: { [key: number]: Source[] } = {};
          conversation.messages.forEach((msg, index) => {
            if (msg.role === 'assistant' && msg.sources && msg.sources.length > 0) {
              loadedSources[index] = msg.sources;
            }
          });
          setSources(loadedSources);
          setCurrentConversationId(conversationId);
        } catch (error) {
          console.error('Error loading conversation:', error);
        }
      } else if (!conversationId) {
        // New conversation
        setMessages([]);
        setSources({});
        setCurrentConversationId(undefined);
      }
    };

    loadConversation();
  }, [conversationId, dbEnabled]);

  const sendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      role: 'user',
      content: inputMessage.trim(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    if (textareaRef.current) {
      textareaRef.current.style.height = '24px';
    }

    try {
      const response = await apiService.sendMessage({
        message: inputMessage.trim(),
        conversation_history: messages,
        conversation_id: currentConversationId,
        document_filter: selectedDocument || undefined,
      });

      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response.response,
      };

      setMessages(prev => [...prev, assistantMessage]);

      if (response.sources && response.sources.length > 0) {
        setSources(prev => ({
          ...prev,
          [messages.length + 1]: response.sources,
        }));
      }

      // If new conversation was created, update the ID
      if (response.conversation_id && !currentConversationId) {
        setCurrentConversationId(response.conversation_id);
        onConversationCreated(response.conversation_id);
      }
    } catch (error: unknown) {
      console.error('Error sending message:', error);
      const err = error as { response?: { data?: { detail?: string } }; message?: string };
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: `Error: ${err.response?.data?.detail || err.message || 'Something went wrong'}`,
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputMessage(e.target.value);

    const textarea = e.target;
    textarea.style.height = '24px';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
  };

  const clearConversation = () => {
    setMessages([]);
    setSources({});
    setCurrentConversationId(undefined);
    onNewConversation();
  };

  const isDisabled = !hasDocuments || isLoading;

  return (
    <main className="main-chat">
      <header className="chat-header">
        <div>
          <h1 className="chat-title">Chat with your PDFs</h1>
          <p className="chat-subtitle">
            {hasDocuments
              ? dbEnabled
                ? 'Ask questions - history is saved'
                : 'Ask questions about your documents'
              : 'Upload a PDF to get started'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {hasDocuments && (
            <div className="document-selector">
              <FileText size={14} />
              <select
                value={selectedDocument}
                onChange={(e) => setSelectedDocument(e.target.value)}
                className="document-select"
              >
                <option value="">All documents</option>
                {documents.map((doc) => (
                  <option key={doc.filename} value={doc.filename}>
                    {doc.filename}
                  </option>
                ))}
              </select>
            </div>
          )}
          {messages.length > 0 && (
            <button className="btn btn-secondary" onClick={clearConversation}>
              <RotateCcw size={14} />
              New chat
            </button>
          )}
        </div>
      </header>

      <MessageList messages={messages} sources={sources} isLoading={isLoading} />

      <div className="input-container">
        <div className={`input-wrapper ${isDisabled ? 'disabled' : ''}`}>
          <textarea
            ref={textareaRef}
            className="chat-input"
            value={inputMessage}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder={
              hasDocuments
                ? "Ask a question about your documents..."
                : "Upload a PDF first to start chatting"
            }
            disabled={isDisabled}
            rows={1}
          />
          <button
            className="send-button"
            onClick={sendMessage}
            disabled={isDisabled || !inputMessage.trim()}
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </main>
  );
};
