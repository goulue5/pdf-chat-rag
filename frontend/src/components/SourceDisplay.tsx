import { useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { Source } from '../types';

interface SourceDisplayProps {
  sources: Source[];
}

export const SourceDisplay = ({ sources }: SourceDisplayProps) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!sources || sources.length === 0) {
    return null;
  }

  return (
    <div className="sources-container">
      <button
        className="sources-toggle"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <FileText size={12} />
        <span>{sources.length} source{sources.length > 1 ? 's' : ''}</span>
        {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>

      {isExpanded && (
        <div className="sources-list">
          {sources.map((source, index) => (
            <div key={index} className="source-item">
              <div className="source-header">
                <FileText size={14} className="source-icon" />
                <span className="source-name">{source.document}</span>
                <span className="source-score">
                  {(source.score * 100).toFixed(0)}%
                </span>
              </div>
              <p className="source-content">
                {source.content.length > 200
                  ? `${source.content.substring(0, 200)}...`
                  : source.content}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
