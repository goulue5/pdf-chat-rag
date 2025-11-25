import { useState, useEffect } from 'react';
import { Trash2, FileText, RefreshCw, Loader2 } from 'lucide-react';
import { DocumentInfo } from '../types';
import { apiService } from '../services/api';

interface DocumentListProps {
  onDocumentChange: () => void;
}

export const DocumentList = ({ onDocumentChange }: DocumentListProps) => {
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadDocuments = async () => {
    setIsLoading(true);

    try {
      const docs = await apiService.getDocuments();
      setDocuments(docs);
    } catch (err) {
      console.error('Error loading documents:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteDocument = async (filename: string) => {
    if (!confirm(`Delete "${filename}"?`)) {
      return;
    }

    try {
      await apiService.deleteDocument(filename);
      await loadDocuments();
      onDocumentChange();
    } catch (err) {
      console.error('Error deleting document:', err);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  return (
    <div className="document-list">
      <div className="document-list-header">
        <span className="document-list-title">Documents</span>
        <button
          className="btn btn-ghost btn-icon"
          onClick={loadDocuments}
          disabled={isLoading}
          title="Refresh"
        >
          {isLoading ? (
            <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
          ) : (
            <RefreshCw size={14} />
          )}
        </button>
      </div>

      {documents.length === 0 ? (
        <div className="empty-state">
          {isLoading ? 'Loading...' : 'No documents yet'}
        </div>
      ) : (
        <div>
          {documents.map((doc, index) => (
            <div key={index} className="document-item">
              <div className="document-icon">
                <FileText size={16} />
              </div>
              <div className="document-info">
                <div className="document-name" title={doc.filename}>
                  {doc.filename}
                </div>
                <div className="document-size">
                  {formatFileSize(doc.size)}
                </div>
              </div>
              <button
                className="document-delete"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteDocument(doc.filename);
                }}
                title="Delete"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
