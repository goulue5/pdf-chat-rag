import { useState, useEffect } from 'react';
import { MessageSquare } from 'lucide-react';
import { FileUpload } from './components/FileUpload';
import { ChatInterface } from './components/ChatInterface';
import { DocumentList } from './components/DocumentList';
import { ConversationList } from './components/ConversationList';
import { apiService } from './services/api';
import { DocumentInfo } from './types';
import './index.css';

function App() {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [dbEnabled, setDbEnabled] = useState(false);
  const [currentConversationId, setCurrentConversationId] = useState<string | undefined>();
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const checkStatus = async () => {
    try {
      const status = await apiService.healthCheck();
      setDbEnabled(status.database_enabled);
    } catch (error) {
      console.error('Error checking API status:', error);
    }
  };

  const checkDocuments = async () => {
    try {
      const docs = await apiService.getDocuments();
      setDocuments(docs);
    } catch (error) {
      console.error('Error checking documents:', error);
    }
  };

  const handleUploadSuccess = (filename: string, chunks: number) => {
    setNotification({
      message: `"${filename}" uploaded successfully (${chunks} chunks)`,
      type: 'success'
    });
    checkDocuments();
  };

  const handleUploadError = (error: string) => {
    setNotification({
      message: error,
      type: 'error'
    });
  };

  const handleDocumentChange = () => {
    checkDocuments();
  };

  const handleSelectConversation = (conversationId: string) => {
    setCurrentConversationId(conversationId);
  };

  const handleNewConversation = () => {
    setCurrentConversationId(undefined);
  };

  const handleConversationCreated = (conversationId: string) => {
    setCurrentConversationId(conversationId);
  };

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  useEffect(() => {
    checkStatus();
    checkDocuments();
  }, []);

  return (
    <div className="app-container">
      {/* Notification Toast */}
      {notification && (
        <div className={`notification ${notification.type}`}>
          {notification.message}
        </div>
      )}

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <div className="sidebar-logo-icon">
              <MessageSquare size={20} />
            </div>
            <span>PDF Chat</span>
          </div>
        </div>

        <div className="sidebar-content">
          <div className="sidebar-section">
            <FileUpload
              onUploadSuccess={handleUploadSuccess}
              onUploadError={handleUploadError}
            />
          </div>

          <DocumentList onDocumentChange={handleDocumentChange} />

          <div style={{ marginTop: '24px' }}>
            <ConversationList
              currentConversationId={currentConversationId}
              onSelectConversation={handleSelectConversation}
              onNewConversation={handleNewConversation}
              dbEnabled={dbEnabled}
            />
          </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <ChatInterface
        hasDocuments={documents.length > 0}
        documents={documents}
        conversationId={currentConversationId}
        onConversationCreated={handleConversationCreated}
        onNewConversation={handleNewConversation}
        dbEnabled={dbEnabled}
      />
    </div>
  );
}

export default App;
