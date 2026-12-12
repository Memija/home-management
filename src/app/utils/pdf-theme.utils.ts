import type { PdfWriter } from './pdf-document';

export type PdfRgb = [number, number, number];

export interface PdfReportTheme {
  readonly primary: PdfRgb;
  readonly darkAccent: PdfRgb;
  readonly softBg: PdfRgb;
  readonly borderTint: PdfRgb;
}

export interface PdfSummaryCard {
  readonly label: string;
  readonly value: string;
  readonly weight?: number;
  readonly highlight?: boolean;
}

export const PDF_MARGIN_X_MM = 14;
export const PDF_PT_TO_MM = 25.4 / 72;
export const PDF_CAP_HEIGHT_RATIO = 0.72;

/**
 * Neutral typography and surface palette shared across all PDF reports.
 */
export const PDF_COLORS = {
  inkDark: [15, 23, 42] as PdfRgb,
  inkBody: [51, 65, 85] as PdfRgb,
  inkSecondary: [100, 116, 139] as PdfRgb,
  inkMuted: [148, 163, 184] as PdfRgb,
  surfaceMuted: [248, 250, 252] as PdfRgb,
  borderLight: [226, 232, 240] as PdfRgb,
  borderFrame: [203, 213, 225] as PdfRgb,
  diffNegative: [185, 28, 28] as PdfRgb,
  white: [255, 255, 255] as PdfRgb,
} as const;

/**
 * Utility-specific color themes aligned with the app's `_theme.scss` light-mode tokens.
 */
export const PDF_REPORT_THEMES: Readonly<
  Record<'water' | 'heating' | 'electricity', PdfReportTheme>
> = {
  water: {
    primary: [0, 92, 191],
    darkAccent: [0, 64, 133],
    softBg: [239, 246, 255],
    borderTint: [191, 219, 254],
  },
  heating: {
    primary: [194, 65, 12],
    darkAccent: [154, 52, 18],
    softBg: [255, 247, 237],
    borderTint: [254, 215, 170],
  },
  electricity: {
    primary: [161, 98, 7],
    darkAccent: [133, 77, 14],
    softBg: [254, 252, 232],
    borderTint: [253, 230, 138],
  },
};

/**
 * Computes the largest font size in `[minPt, preferredPt]` that fits `text` inside `maxWidthMm`.
 */
export function fitPdfFontSize(
  doc: PdfWriter,
  text: string,
  maxWidthMm: number,
  preferredPt: number,
  minPt: number,
  isBold: boolean,
): number {
  if (typeof doc.measureTextWidth !== 'function' || maxWidthMm <= 0 || !text) {
    return preferredPt;
  }
  const widthAtPreferred = doc.measureTextWidth(text, preferredPt, isBold);
  if (widthAtPreferred <= maxWidthMm || widthAtPreferred <= 0) {
    return preferredPt;
  }
  const scaled = (preferredPt * maxWidthMm) / widthAtPreferred;
  return Math.max(minPt, Math.floor(scaled * 2) / 2);
}

/**
 * Draws a rounded rectangle when supported by the writer, falling back to plain `rect`.
 */
export function drawPdfBox(
  doc: PdfWriter,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  style: 'F' | 'S' | 'FD',
): void {
  if (radius > 0 && typeof doc.roundedRect === 'function') {
    doc.roundedRect(x, y, width, height, radius, style);
  } else if (typeof doc.rect === 'function') {
    doc.rect(x, y, width, height, style);
  }
}

/**
 * Creates a semantic cell text color resolver for utility consumption tables.
 */
export function createPdfCellTextColorResolver(options: {
  theme: PdfReportTheme;
  diffColIndex: number;
  muteZeroColumns: ReadonlySet<number>;
  zeroFormatted: string;
  plusZeroFormatted: string;
}): (
  section: 'head' | 'body' | 'foot',
  rowIndex: number,
  colIndex: number,
  value: string,
) => PdfRgb | null {
  const { theme, diffColIndex, muteZeroColumns, zeroFormatted, plusZeroFormatted } = options;

  return (section, _rowIndex, colIndex, value) => {
    if (section === 'foot') {
      return colIndex === diffColIndex ? theme.primary : null;
    }
    if (section !== 'body') return null;

    if (colIndex === diffColIndex) {
      if (value === '-' || value === plusZeroFormatted) {
        return PDF_COLORS.inkMuted;
      }
      return value.startsWith('-') ? PDF_COLORS.diffNegative : theme.darkAccent;
    }

    if (muteZeroColumns.has(colIndex) && value === zeroFormatted) {
      return PDF_COLORS.inkMuted;
    }

    return null;
  };
}
