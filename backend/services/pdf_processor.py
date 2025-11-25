import PyPDF2
from typing import List, Dict
import re
from pathlib import Path

class PDFProcessor:
    def __init__(self, chunk_size: int = 500, chunk_overlap: int = 50):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap

    def extract_text_from_pdf(self, pdf_path: str) -> str:
        """Extract text from PDF file"""
        try:
            with open(pdf_path, 'rb') as file:
                reader = PyPDF2.PdfReader(file)
                text = ""

                for page_num, page in enumerate(reader.pages):
                    try:
                        page_text = page.extract_text()
                        if page_text:
                            text += f"\n--- Page {page_num + 1} ---\n"
                            text += page_text
                    except Exception as e:
                        print(f"Error extracting page {page_num + 1}: {e}")
                        continue

                return text
        except Exception as e:
            raise Exception(f"Error reading PDF file: {e}")

    def clean_text(self, text: str) -> str:
        """Clean and normalize extracted text"""
        # Remove extra whitespace
        text = re.sub(r'\s+', ' ', text)

        # Remove special characters but keep punctuation
        text = re.sub(r'[^\w\s.,!?;:()\[\]{}"\'/-]', '', text)

        # Remove very short lines (likely formatting artifacts)
        lines = text.split('\n')
        cleaned_lines = [line.strip() for line in lines if len(line.strip()) > 10]

        return '\n'.join(cleaned_lines)

    def create_chunks(self, text: str) -> List[Dict[str, any]]:
        """Split text into overlapping chunks"""
        words = text.split()
        chunks = []

        start_idx = 0
        chunk_id = 0

        while start_idx < len(words):
            end_idx = min(start_idx + self.chunk_size, len(words))

            chunk_words = words[start_idx:end_idx]
            chunk_text = ' '.join(chunk_words)

            # Find sentence boundaries to avoid cutting mid-sentence
            if end_idx < len(words):
                # Look for sentence endings near the chunk boundary
                last_sentence_end = max(
                    chunk_text.rfind('.'),
                    chunk_text.rfind('!'),
                    chunk_text.rfind('?')
                )

                if last_sentence_end > len(chunk_text) * 0.7:  # If sentence end is in last 30%
                    chunk_text = chunk_text[:last_sentence_end + 1]

            chunks.append({
                'id': chunk_id,
                'content': chunk_text.strip(),
                'start_idx': start_idx,
                'end_idx': end_idx
            })

            # Move to next chunk with overlap
            start_idx = max(start_idx + self.chunk_size - self.chunk_overlap, start_idx + 1)
            chunk_id += 1

            if start_idx >= len(words):
                break

        return chunks

    def extract_and_chunk(self, pdf_path: str) -> List[Dict[str, any]]:
        """Extract text from PDF and split into chunks"""
        # Extract text
        raw_text = self.extract_text_from_pdf(pdf_path)

        # Clean text
        cleaned_text = self.clean_text(raw_text)

        if not cleaned_text.strip():
            raise Exception("No text could be extracted from the PDF")

        # Create chunks
        chunks = self.create_chunks(cleaned_text)

        # Add metadata
        pdf_name = Path(pdf_path).stem
        for chunk in chunks:
            chunk['source_document'] = pdf_name
            chunk['source_path'] = pdf_path

        return chunks