import { createWorker } from 'tesseract.js';

export interface OcrParsedFields {
  rawText: string;
  units?: number;
  prevReading?: number;
  presentReading?: number;
  referenceNumber?: string;
  sanctionedLoadKw?: number;
  dueDate?: string;
  readingDays?: number;
  arrears?: number;
  isEstimatedReading: boolean;
  tou: boolean;
  confidence: number;
  fieldConfidence?: Partial<
    Record<'units' | 'prevReading' | 'presentReading' | 'referenceNumber' | 'sanctionedLoadKw' | 'dueDate' | 'readingDays' | 'arrears', number>
  >;
  pdfPageCount?: number;
  pdfNote?: string;
}

export function isPdfFile(file: { type?: string; name?: string }): boolean {
  return (
    file.type === 'application/pdf' ||
    (file.name?.toLowerCase().endsWith('.pdf') ?? false)
  );
}

export function isSupportedBillFile(file: { type?: string; name?: string }): boolean {
  if (isPdfFile(file)) return true;
  if (file.type?.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name ?? '');
}

/**
 * Renders the FIRST page of an uploaded PDF file to a compressed JPEG data URL
 * completely inside the browser using pdfjs-dist (no server upload).
 */
export async function renderPdfFirstPageToDataUrl(
  file: File,
  maxDimension = 1600
): Promise<{ dataUrl: string; numPages: number }> {
  const [pdfjsLib, workerUrlMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);

  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlMod.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);

  const baseViewport = page.getViewport({ scale: 1 });
  const targetScale = Math.min(
    2,
    maxDimension / Math.max(baseViewport.width, baseViewport.height)
  );
  const viewport = page.getViewport({ scale: Math.max(1, targetScale) });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for PDF rendering.');
  }

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return { dataUrl, numPages: pdf.numPages };
}

/**
 * Client-side image compression before OCR (canvas downscale to max 1600px).
 * Keeps processing 100% inside the browser and fast on low-end mobile devices.
 */
export async function compressImageForOcr(
  file: File,
  maxDimension = 1600
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }

        // Mild contrast boost helps faded thermal paper bills
        ctx.filter = 'contrast(1.15) grayscale(1)';
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Extracts LESCO/DISCO bill fields deterministically using regex patterns.
 */
export function parseOcrText(rawText: string, confidence = 75): OcrParsedFields {
  const normalized = rawText.replace(/\r/g, '\n');
  const upper = normalized.toUpperCase();

  // 14-digit reference number (with optional spaces or dashes)
  const refMatch = normalized.match(/\b(\d{2}[\s-]?\d{4}[\s-]?\d{7}[\s-]?\d)\b|\b(\d{14})\b/);
  const referenceNumber = refMatch
    ? (refMatch[1] || refMatch[2]).replace(/[\s-]/g, '')
    : undefined;

  // Units consumed
  const unitsMatch =
    normalized.match(/(?:units?\s*(?:consumed)?|kwh)\s*[:=-]?\s*(\d{1,5})/i) ||
    normalized.match(/(\d{2,4})\s*(?:units|kwh)/i);

  // Previous & Present reading
  const prevMatch = normalized.match(/(?:prev(?:ious)?\s*reading)\s*[:=-]?\s*(\d{2,7})/i);
  const presMatch = normalized.match(
    /(?:(?:pres(?:ent)?|curr(?:ent)?)\s*reading)\s*[:=-]?\s*(\d{2,7})/i
  );

  const prevReading = prevMatch ? Number(prevMatch[1]) : undefined;
  const presentReading = presMatch ? Number(presMatch[1]) : undefined;

  let units = unitsMatch ? Number(unitsMatch[1]) : undefined;
  if (
    units === undefined &&
    prevReading !== undefined &&
    presentReading !== undefined &&
    presentReading >= prevReading
  ) {
    units = presentReading - prevReading;
  }

  // Sanctioned load kW
  const loadMatch = normalized.match(
    /(?:load|sanctioned\s*load)\s*[:=-]?\s*(\d+(?:\.\d+)?)\s*(?:kw)?/i
  );
  const sanctionedLoadKw = loadMatch ? Number(loadMatch[1]) : undefined;

  // Arrears
  const arrearsMatch = normalized.match(/arrears\s*[:=-]?\s*(?:rs\.?|pkr)?\s*(\d[\d,]*)/i);
  const arrears = arrearsMatch
    ? Number(arrearsMatch[1].replace(/,/g, ''))
    : undefined;

  // Due date (DD-MM-YYYY, DD/MM/YYYY, or YYYY-MM-DD)
  const dateMatch = normalized.match(
    /(?:due\s*date)\s*[:=-]?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}-\d{2}-\d{2})/i
  );
  const dueDate = dateMatch ? dateMatch[1] : undefined;

  // Reading days
  const daysMatch = normalized.match(/(?:billing\s*days|days)\s*[:=-]?\s*(\d{2})/i);
  const readingDays = daysMatch ? Number(daysMatch[1]) : undefined;

  const isEstimatedReading =
    /\bESTIMATED\b|\bEST\b|READING\s*TYPE\s*[:=-]?\s*E\b/i.test(upper);

  const tou = /\bTOU\b|TIME\s*OF\s*USE|\bPEAK\b.*OFF[\s-]*PEAK/i.test(upper);

  const baseConf = Math.round(confidence);
  const fieldConfidence: OcrParsedFields['fieldConfidence'] = {
    ...(units !== undefined ? { units: baseConf } : {}),
    ...(prevReading !== undefined ? { prevReading: baseConf } : {}),
    ...(presentReading !== undefined ? { presentReading: baseConf } : {}),
    ...(referenceNumber?.length === 14 ? { referenceNumber: Math.min(99, baseConf + 5) } : {}),
    ...(sanctionedLoadKw !== undefined ? { sanctionedLoadKw: baseConf } : {}),
    ...(dueDate !== undefined ? { dueDate: baseConf } : {}),
    ...(readingDays !== undefined ? { readingDays: baseConf } : {}),
    ...(arrears !== undefined ? { arrears: baseConf } : {}),
  };

  return {
    rawText,
    units,
    prevReading,
    presentReading,
    referenceNumber: referenceNumber?.length === 14 ? referenceNumber : undefined,
    sanctionedLoadKw,
    dueDate,
    readingDays,
    arrears,
    isEstimatedReading,
    tou,
    confidence: baseConf,
    fieldConfidence,
  };
}

/**
 * Runs Tesseract.js locally inside the browser for images or PDF Page 1.
 * Never uploads files to any server.
 */
export async function extractBillFromImage(
  file: File,
  onProgress: (pct: number, status: string) => void
): Promise<OcrParsedFields> {
  if (!isSupportedBillFile(file)) {
    throw new Error('Unsupported file type. Please choose a bill photo (JPG/PNG) or PDF.');
  }

  let dataUrl: string;
  let pdfPageCount: number | undefined;
  let pdfNote: string | undefined;

  if (isPdfFile(file)) {
    onProgress(10, 'Rendering Page 1 of your PDF locally in browser…');
    const rendered = await renderPdfFirstPageToDataUrl(file, 1600);
    dataUrl = rendered.dataUrl;
    pdfPageCount = rendered.numPages;
    if (rendered.numPages > 1) {
      pdfNote = `PDF has ${rendered.numPages} pages — scanned Page 1 locally. Please verify all numbers below.`;
    } else {
      pdfNote = 'PDF Page 1 rendered & scanned locally in your browser.';
    }
  } else {
    onProgress(10, 'Compressing image locally…');
    dataUrl = await compressImageForOcr(file, 1600);
  }

  onProgress(25, 'Starting in-browser Reader Agent (Tesseract OCR)…');
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress(25 + Math.round(m.progress * 70), 'Reading meter numbers & charges…');
      }
    },
  });

  try {
    const result = await worker.recognize(dataUrl);
    onProgress(98, 'Structuring extracted fields…');
    const parsed = parseOcrText(result.data.text, result.data.confidence);
    return {
      ...parsed,
      pdfPageCount,
      pdfNote,
    };
  } finally {
    await worker.terminate();
  }
}
