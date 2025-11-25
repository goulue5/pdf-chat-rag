import { useState, useEffect } from 'react';
import { MessageSquare, Trash2, Plus, Loader2 } from 'lucide-react';
import { ConversationListItem } from '../types';
import { apiService } from '../services/api';

interface ConversationListProps {
  currentConversationId?: string;
  onSelectConversation: (conversationId: string) => void;
  onNewConversation: () => void;
  dbEnabled: boolean;
}

export const ConversationList = ({
  currentConversationId,
  onSelectConversation,
  onNewConversation,
  dbEnabled
}: ConversationListProps) => {
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadConversations = async () => {
    if (!dbEnabled) return;

    setIsLoading(true);
    try {
      const data = await apiService.getConversations();
      setConversations(data);
    } catch (err) {
      console.error('Error loading conversations:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteConversation = async (e: React.MouseEvent, conversationId: string) => {
    e.stopPropagation();
    if (!confirm('Delete this conversation?')) return;

    try {
      await apiService.deleteConversation(conversationId);
      await loadConversations();
      if (currentConversationId === conversationId) {
        onNewConversation();
      }
    } catch (err) {
      console.error('Error deleting conversation:', err);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return date.toLocaleDateString();
  };

  useEffect(() => {
    loadConversations();
  }, [dbEnabled]);

  // Refresh when current conversation changes (new messages)
  useEffect(() => {
    if (currentConversationId) {
      loadConversations();
    }
  }, [currentConversationId]);

  if (!dbEnabled) {
    return (
      <div className="empty-state">
        <p>Database not connected</p>
        <p style={{ fontSize: '11px', marginTop: '4px' }}>History won't be saved</p>
      </div>
    );
  }

  return (
    <div className="conversation-list">
      <div className="document-list-header">
        <span className="document-list-title">History</span>
        <button
          className="btn btn-ghost btn-icon"
          onClick={onNewConversation}
          title="New conversation"
        >
          <Plus size={14} />
        </button>
      </div>

      {isLoading ? (
        <div className="empty-state">
          <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
        </div>
      ) : conversations.length === 0 ? (
        <div className="empty-state">No conversations yet</div>
      ) : (
        <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`document-item ${currentConversationId === conv.id ? 'active' : ''}`}
              onClick={() => onSelectConversation(conv.id)}
              style={{
                cursor: 'pointer',
                backgroundColor: currentConversationId === conv.id ? 'var(--accent-light)' : undefined,
                borderLeft: currentConversationId === conv.id ? '2px solid var(--accent-color)' : '2px solid transparent'
              }}
            >
              <div className="document-icon" style={{ width: '28px', height: '28px' }}>
                <MessageSquare size={14} />
              </div>
              <div className="document-info">
                <div className="document-name" title={conv.title || 'Untitled'}>
                  {conv.title || 'Untitled'}
                </div>
                <div className="document-size">
                  {formatDate(conv.updated_at)} - {conv.message_count} messages
                </div>
              </div>
              <button
                className="document-delete"
                onClick={(e) => deleteConversation(e, conv.id)}
                title="Delete"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
