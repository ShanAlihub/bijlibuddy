import { describe, expect, it } from 'vitest';
import { generateComplaintPdf } from './complaints';
import { isPdfFile, isSupportedBillFile } from './ocr';

describe('Stage 4 PDF OCR acceptance & lazy module checks', () => {
  it('accepts PDF files alongside images in the upload handler validator', () => {
    const pdfByMime = { type: 'application/pdf', name: 'lesco-bill.pdf' };
    const pdfByName = { type: '', name: 'BILL-NOV.PDF' };
    const jpgFile = { type: 'image/jpeg', name: 'meter.jpg' };
    const unsupportedFile = { type: 'text/plain', name: 'notes.txt' };

    expect(isPdfFile(pdfByMime)).toBe(true);
    expect(isPdfFile(pdfByName)).toBe(true);
    expect(isSupportedBillFile(pdfByMime)).toBe(true);
    expect(isSupportedBillFile(pdfByName)).toBe(true);
    expect(isSupportedBillFile(jpgFile)).toBe(true);
    expect(isSupportedBillFile(unsupportedFile)).toBe(false);
  });

  it('exposes async lazy-loaded complaint PDF generator', () => {
    expect(typeof generateComplaintPdf).toBe('function');
  });
});
