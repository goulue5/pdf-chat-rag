import { useState, useRef } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { apiService } from '../services/api';

interface FileUploadProps {
  onUploadSuccess: (filename: string, chunks: number) => void;
  onUploadError: (error: string) => void;
}

export const FileUpload = ({ onUploadSuccess, onUploadError }: FileUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    const pdfFile = files.find(file => file.type === 'application/pdf');

    if (pdfFile) {
      uploadFile(pdfFile);
    } else {
      onUploadError('Please select a PDF file');
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadFile(file);
    }
  };

  const uploadFile = async (file: File) => {
    setIsUploading(true);

    try {
      const result = await apiService.uploadPDF(file);
      onUploadSuccess(file.name, result.chunks);
    } catch (error: unknown) {
      const err = error as { response?: { data?: { detail?: string } } };
      onUploadError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div
      className={`upload-area ${isDragging ? 'drag-over' : ''} ${isUploading ? 'loading' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
      />

      <div className="upload-icon">
        {isUploading ? (
          <Loader2 size={32} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
        ) : (
          <Upload size={32} />
        )}
      </div>

      {isUploading ? (
        <p className="upload-text">Uploading...</p>
      ) : (
        <>
          <p className="upload-text">Drop your PDF here</p>
          <p className="upload-hint">or click to browse</p>
        </>
      )}
    </div>
  );
};
