import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PdfDocument } from './pdf-document';
import { registerDecodedImageForDataUrl } from './pdf-encoding';
import { renderPdfTable } from './pdf-table';
import { deflateForPdf, parseTrueTypeFont } from './pdf-truetype';

function bytesToLatin1(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) {
    out += String.fromCharCode(byte);
  }
  return out;
}

describe('PdfDocument', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should emit a structurally valid PDF 1.4 document with accurate xref offsets', () => {
    const doc = new PdfDocument('landscape');
    expect(doc.internal.pageSize).toEqual({ width: 297, height: 210 });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(59, 130, 246);
    doc.text('Home Management', 32, 16);
    doc.setFont('helvetica', 'normal');
    doc.text('Centered Footer', 148.5, 200, { align: 'center' });
    doc.setDrawColor(150, 150, 150);
    doc.setLineWidth(0.5);
    doc.line(14, 42, 283, 42);

    const bytes = doc.toBytes();
    const text = bytesToLatin1(bytes);

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('/Type /Catalog');
    expect(text).toContain('/BaseFont /Helvetica');
    expect(text).toContain('/BaseFont /Helvetica-Bold');
    expect(text).toContain('(Home Management) Tj');
    expect(text).toContain('xref\n');
    expect(text.endsWith('%%EOF\n')).toBe(true);

    // Verify startxref points directly to 'xref'
    const startxrefMatch = /startxref\n(\d+)\n%%EOF/.exec(text);
    expect(startxrefMatch).not.toBeNull();
    const xrefOffset = Number(startxrefMatch![1]);
    expect(text.slice(xrefOffset, xrefOffset + 4)).toBe('xref');
  });

  it('should embed registered RGB+alpha images as PDF Image XObjects with SMask', () => {
    const doc = new PdfDocument('landscape');
    registerDecodedImageForDataUrl('data:image/png;base64,test-logo', {
      width: 2,
      height: 1,
      rgb: new Uint8Array([10, 20, 30, 40, 50, 60]),
      alpha: new Uint8Array([255, 128]),
    });

    doc.addImage('data:image/png;base64,test-logo', 'PNG', 14, 8, 15, 15);
    const text = bytesToLatin1(doc.toBytes());

    expect(text).toContain('/Subtype /Image');
    expect(text).toContain('/ColorSpace /DeviceRGB');
    expect(text).toContain('/SMask ');
    expect(text).toContain('/Im1 Do');
  });

  it('should render multi-page striped tables, repeat headers, and invoke willDrawCell', () => {
    const doc = new PdfDocument('landscape');
    const willDrawCell = vi.fn();
    const rows = Array.from({ length: 45 }, (_, i) => [
      `2025-01-${String((i % 28) + 1).padStart(2, '0')}`,
      (100 + i).toFixed(2),
      `+${i.toFixed(2)}`,
    ]);

    renderPdfTable(doc, {
      head: [['Date', 'Total', 'Difference']],
      body: rows,
      startY: 48,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { cellWidth: 'auto', halign: 'right', fontStyle: 'bold' },
        2: { cellWidth: 'auto', halign: 'right' },
      },
      willDrawCell,
    });

    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    expect(willDrawCell).toHaveBeenCalled();

    const text = bytesToLatin1(doc.toBytes());
    // Header text appears on every page
    const headerMatches = text.match(/\(Difference\) Tj/g) ?? [];
    expect(headerMatches).toHaveLength(doc.getNumberOfPages());
  });

  it('should embed TrueType Unicode Type0/CIDFontType2 fonts with ToUnicode CMap for Serbian Cyrillic and other scripts', async () => {
    const regularRaw = new Uint8Array(fs.readFileSync('public/assets/fonts/roboto-regular.ttf'));
    const boldRaw = new Uint8Array(fs.readFileSync('public/assets/fonts/roboto-bold.ttf'));
    const [regularCompressed, boldCompressed] = await Promise.all([
      deflateForPdf(regularRaw),
      deflateForPdf(boldRaw),
    ]);
    const regularFont = parseTrueTypeFont(regularRaw, regularCompressed);
    const boldFont = parseTrueTypeFont(boldRaw, boldCompressed);

    const doc = new PdfDocument('landscape');
    doc.registerFont('regular', regularFont);
    doc.registerFont('bold', boldFont);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Праћење Потрошње Воде', 14, 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Кухиња Топла • Купатило Хладна • Wärmezähler • Zużycie', 14, 34);

    renderPdfTable(doc, {
      head: [['Датум', 'Кухиња Топла', 'Укупно', 'Разлика']],
      body: [['1. јануар 2026.', '12.50', '45.00', '+5.00']],
      startY: 48,
    });

    const bytes = doc.toBytes();
    const text = bytesToLatin1(bytes);

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('/Subtype /Type0');
    expect(text).toContain('/Subtype /CIDFontType2');
    expect(text).toContain('/Encoding /Identity-H');
    expect(text).toContain('/CIDToGIDMap /Identity');
    expect(text).toContain('/BaseFont /HomeMgmtUnicodeRegular');
    expect(text).toContain('/BaseFont /HomeMgmtUnicodeBold');
    expect(text).toContain('/Filter /FlateDecode');
    expect(text).toContain(`/Length1 ${regularRaw.length}`);
    expect(text).toContain(`/Length1 ${boldRaw.length}`);
    // Verify Cyrillic code points (e.g. П = 041f, ћ = 045b) exist in the ToUnicode CMap
    expect(text).toContain('<041f>');
    expect(text).toContain('<045b>');

    // Verify startxref byte offset still aligns strictly with 'xref'
    const startxrefMatch = /startxref\n(\d+)\n%%EOF/.exec(text);
    expect(startxrefMatch).not.toBeNull();
    const xrefOffset = Number(startxrefMatch![1]);
    expect(text.slice(xrefOffset, xrefOffset + 4)).toBe('xref');
  });

  it('should use regular TrueType font for bold text when only regular font is registered', () => {
    const regularRaw = new Uint8Array(fs.readFileSync('public/assets/fonts/roboto-regular.ttf'));
    const regularFont = parseTrueTypeFont(regularRaw);

    const doc = new PdfDocument('portrait');
    doc.registerFont('regular', regularFont);
    doc.setFont('helvetica', 'bold');
    doc.text('Укупно', 14, 20);

    const text = bytesToLatin1(doc.toBytes());
    expect(text).toContain('/BaseFont /HomeMgmtUnicodeRegular');
    expect(text).not.toContain('/BaseFont /HomeMgmtUnicodeBold');
    expect(text).toContain('/F1 12 Tf');
  });

  it('should trigger browser download via Blob URL on save()', () => {
    const doc = new PdfDocument('landscape');
    doc.text('Report', 14, 20);

    const createObjectURL = vi.fn().mockReturnValue('blob:mock-pdf');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    doc.save('report.pdf');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('should emit cubic Bezier path commands for roundedRect and fall back to rect when radius is zero', () => {
    const doc = new PdfDocument('portrait');
    doc.setFillColor(0, 92, 191);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);

    doc.roundedRect(14, 20, 80, 16, 2, 'FD');
    doc.roundedRect(14, 42, 80, 10, 1.5, 'F', { tl: true, tr: true, br: false, bl: false });
    doc.roundedRect(14, 60, 40, 10, 0, 'S');

    const text = bytesToLatin1(doc.toBytes());
    // Full rounded rect emits 4 cubic Bezier curve operators ('c') and closed fill+stroke ('h B')
    expect(text).toContain(' h B Q');
    // Top-only rounded rect emits closed fill ('h f')
    expect(text).toContain(' h f Q');
    // Zero-radius falls back to standard PDF rectangle ('re S')
    expect(text).toContain(' re S Q');
    const curveOps = text.match(/ c /g) ?? [];
    expect(curveOps.length).toBeGreaterThanOrEqual(6);
  });
});
