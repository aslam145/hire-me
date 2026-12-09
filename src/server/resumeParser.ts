import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractTextFromPdfWithGemini } from './geminiService.ts';

export interface ParsedResumeResult {
  rawText: string;
  fileType: 'pdf' | 'docx' | 'txt';
}

export async function extractTextFromResumeBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<ParsedResumeResult> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') {
    let text = '';
    try {
      const loadingTask = pdfjsLib.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true,
        disableFontFace: true,
        verbosity: 0,
      });
      const pdf = await loadingTask.promise;
      const pages: string[] = [];

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        let lastY: number | null = null;
        const lines: string[] = [];
        let currentLine = '';

        for (const item of content.items) {
          if (!('str' in item)) continue;
          const str = item.str;
          const transform = 'transform' in item ? item.transform : null;
          const y = Array.isArray(transform) ? Number(transform[5]) : null;

          if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
            if (currentLine.trim()) {
              lines.push(currentLine.trim());
            }
            currentLine = str;
          } else {
            currentLine += (currentLine && str && !currentLine.endsWith(' ') ? ' ' : '') + str;
          }
          if (y !== null) {
            lastY = y;
          }
        }
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        pages.push(lines.join('\n'));
      }

      text = pages.join('\n\n').trim();
    } catch (err) {
      console.warn('pdfjs-dist extraction fell back to AI document reader:', err);
    }

    if (text.replace(/\s+/g, '').length < 60) {
      text = await extractTextFromPdfWithGemini(buffer);
    }

    if (!text.trim()) {
      throw new Error('Could not extract readable text from the uploaded PDF.');
    }

    return { rawText: text.trim(), fileType: 'pdf' };
  }

  if (
    lower.endsWith('.docx') ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    const text = (result.value || '').trim();
    if (!text) {
      throw new Error('Could not extract readable text from the uploaded DOCX file.');
    }
    return { rawText: text, fileType: 'docx' };
  }

  if (lower.endsWith('.txt') || mimeType === 'text/plain') {
    const text = buffer.toString('utf-8').trim();
    if (!text) {
      throw new Error('The uploaded text file is empty.');
    }
    return { rawText: text, fileType: 'txt' };
  }

  throw new Error('Unsupported file format. Please upload a PDF, DOCX, or TXT resume.');
}
