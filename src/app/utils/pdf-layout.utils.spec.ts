import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PdfWriter } from './pdf-document';
import {
  PDF_COLORS,
  PDF_REPORT_THEMES,
  drawHeatingYearSeparator,
  renderPdfContinuationHeader,
  renderPdfPageNumbers,
  renderPdfReportHeader,
  renderPdfSummaryCards,
} from './pdf-layout.utils';

interface MockLayoutDoc {
  doc: PdfWriter;
  addImage: ReturnType<typeof vi.fn>;
  setFontSize: ReturnType<typeof vi.fn>;
  setFont: ReturnType<typeof vi.fn>;
  setTextColor: ReturnType<typeof vi.fn>;
  setFillColor: ReturnType<typeof vi.fn>;
  setDrawColor: ReturnType<typeof vi.fn>;
  setLineWidth: ReturnType<typeof vi.fn>;
  text: ReturnType<typeof vi.fn>;
  rect: ReturnType<typeof vi.fn>;
  roundedRect: ReturnType<typeof vi.fn>;
  line: ReturnType<typeof vi.fn>;
  setPage: ReturnType<typeof vi.fn>;
  getNumberOfPages: ReturnType<typeof vi.fn>;
  measureTextWidth: ReturnType<typeof vi.fn>;
}

function createMockWriter(pageCount = 1, pageWidth = 297, pageHeight = 210): MockLayoutDoc {
  const addImage = vi.fn();
  const setFontSize = vi.fn();
  const setFont = vi.fn();
  const setTextColor = vi.fn();
  const setFillColor = vi.fn();
  const setDrawColor = vi.fn();
  const setLineWidth = vi.fn();
  const text = vi.fn();
  const rect = vi.fn();
  const roundedRect = vi.fn();
  const line = vi.fn();
  const setPage = vi.fn();
  const getNumberOfPages = vi.fn().mockReturnValue(pageCount);
  const measureTextWidth = vi.fn(
    (content: string, fontSizePt = 10, isBold = false) =>
      content.length * fontSizePt * 0.22 * (isBold ? 1.05 : 1),
  );

  const doc: PdfWriter = {
    internal: { pageSize: { width: pageWidth, height: pageHeight } },
    addImage,
    setFontSize,
    setFont,
    setTextColor,
    setFillColor,
    setDrawColor,
    setLineWidth,
    text,
    rect,
    roundedRect,
    line,
    addPage: vi.fn(),
    setPage,
    getNumberOfPages,
    measureTextWidth,
    toBytes: vi.fn().mockReturnValue(new Uint8Array()),
    save: vi.fn(),
  };

  return {
    doc,
    addImage,
    setFontSize,
    setFont,
    setTextColor,
    setFillColor,
    setDrawColor,
    setLineWidth,
    text,
    rect,
    roundedRect,
    line,
    setPage,
    getNumberOfPages,
    measureTextWidth,
  };
}

function installDefaultLogoMocks(): { getLoadedSrc: () => string | undefined } {
  let loadedSrc: string | undefined;
  class MockImage {
    width = 64;
    height = 64;
    crossOrigin = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(url: string) {
      loadedSrc = url;
      queueMicrotask(() => this.onload?.());
    }
  }
  vi.stubGlobal('Image', MockImage);

  const origCreateElement = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
    if (tagName === 'canvas') {
      return {
        width: 0,
        height: 0,
        getContext: vi.fn(() => ({ drawImage: vi.fn() })),
        toDataURL: vi.fn().mockReturnValue('data:image/png;base64,default-logo'),
      } as unknown as HTMLCanvasElement;
    }
    return origCreateElement(tagName);
  });

  return { getLoadedSrc: () => loadedSrc };
}

describe('pdf-layout.utils', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('renderPdfReportHeader', () => {
    it('should embed provided logoPromise, render top accent bar, unit pill, and styled header text', async () => {
      const pdf = createMockWriter();

      const nextY = await renderPdfReportHeader(pdf.doc, {
        appName: 'Home Management',
        title: 'Water Report',
        generatedText: 'Generated on 2026-11-13',
        themeColor: [0, 92, 191],
        softBg: [239, 246, 255],
        borderTint: [191, 219, 254],
        unitNote: 'All values are in liters (L)',
        logoPromise: Promise.resolve('data:image/png;base64,custom'),
      });

      expect(nextY).toBe(28.5);
      expect(pdf.rect).toHaveBeenCalledWith(0, 0, 297, 2.6, 'F');
      expect(pdf.addImage).toHaveBeenCalledWith(
        'data:image/png;base64,custom',
        'PNG',
        14,
        7.5,
        13,
        13,
      );
      expect(pdf.setFont).toHaveBeenCalledWith('helvetica', 'bold');
      expect(pdf.setTextColor).toHaveBeenCalledWith(0, 92, 191);
      expect(pdf.text).toHaveBeenCalledWith('Home Management', 30.5, 12);
      expect(pdf.text).toHaveBeenCalledWith('Water Report', 30.5, 19.2);
      expect(pdf.text).toHaveBeenCalledWith('Generated on 2026-11-13', 283, 12, { align: 'right' });
      expect(pdf.roundedRect).toHaveBeenCalled();
      expect(pdf.text).toHaveBeenCalledWith(
        'All values are in liters (L)',
        expect.any(Number),
        expect.any(Number),
        { align: 'center' },
      );
      expect(pdf.line).toHaveBeenCalledWith(14, 24.5, 283, 24.5);
    });

    it('should load default /assets/logo-128.png when logoPromise is omitted', async () => {
      const logoTracker = installDefaultLogoMocks();
      const pdf = createMockWriter();

      await renderPdfReportHeader(pdf.doc, {
        appName: 'App',
        title: 'Heating',
        generatedText: 'Today',
        themeColor: [194, 65, 12],
      });

      expect(logoTracker.getLoadedSrc()).toBe('/assets/logo-128.png');
      expect(pdf.addImage).toHaveBeenCalledWith(
        'data:image/png;base64,default-logo',
        'PNG',
        14,
        7.5,
        13,
        13,
      );
    });

    it('should warn and shift title cleanly to left margin when logo loading fails', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const pdf = createMockWriter();
      const logoError = new Error('Missing logo');

      await renderPdfReportHeader(pdf.doc, {
        appName: 'App',
        title: 'Electricity',
        generatedText: 'Today',
        themeColor: [161, 98, 7],
        logoPromise: Promise.reject(logoError),
      });

      expect(warnSpy).toHaveBeenCalledWith('Could not load logo for PDF:', logoError);
      expect(pdf.addImage).not.toHaveBeenCalled();
      expect(pdf.text).toHaveBeenCalledWith('App', 14, 12);
      expect(pdf.text).toHaveBeenCalledWith('Electricity', 14, 19.2);
      expect(pdf.text).toHaveBeenCalledWith('Today', 283, 12, { align: 'right' });
    });
  });

  describe('renderPdfSummaryCards', () => {
    it('should return startY unchanged when cards array is empty', () => {
      const mock = createMockWriter();
      const nextY = renderPdfSummaryCards(mock.doc, [], {
        startY: 28.5,
        theme: PDF_REPORT_THEMES.water,
      });

      expect(nextY).toBe(28.5);
      expect(mock.roundedRect).not.toHaveBeenCalled();
      expect(mock.text).not.toHaveBeenCalled();
    });

    it('should render standard and highlighted weighted KPI cards and advance cursorY', () => {
      const mock = createMockWriter(1, 297, 210);
      const nextY = renderPdfSummaryCards(
        mock.doc,
        [
          { label: 'Period', value: 'Jan 1, 2026 – Mar 1, 2026', weight: 1.5 },
          { label: 'Readings', value: '12', weight: 0.7 },
          { label: 'Total Consumption', value: '1,234.00 L', weight: 1, highlight: true },
        ],
        { startY: 28.5, theme: PDF_REPORT_THEMES.water },
      );

      expect(nextY).toBe(48.5);
      expect(mock.roundedRect).toHaveBeenCalledTimes(4);
      expect(mock.setFillColor).toHaveBeenCalledWith(...PDF_COLORS.surfaceMuted);
      expect(mock.setFillColor).toHaveBeenCalledWith(...PDF_REPORT_THEMES.water.softBg);
      expect(mock.setFillColor).toHaveBeenCalledWith(...PDF_REPORT_THEMES.water.primary);
      expect(mock.text).toHaveBeenCalledWith('Period', expect.any(Number), expect.any(Number));
      expect(mock.text).toHaveBeenCalledWith('1,234.00 L', expect.any(Number), expect.any(Number));
    });
  });

  describe('renderPdfContinuationHeader', () => {
    it('should render top accent bar, brand title, optional right text, and divider line', () => {
      const mock = createMockWriter(1, 297, 210);
      const tableY = renderPdfContinuationHeader(mock.doc, {
        appName: 'Home Management',
        title: 'Heating Consumption',
        rightText: 'Dec 10, 2023 – Mar 8, 2026',
        themeColor: PDF_REPORT_THEMES.heating.primary,
      });

      expect(tableY).toBe(15.5);
      expect(mock.rect).toHaveBeenCalledWith(0, 0, 297, 1.6, 'F');
      expect(mock.text).toHaveBeenCalledWith('Home Management', expect.any(Number), 8.9);
      expect(mock.text).toHaveBeenCalledWith('  ·  Heating Consumption', expect.any(Number), 8.9);
      expect(mock.text).toHaveBeenCalledWith('Dec 10, 2023 – Mar 8, 2026', 283, 8.9, {
        align: 'right',
      });
      expect(mock.line).toHaveBeenCalledWith(14, 12, 283, 12);
    });

    it('should omit rightText when not provided', () => {
      const mock = createMockWriter(1, 210, 297);
      renderPdfContinuationHeader(mock.doc, {
        appName: 'App',
        title: 'Electricity',
        themeColor: PDF_REPORT_THEMES.electricity.primary,
      });

      expect(mock.text).toHaveBeenCalledTimes(2);
    });
  });

  describe('renderPdfPageNumbers', () => {
    it('should render hairline rule and centered i / N footers when leftText is omitted', () => {
      const pdf = createMockWriter(3, 297, 210);

      renderPdfPageNumbers(pdf.doc);

      expect(pdf.setPage).toHaveBeenCalledTimes(3);
      expect(pdf.line).toHaveBeenCalledWith(14, 197, 283, 197);
      expect(pdf.text).toHaveBeenNthCalledWith(1, '1 / 3', 148.5, 202, { align: 'center' });
      expect(pdf.text).toHaveBeenNthCalledWith(2, '2 / 3', 148.5, 202, { align: 'center' });
      expect(pdf.text).toHaveBeenNthCalledWith(3, '3 / 3', 148.5, 202, { align: 'center' });
    });

    it('should render left context label and right-aligned page counter when leftText is provided', () => {
      const pdf = createMockWriter(2, 297, 210);

      renderPdfPageNumbers(pdf.doc, { leftText: 'Home Management  ·  Water' });

      expect(pdf.text).toHaveBeenCalledWith('Home Management  ·  Water', 14, 202);
      expect(pdf.text).toHaveBeenCalledWith('1 / 2', 283, 202, { align: 'right' });
      expect(pdf.text).toHaveBeenCalledWith('2 / 2', 283, 202, { align: 'right' });
    });

    it('should do nothing when document reports zero pages', () => {
      const pdf = createMockWriter(0);

      renderPdfPageNumbers(pdf.doc);

      expect(pdf.setPage).not.toHaveBeenCalled();
      expect(pdf.text).not.toHaveBeenCalled();
    });
  });

  describe('drawHeatingYearSeparator', () => {
    it('should draw an accented separator at first body column when the year changes', () => {
      const pdf = createMockWriter(1, 297, 210);
      const sortedRecords = [
        { date: new Date('2024-12-20T00:00:00Z') },
        { date: '2025-01-05T00:00:00Z' as unknown as Date },
      ];

      drawHeatingYearSeparator(
        {
          section: 'body',
          row: { index: 1 },
          column: { index: 0 },
          doc: pdf.doc,
          cell: { y: 72.5 },
        },
        sortedRecords,
      );

      expect(pdf.setDrawColor).toHaveBeenCalledWith(194, 65, 12);
      expect(pdf.setLineWidth).toHaveBeenCalledWith(0.45);
      expect(pdf.line).toHaveBeenCalledWith(14, 72.5, 283, 72.5);
    });

    it('should skip separator when year transition is the first row on a new page', () => {
      const pdf = createMockWriter(1, 297, 210);
      const sortedRecords = [
        { date: new Date('2024-12-20T00:00:00Z') },
        { date: new Date('2025-01-05T00:00:00Z') },
      ];

      drawHeatingYearSeparator(
        {
          section: 'body',
          row: { index: 1 },
          column: { index: 0 },
          doc: pdf.doc,
          cell: { y: 30 },
          isFirstOnPage: true,
        },
        sortedRecords,
      );

      expect(pdf.line).not.toHaveBeenCalled();
    });

    it('should not draw a separator for same-year rows, row index 0, non-zero columns, or non-body sections', () => {
      const pdf = createMockWriter(1, 297, 210);
      const sortedRecords = [
        { date: new Date('2024-06-01T00:00:00Z') },
        { date: new Date('2024-12-01T00:00:00Z') },
        { date: new Date('2025-01-01T00:00:00Z') },
      ];

      drawHeatingYearSeparator(
        { section: 'body', row: { index: 1 }, column: { index: 0 }, doc: pdf.doc, cell: { y: 50 } },
        sortedRecords,
      );
      drawHeatingYearSeparator(
        { section: 'body', row: { index: 0 }, column: { index: 0 }, doc: pdf.doc, cell: { y: 50 } },
        sortedRecords,
      );
      drawHeatingYearSeparator(
        { section: 'body', row: { index: 2 }, column: { index: 1 }, doc: pdf.doc, cell: { y: 50 } },
        sortedRecords,
      );
      drawHeatingYearSeparator(
        { section: 'head', row: { index: 2 }, column: { index: 0 }, doc: pdf.doc, cell: { y: 50 } },
        sortedRecords,
      );

      expect(pdf.line).not.toHaveBeenCalled();
    });
  });
});
