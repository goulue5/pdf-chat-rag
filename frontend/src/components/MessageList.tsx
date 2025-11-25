import { useEffect, useRef } from 'react';
import { User, Bot, MessageSquare } from 'lucide-react';
import { ChatMessage, Source } from '../types';
import { SourceDisplay } from './SourceDisplay';

interface MessageListProps {
  messages: ChatMessage[];
  sources: { [key: number]: Source[] };
  isLoading: boolean;
}

export const MessageList = ({ messages, sources, isLoading }: MessageListProps) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Welcome screen when no messages
  if (messages.length === 0 && !isLoading) {
    return (
      <div className="messages-container">
        <div className="welcome-screen">
          <div className="welcome-icon">
            <MessageSquare size={32} />
          </div>
          <h2 className="welcome-title">Welcome to PDF Chat</h2>
          <p className="welcome-subtitle">
            Upload your PDF documents and ask questions. I'll help you find information and answer your queries based on the content.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="messages-container">
      <div className="messages-inner">
        {messages.map((message, index) => (
          <div key={index} className={`message ${message.role}`}>
            <div className="message-avatar">
              {message.role === 'user' ? (
                <User size={18} />
              ) : (
                <Bot size={18} />
              )}
            </div>
            <div className="message-content">
              <div className="message-header">
                <span className="message-author">
                  {message.role === 'user' ? 'You' : 'Assistant'}
                </span>
              </div>
              <div className="message-bubble">
                {message.content}
              </div>
              {message.role === 'assistant' && sources[index] && sources[index].length > 0 && (
                <SourceDisplay sources={sources[index]} />
              )}
            </div>
          </div>
        ))}

        {/* Loading indicator */}
        {isLoading && (
          <div className="message assistant">
            <div className="message-avatar">
              <Bot size={18} />
            </div>
            <div className="message-content">
              <div className="message-header">
                <span className="message-author">Assistant</span>
              </div>
              <div className="message-bubble">
                <div className="message-loading">
                  <div className="loading-dot"></div>
                  <div className="loading-dot"></div>
                  <div className="loading-dot"></div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
};
