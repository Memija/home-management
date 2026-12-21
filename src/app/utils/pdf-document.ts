import {
  DecodedPdfImage,
  encodePdfText,
  getDecodedImageForDataUrl,
  measurePdfTextWidthMm,
} from './pdf-encoding';
import { PdfImageEntry, fmtPdfNumber, serializePdfDocument } from './pdf-serializer';
import { ParsedTrueTypeFont, encodeTrueTypeGlyphHex } from './pdf-truetype';

export type PdfFontStyle = 'normal' | 'bold' | 'italic' | 'bolditalic';
export type PdfTextAlign = 'left' | 'center' | 'right';
export type PdfColorInput = number | [number, number, number];
export type PdfRectStyle = 'F' | 'S' | 'FD';

export interface PdfRoundedCorners {
  readonly tl?: boolean;
  readonly tr?: boolean;
  readonly br?: boolean;
  readonly bl?: boolean;
}

/**
 * Minimal writer interface shared across PDF utilities, table renderer, and tests.
 */
export interface PdfWriter {
  readonly internal: {
    readonly pageSize: {
      readonly width: number;
      readonly height: number;
    };
  };
  addImage(
    imageData: string | DecodedPdfImage,
    format: string,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void;
  setFontSize(sizePt: number): void;
  setFont(family: string, style?: PdfFontStyle): void;
  registerFont?(style: 'regular' | 'bold', font: ParsedTrueTypeFont): void;
  setTextColor(r: number, g?: number, b?: number): void;
  setFillColor(r: number, g?: number, b?: number): void;
  setDrawColor(r: number, g?: number, b?: number): void;
  setLineWidth(widthMm: number): void;
  text(content: string, x: number, y: number, options?: { align?: PdfTextAlign }): void;
  rect(x: number, y: number, width: number, height: number, style?: PdfRectStyle): void;
  roundedRect?(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    style?: PdfRectStyle,
    corners?: PdfRoundedCorners,
  ): void;
  line(x1: number, y1: number, x2: number, y2: number): void;
  addPage(): void;
  setPage(pageNumber: number): void;
  getNumberOfPages(): number;
  measureTextWidth(content: string, fontSizePt?: number, isBold?: boolean): number;
  toBytes(): Uint8Array;
  save(filename: string): void;
}

const MM_TO_PT = 72 / 25.4;
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const BEZIER_CIRCLE_KAPPA = 0.5522847498;

function resolvePdfRectOp(style: PdfRectStyle): 'f' | 'B' | 'S' {
  if (style === 'F') return 'f';
  if (style === 'FD') return 'B';
  return 'S';
}

function normalizeRgb(r: number, g?: number, b?: number): [number, number, number] {
  const red = Math.max(0, Math.min(255, r)) / 255;
  const green = Math.max(0, Math.min(255, g ?? r)) / 255;
  const blue = Math.max(0, Math.min(255, b ?? r)) / 255;
  return [red, green, blue];
}

/**
 * Stateful PDF 1.4 drawing surface supporting embedded TrueType Unicode fonts
 * (with automatic Standard 14 Helvetica fallback), geometric primitives, images, and multi-page output.
 */
export class PdfDocument implements PdfWriter {
  readonly internal: { readonly pageSize: { readonly width: number; readonly height: number } };

  private readonly pages: string[][] = [[]];
  private readonly images: PdfImageEntry[] = [];
  private readonly usedRegularGlyphs = new Map<number, number>();
  private readonly usedBoldGlyphs = new Map<number, number>();
  private regularFont?: ParsedTrueTypeFont;
  private boldFont?: ParsedTrueTypeFont;
  private currentPageIndex = 0;
  private fontSizePt = 12;
  private isBold = false;
  private textRgb: [number, number, number] = [0, 0, 0];
  private fillRgb: [number, number, number] = [0, 0, 0];
  private drawRgb: [number, number, number] = [0, 0, 0];
  private lineWidthMm = 0.2;

  constructor(orientation: 'landscape' | 'portrait' = 'portrait') {
    const width = orientation === 'landscape' ? A4_HEIGHT_MM : A4_WIDTH_MM;
    const height = orientation === 'landscape' ? A4_WIDTH_MM : A4_HEIGHT_MM;
    this.internal = { pageSize: { width, height } };
  }

  private get pageCommands(): string[] {
    return this.pages[this.currentPageIndex];
  }

  private toPtX(mm: number): number {
    return mm * MM_TO_PT;
  }

  private toPtY(mm: number): number {
    return (this.internal.pageSize.height - mm) * MM_TO_PT;
  }

  setFontSize(sizePt: number): void {
    this.fontSizePt = sizePt;
  }

  setFont(_family: string, style: PdfFontStyle = 'normal'): void {
    this.isBold = style === 'bold' || style === 'bolditalic';
  }

  /**
   * Registers an embedded TrueType Unicode font for regular or bold text rendering.
   */
  registerFont(style: 'regular' | 'bold', font: ParsedTrueTypeFont): void {
    if (style === 'bold') {
      this.boldFont = font;
    } else {
      this.regularFont = font;
    }
  }

  private resolveActiveTrueType(
    isBold: boolean,
  ): { font: ParsedTrueTypeFont; ref: '/F1' | '/F2'; used: Map<number, number> } | null {
    if (isBold && this.boldFont) {
      return { font: this.boldFont, ref: '/F2', used: this.usedBoldGlyphs };
    }
    if (this.regularFont) {
      return { font: this.regularFont, ref: '/F1', used: this.usedRegularGlyphs };
    }
    if (this.boldFont) {
      return { font: this.boldFont, ref: '/F2', used: this.usedBoldGlyphs };
    }
    return null;
  }

  setTextColor(r: number, g?: number, b?: number): void {
    this.textRgb = normalizeRgb(r, g, b);
  }

  setFillColor(r: number, g?: number, b?: number): void {
    this.fillRgb = normalizeRgb(r, g, b);
  }

  setDrawColor(r: number, g?: number, b?: number): void {
    this.drawRgb = normalizeRgb(r, g, b);
  }

  setLineWidth(widthMm: number): void {
    this.lineWidthMm = widthMm;
  }

  measureTextWidth(content: string, fontSizePt = this.fontSizePt, isBold = this.isBold): number {
    const tt = this.resolveActiveTrueType(isBold);
    return tt
      ? tt.font.measureTextWidthMm(content, fontSizePt)
      : measurePdfTextWidthMm(content, fontSizePt, isBold);
  }

  text(content: string, x: number, y: number, options?: { align?: PdfTextAlign }): void {
    const align = options?.align ?? 'left';
    let drawX = x;
    if (align === 'center' || align === 'right') {
      const widthMm = this.measureTextWidth(content);
      drawX = align === 'center' ? x - widthMm / 2 : x - widthMm;
    }

    const tt = this.resolveActiveTrueType(this.isBold);
    const fallbackFontRef = this.isBold ? '/F2' : '/F1';
    const fontRef = tt ? tt.ref : fallbackFontRef;
    const encoded = tt ? encodeTrueTypeGlyphHex(tt.font, content, tt.used) : encodePdfText(content);
    const [r, g, b] = this.textRgb;
    this.pageCommands.push(
      `BT ${fmtPdfNumber(r)} ${fmtPdfNumber(g)} ${fmtPdfNumber(b)} rg ${fontRef} ${fmtPdfNumber(this.fontSizePt)} Tf ${fmtPdfNumber(this.toPtX(drawX))} ${fmtPdfNumber(this.toPtY(y))} Td ${encoded} Tj ET`,
    );
  }

  rect(x: number, y: number, width: number, height: number, style: PdfRectStyle = 'S'): void {
    const xPt = this.toPtX(x);
    const yBottomPt = this.toPtY(y + height);
    const wPt = width * MM_TO_PT;
    const hPt = height * MM_TO_PT;
    const [fr, fg, fb] = this.fillRgb;
    const [dr, dg, db] = this.drawRgb;
    const op = resolvePdfRectOp(style);

    this.pageCommands.push(
      `q ${fmtPdfNumber(fr)} ${fmtPdfNumber(fg)} ${fmtPdfNumber(fb)} rg ${fmtPdfNumber(dr)} ${fmtPdfNumber(dg)} ${fmtPdfNumber(db)} RG ${fmtPdfNumber(this.lineWidthMm * MM_TO_PT)} w ${fmtPdfNumber(xPt)} ${fmtPdfNumber(yBottomPt)} ${fmtPdfNumber(wPt)} ${fmtPdfNumber(hPt)} re ${op} Q`,
    );
  }

  roundedRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    style: PdfRectStyle = 'S',
    corners?: PdfRoundedCorners,
  ): void {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    if (r <= 0.01) {
      this.rect(x, y, width, height, style);
      return;
    }

    const rTl = corners?.tl === false ? 0 : r;
    const rTr = corners?.tr === false ? 0 : r;
    const rBr = corners?.br === false ? 0 : r;
    const rBl = corners?.bl === false ? 0 : r;
    const right = x + width;
    const bottom = y + height;
    const k = BEZIER_CIRCLE_KAPPA;
    const pt = (px: number, py: number): string =>
      `${fmtPdfNumber(this.toPtX(px))} ${fmtPdfNumber(this.toPtY(py))}`;

    const pathParts: string[] = [`${pt(x + rTl, y)} m`, `${pt(right - rTr, y)} l`];
    if (rTr > 0) {
      pathParts.push(
        `${pt(right - rTr + rTr * k, y)} ${pt(right, y + rTr - rTr * k)} ${pt(right, y + rTr)} c`,
      );
    }
    pathParts.push(`${pt(right, bottom - rBr)} l`);
    if (rBr > 0) {
      pathParts.push(
        `${pt(right, bottom - rBr + rBr * k)} ${pt(right - rBr + rBr * k, bottom)} ${pt(right - rBr, bottom)} c`,
      );
    }
    pathParts.push(`${pt(x + rBl, bottom)} l`);
    if (rBl > 0) {
      pathParts.push(
        `${pt(x + rBl - rBl * k, bottom)} ${pt(x, bottom - rBl + rBl * k)} ${pt(x, bottom - rBl)} c`,
      );
    }
    pathParts.push(`${pt(x, y + rTl)} l`);
    if (rTl > 0) {
      pathParts.push(`${pt(x, y + rTl - rTl * k)} ${pt(x + rTl - rTl * k, y)} ${pt(x + rTl, y)} c`);
    }

    const [fr, fg, fb] = this.fillRgb;
    const [dr, dg, db] = this.drawRgb;
    const op = resolvePdfRectOp(style);
    this.pageCommands.push(
      `q ${fmtPdfNumber(fr)} ${fmtPdfNumber(fg)} ${fmtPdfNumber(fb)} rg ${fmtPdfNumber(dr)} ${fmtPdfNumber(dg)} ${fmtPdfNumber(db)} RG ${fmtPdfNumber(this.lineWidthMm * MM_TO_PT)} w ${pathParts.join(' ')} h ${op} Q`,
    );
  }

  line(x1: number, y1: number, x2: number, y2: number): void {
    const [r, g, b] = this.drawRgb;
    this.pageCommands.push(
      `q ${fmtPdfNumber(r)} ${fmtPdfNumber(g)} ${fmtPdfNumber(b)} RG ${fmtPdfNumber(this.lineWidthMm * MM_TO_PT)} w ${fmtPdfNumber(this.toPtX(x1))} ${fmtPdfNumber(this.toPtY(y1))} m ${fmtPdfNumber(this.toPtX(x2))} ${fmtPdfNumber(this.toPtY(y2))} l S Q`,
    );
  }

  addImage(
    imageData: string | DecodedPdfImage,
    _format: string,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const resolvedImage =
      typeof imageData === 'string' ? getDecodedImageForDataUrl(imageData) : imageData;
    if (!resolvedImage) {
      return;
    }

    const name = `Im${this.images.length + 1}`;
    this.images.push({ name, image: resolvedImage });

    const xPt = this.toPtX(x);
    const yBottomPt = this.toPtY(y + height);
    const wPt = width * MM_TO_PT;
    const hPt = height * MM_TO_PT;
    this.pageCommands.push(
      `q ${fmtPdfNumber(wPt)} 0 0 ${fmtPdfNumber(hPt)} ${fmtPdfNumber(xPt)} ${fmtPdfNumber(yBottomPt)} cm /${name} Do Q`,
    );
  }

  addPage(): void {
    this.pages.push([]);
    this.currentPageIndex = this.pages.length - 1;
  }

  setPage(pageNumber: number): void {
    const idx = pageNumber - 1;
    if (idx >= 0 && idx < this.pages.length) {
      this.currentPageIndex = idx;
    }
  }

  getNumberOfPages(): number {
    return this.pages.length;
  }

  /**
   * Serializes the document into a valid PDF 1.4 byte buffer.
   */
  toBytes(): Uint8Array {
    return serializePdfDocument({
      pageWidthPt: this.internal.pageSize.width * MM_TO_PT,
      pageHeightPt: this.internal.pageSize.height * MM_TO_PT,
      pages: this.pages,
      images: this.images,
      regularFont: this.regularFont,
      boldFont: this.boldFont,
      usedRegularGlyphs: this.usedRegularGlyphs,
      usedBoldGlyphs: this.usedBoldGlyphs,
    });
  }

  /**
   * Triggers a browser download of the generated PDF document.
   */
  save(filename: string): void {
    const bytes = this.toBytes();
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
