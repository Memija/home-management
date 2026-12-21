import { TestBed } from '@angular/core/testing';
import { PdfService } from './pdf.service';
import { LanguageService } from './language.service';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';

const mockJsPDFConstructor = vi.fn();
const mockAutoTable = vi.fn();

class MockPdfDocument {
  constructor(...args: unknown[]) {
    return mockJsPDFConstructor(...args);
  }
}

interface MockDoc {
  addImage: import('vitest').Mock;
  setFontSize: import('vitest').Mock;
  setFont: import('vitest').Mock;
  registerFont: import('vitest').Mock;
  setTextColor: import('vitest').Mock;
  setFillColor: import('vitest').Mock;
  text: import('vitest').Mock;
  rect: import('vitest').Mock;
  roundedRect: import('vitest').Mock;
  save: import('vitest').Mock;
  setPage: import('vitest').Mock;
  getNumberOfPages: import('vitest').Mock<() => number>;
  setDrawColor: import('vitest').Mock;
  setLineWidth: import('vitest').Mock;
  line: import('vitest').Mock;
  measureTextWidth: import('vitest').Mock;
  internal: {
    pageSize: { width: number; height: number };
  };
}

interface MockLanguageService {
  translate: import('vitest').Mock<(key: string) => string>;
  currentLang: import('vitest').Mock<() => string>;
  currentLocale: import('vitest').Mock<() => string>;
  formatDate: import('vitest').Mock<() => string>;
}

describe('PdfService', () => {
  let service: PdfService;
  let mockLanguageService: MockLanguageService;
  let mockDoc: MockDoc;

  beforeEach(() => {
    mockLanguageService = {
      translate: vi.fn().mockImplementation((key: string) => {
        if (key === 'PDF.GENERATED_ON') {
          return mockLanguageService.currentLang() === 'de' ? 'Erstellt am' : 'Generated on';
        }
        if (key === 'PDF.DIFFERENCE') {
          return mockLanguageService.currentLang() === 'de' ? 'Differenz' : 'Difference';
        }
        return key;
      }),
      currentLang: vi.fn().mockReturnValue('en'),
      currentLocale: vi.fn().mockReturnValue('en-US'),
      formatDate: vi.fn().mockReturnValue('Jan 1, 2023'),
    };

    // Reset mocks
    mockJsPDFConstructor.mockReset();
    mockAutoTable.mockReset();

    // Mock Image to prevent timeout
    window.Image = class {
      onload: (() => void) | null = null;
      onerror: ((err: Error) => void) | null = null;
      width = 100;
      height = 100;
      set src(_val: string) {
        setTimeout(() => {
          // Fail by default to speed up tests (service catches error)
          if (this.onerror) this.onerror(new Error('Image mock error'));
        }, 0);
      }
    } as unknown as typeof Image;

    // Mock PdfDocument instance
    mockDoc = {
      addImage: vi.fn(),
      setFontSize: vi.fn(),
      setFont: vi.fn(),
      registerFont: vi.fn(),
      setTextColor: vi.fn(),
      setFillColor: vi.fn(),
      text: vi.fn(),
      rect: vi.fn(),
      roundedRect: vi.fn(),
      save: vi.fn(),
      setPage: vi.fn(),
      getNumberOfPages: vi.fn().mockReturnValue(1),
      setDrawColor: vi.fn(),
      setLineWidth: vi.fn(),
      line: vi.fn(),
      measureTextWidth: vi.fn((content: string, size = 10) => content.length * size * 0.2),
      internal: {
        pageSize: { width: 297, height: 210 },
      },
    };

    mockJsPDFConstructor.mockImplementation(() => mockDoc);

    TestBed.configureTestingModule({
      providers: [PdfService, { provide: LanguageService, useValue: mockLanguageService }],
    });
    service = TestBed.inject(PdfService);
    (service as unknown as { pdfLibsPromise: Promise<unknown> }).pdfLibsPromise = Promise.resolve({
      PdfDocument: MockPdfDocument,
      renderPdfTable: mockAutoTable,
    });

    // Spy on console.warn to suppress expected warnings
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('exportWaterToPdf', () => {
    it('should generate PDF and save it', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 20,
          bathroomWarm: 30,
          bathroomCold: 40,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      expect(mockJsPDFConstructor).toHaveBeenCalledWith('landscape');

      // Check for calls to doc methods
      expect(mockDoc.text).toHaveBeenCalled();
      expect(mockDoc.save).toHaveBeenCalledWith('test.pdf');

      // Check autoTable was called
      expect(mockAutoTable).toHaveBeenCalled();
      const callArgs = mockAutoTable.mock.calls[0];
      expect(callArgs[0]).toBe(mockDoc); // first arg is doc
      expect(callArgs[1].body).toHaveLength(1); // One record
    });

    it('should calculate differences correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 10,
          bathroomWarm: 10,
          bathroomCold: 10,
        }, // Total 40
        {
          date: new Date('2023-01-02'),
          kitchenWarm: 11,
          kitchenCold: 11,
          bathroomWarm: 11,
          bathroomCold: 11,
        }, // Total 44
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data).toHaveLength(2);
      // First row difference should be '-'
      expect(data[0][6]).toBe('-');
      // Second row difference should be '+4.00'
      expect(data[1][6]).toBe('+4.00');
    });

    it('should handle meter resets correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 100,
          kitchenCold: 100,
          bathroomWarm: 100,
          bathroomCold: 100,
        }, // Total 400
        {
          date: new Date('2023-01-02'),
          kitchenWarm: 5,
          kitchenCold: 105, // kitchenWarm reset (100 -> 5)
          bathroomWarm: 105,
          bathroomCold: 105,
        }, // Total 320.
        // Real consumption:
        // kW: 5 (reset), kC: 5
        // bW: 5, bC: 5
        // Total Diff: 20
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data).toHaveLength(2);
      // With old logic: 320 - 400 = -80.
      // With new logic: 5 + 5 + 5 + 5 = 20.
      expect(data[1][6]).toBe('+20.00');
    });

    it('should handle german date formatting', async () => {
      mockLanguageService.currentLang.mockReturnValue('de');

      const records = [
        {
          date: new Date('2023-12-31'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 0,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      expect(callArgs[1].body).toBeDefined();

      const textCalls = mockDoc.text.mock.calls;
      const generatedText = textCalls.find(
        (args: unknown[]) =>
          typeof args[0] === 'string' && (args[0] as string).startsWith('Erstellt am'),
      );
      expect(generatedText).toBeDefined();
    });

    it('should register loaded Unicode TrueType fonts on the PDF document when available', async () => {
      const mockRegular = { id: 'regular' };
      const mockBold = { id: 'bold' };
      const loadPdfFontPair = vi.fn().mockResolvedValue({ regular: mockRegular, bold: mockBold });
      (service as unknown as { pdfLibsPromise: Promise<unknown> }).pdfLibsPromise = Promise.resolve(
        {
          PdfDocument: MockPdfDocument,
          renderPdfTable: mockAutoTable,
          loadPdfFontPair,
        },
      );
      mockLanguageService.currentLang.mockReturnValue('sr');

      await service.exportWaterToPdf([], 'sr-water.pdf');

      expect(loadPdfFontPair).toHaveBeenCalledWith('sr', expect.any(String));
      expect(mockDoc.registerFont).toHaveBeenCalledWith('regular', mockRegular);
      expect(mockDoc.registerFont).toHaveBeenCalledWith('bold', mockBold);
    });

    it('should handle image loading error gracefully', async () => {
      await expect(service.exportWaterToPdf([], 'test.pdf')).resolves.not.toThrow();
      expect(mockDoc.save).toHaveBeenCalledWith('test.pdf');
    });
  });

  describe('exportHeatingToPdf', () => {
    it('should generate PDF for heating records', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: {
            room_1: 10,
            room_2: 20,
          },
        },
      ];
      const roomNames = ['Living Room', 'Bedroom'];

      await service.exportHeatingToPdf(records, roomNames, 'heating-test.pdf');

      expect(mockJsPDFConstructor).toHaveBeenCalledWith('landscape');
      expect(mockDoc.text).toHaveBeenCalled();
      expect(mockDoc.save).toHaveBeenCalledWith('heating-test.pdf');
      expect(mockAutoTable).toHaveBeenCalled();
    });

    it('should calculate heating totals correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 10, room_2: 20 }, // Total 30
        },
        {
          date: new Date('2023-01-02'),
          rooms: { room_1: 15, room_2: 25 }, // Total 40
        },
      ];
      const roomNames = ['Living Room', 'Bedroom'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data).toHaveLength(2);
      // Verify totals are calculated (room_1 + room_2)
      expect(data[0][3]).toBe('30.00'); // Total column for first record
      expect(data[1][3]).toBe('40.00'); // Total column for second record
    });

    it('should handle empty heating records', async () => {
      await service.exportHeatingToPdf([], [], 'empty.pdf');

      expect(mockDoc.save).toHaveBeenCalledWith('empty.pdf');
    });

    it('should generate correct column headers from room names', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 10, room_2: 20, room_3: 30 },
        },
      ];
      const roomNames = ['Kitchen', 'Bathroom', 'Office'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const head = callArgs[1].head[0];

      // Should have Date, room columns, Total, Difference
      expect(head.length).toBeGreaterThanOrEqual(5); // Date + 3 rooms + Total + Diff
    });

    it('should calculate heating differences with resets correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 100 },
        },
        {
          date: new Date('2023-01-02'),
          rooms: { room_1: 5 }, // Reset 100 -> 5
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // Difference logic: 5 (reset) = +5.00
      expect(data[1][3]).toBe('+5.00');
    });

    it('should configure year separator hook', async () => {
      const records = [
        {
          date: new Date('2022-12-31'),
          rooms: { room_1: 10 },
        },
        {
          date: new Date('2023-01-01'), // New year
          rooms: { room_1: 20 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const options = callArgs[1];

      expect(options.willDrawCell).toBeInstanceOf(Function);

      // We can try to manually invoke the hook to ensure it doesn't crash
      const mockHookData = {
        section: 'body',
        row: { index: 1 },
        column: { index: 0 },
        doc: mockDoc,
        cell: { y: 50 },
        table: {},
      };

      options.willDrawCell(mockHookData);

      // Should have called doc.line because year changed 2022 -> 2023
      expect(mockDoc.line).toHaveBeenCalled();
    });
  });

  describe('exportElectricityToPdf', () => {
    it('should generate PDF and save it', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records, 'electricity-test.pdf');

      expect(mockJsPDFConstructor).toHaveBeenCalledWith('portrait');
      expect(mockDoc.text).toHaveBeenCalled();
      expect(mockDoc.save).toHaveBeenCalledWith('electricity-test.pdf');
      expect(mockAutoTable).toHaveBeenCalled();

      const callArgs = mockAutoTable.mock.calls[0];
      expect(callArgs[0]).toBe(mockDoc);
      expect(callArgs[1].body).toHaveLength(1);
    });

    it('should use default filename when not provided', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records);

      expect(mockDoc.save).toHaveBeenCalledWith('electricity-consumption.pdf');
    });

    it('should calculate differences correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
        {
          date: new Date('2023-01-02'),
          value: 12600,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data).toHaveLength(2);
      // First row difference should be '-'
      expect(data[0][2]).toBe('-');
      // Second row difference should be '+100.00'
      expect(data[1][2]).toBe('+100.00');
    });

    it('should handle negative differences correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12600,
        },
        {
          date: new Date('2023-01-02'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // Second row difference should be '-100.00'
      expect(data[1][2]).toBe('-100.00');
    });

    it('should handle german date formatting', async () => {
      mockLanguageService.currentLang.mockReturnValue('de');

      const records = [
        {
          date: new Date('2023-12-31'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const textCalls = mockDoc.text.mock.calls;
      const generatedText = textCalls.find(
        (args: unknown[]) =>
          typeof args[0] === 'string' && (args[0] as string).startsWith('Erstellt am'),
      );
      expect(generatedText).toBeDefined();
    });

    it('should use English formatting for non-German languages', async () => {
      mockLanguageService.currentLang.mockReturnValue('en');

      const records = [
        {
          date: new Date('2023-12-31'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const textCalls = mockDoc.text.mock.calls;
      const generatedText = textCalls.find(
        (args: unknown[]) =>
          typeof args[0] === 'string' && (args[0] as string).startsWith('Generated on'),
      );
      expect(generatedText).toBeDefined();
    });

    it('should handle empty electricity records', async () => {
      await service.exportElectricityToPdf([], 'empty.pdf');

      expect(mockDoc.save).toHaveBeenCalledWith('empty.pdf');
      expect(mockAutoTable).toHaveBeenCalled();

      const callArgs = mockAutoTable.mock.calls[0];
      expect(callArgs[1].body).toHaveLength(0);
    });

    it('should sort records by date before exporting', async () => {
      const records = [
        {
          date: new Date('2023-01-15'),
          value: 12600,
        },
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
        {
          date: new Date('2023-01-10'),
          value: 12550,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // First row should be Jan 1 (12,500.00), last should be Jan 15 (12,600.00)
      expect(data[0][1]).toBe('12,500.00');
      expect(data[1][1]).toBe('12,550.00');
      expect(data[2][1]).toBe('12,600.00');
    });

    it('should have correct table headers', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const head = callArgs[1].head[0];

      // Should have Date, Value, Difference columns
      expect(head).toHaveLength(3);
    });

    it('should apply correct styling to table', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const options = callArgs[1];

      // Verify accessible amber-bronze theme colors for electricity
      expect(options.headStyles.fillColor).toEqual([161, 98, 7]);
      expect(options.headStyles.textColor).toBe(255); // White text on dark amber-bronze
      expect(options.theme).toBe('striped');
    });

    it('should register loaded Unicode TrueType fonts on the PDF document when available', async () => {
      const mockRegular = { id: 'regular' };
      const mockBold = { id: 'bold' };
      const loadPdfFontPair = vi.fn().mockResolvedValue({ regular: mockRegular, bold: mockBold });
      (service as unknown as { pdfLibsPromise: Promise<unknown> }).pdfLibsPromise = Promise.resolve(
        {
          PdfDocument: MockPdfDocument,
          renderPdfTable: mockAutoTable,
          loadPdfFontPair,
        },
      );
      mockLanguageService.currentLang.mockReturnValue('sr');

      await service.exportWaterToPdf([], 'sr-water.pdf');

      expect(loadPdfFontPair).toHaveBeenCalledWith('sr', expect.any(String));
      expect(mockDoc.registerFont).toHaveBeenCalledWith('regular', mockRegular);
      expect(mockDoc.registerFont).toHaveBeenCalledWith('bold', mockBold);
    });

    it('should handle image loading error gracefully', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
      ];

      // Image mock is set to fail by default
      await service.exportElectricityToPdf(records, 'test.pdf');

      // Should still complete and save
      expect(mockDoc.save).toHaveBeenCalledWith('test.pdf');
    });

    it('should add page numbers to all pages', async () => {
      mockDoc.getNumberOfPages.mockReturnValue(3);

      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      // Should call setPage for each page
      expect(mockDoc.setPage).toHaveBeenCalledWith(1);
      expect(mockDoc.setPage).toHaveBeenCalledWith(2);
      expect(mockDoc.setPage).toHaveBeenCalledWith(3);
    });

    it('should handle zero difference correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 12500,
        },
        {
          date: new Date('2023-01-02'),
          value: 12500,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // Zero difference should show '+0.00'
      expect(data[1][2]).toBe('+0.00');
    });

    it('should handle single record correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 1000,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data).toHaveLength(1);
      expect(data[0][1]).toBe('1,000.00');
      expect(data[0][2]).toBe('-'); // No previous record for difference
    });

    it('should handle very large values correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 99999999.99,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data[0][1]).toBe('99,999,999.99');
    });

    it('should handle zero value correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          value: 0,
        },
      ];

      await service.exportElectricityToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data[0][1]).toBe('0.00');
    });
  });

  describe('exportWaterToPdf - additional edge cases', () => {
    it('should use default filename when not provided', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 20,
          bathroomWarm: 30,
          bathroomCold: 40,
        },
      ];

      await service.exportWaterToPdf(records);

      expect(mockDoc.save).toHaveBeenCalledWith('water-consumption.pdf');
    });

    it('should handle all zero values', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 0,
          kitchenCold: 0,
          bathroomWarm: 0,
          bathroomCold: 0,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data[0][5]).toBe('0.00'); // Total should be 0
    });

    it('should handle zero difference correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 10,
          bathroomWarm: 10,
          bathroomCold: 10,
        },
        {
          date: new Date('2023-01-02'),
          kitchenWarm: 10,
          kitchenCold: 10,
          bathroomWarm: 10,
          bathroomCold: 10,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // Zero difference should show '+0.00'
      expect(data[1][6]).toBe('+0.00');
    });

    it('should handle multiple meter resets in single record', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 100,
          kitchenCold: 200,
          bathroomWarm: 300,
          bathroomCold: 400,
        },
        {
          date: new Date('2023-01-02'),
          kitchenWarm: 5,
          kitchenCold: 10, // Both kitchen meters reset
          bathroomWarm: 15,
          bathroomCold: 20, // Both bathroom meters reset
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // All meters reset: 5 + 10 + 15 + 20 = 50
      expect(data[1][6]).toBe('+50.00');
    });

    it('should sort unsorted records by date before calculating differences', async () => {
      const records = [
        {
          date: new Date('2023-01-15'),
          kitchenWarm: 15,
          kitchenCold: 15,
          bathroomWarm: 15,
          bathroomCold: 15,
        }, // Total 60
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 10,
          bathroomWarm: 10,
          bathroomCold: 10,
        }, // Total 40
        {
          date: new Date('2023-01-10'),
          kitchenWarm: 12,
          kitchenCold: 12,
          bathroomWarm: 12,
          bathroomCold: 12,
        }, // Total 48
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // After sorting: Jan 1 (40), Jan 10 (48), Jan 15 (60)
      expect(data[0][5]).toBe('40.00');
      expect(data[1][5]).toBe('48.00');
      expect(data[2][5]).toBe('60.00');

      // Differences should be calculated correctly after sorting
      expect(data[0][6]).toBe('-');
      expect(data[1][6]).toBe('+8.00'); // 48 - 40
      expect(data[2][6]).toBe('+12.00'); // 60 - 48
    });

    it('should handle single record correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 20,
          bathroomWarm: 30,
          bathroomCold: 40,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data).toHaveLength(1);
      expect(data[0][5]).toBe('100.00'); // Total
      expect(data[0][6]).toBe('-'); // No previous record
    });

    it('should handle very large meter values correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 9999999,
          kitchenCold: 9999999,
          bathroomWarm: 9999999,
          bathroomCold: 9999999,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data[0][5]).toBe('39,999,996.00');
    });

    it('should add page numbers to all pages', async () => {
      mockDoc.getNumberOfPages.mockReturnValue(5);

      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 20,
          bathroomWarm: 30,
          bathroomCold: 40,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      // Should call setPage for each page
      expect(mockDoc.setPage).toHaveBeenCalledWith(1);
      expect(mockDoc.setPage).toHaveBeenCalledWith(5);
    });

    it('should use German difference label when language is German', async () => {
      mockLanguageService.currentLang.mockReturnValue('de');

      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 10,
          bathroomWarm: 10,
          bathroomCold: 10,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const headers = callArgs[1].head[0];

      // Last header should be 'Differenz'
      expect(headers.at(-1)).toBe('Differenz');
    });

    it('should use English difference label when language is English', async () => {
      mockLanguageService.currentLang.mockReturnValue('en');

      const records = [
        {
          date: new Date('2023-01-01'),
          kitchenWarm: 10,
          kitchenCold: 10,
          bathroomWarm: 10,
          bathroomCold: 10,
        },
      ];

      await service.exportWaterToPdf(records, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const headers = callArgs[1].head[0];

      // Last header should be 'Difference'
      expect(headers.at(-1)).toBe('Difference');
    });
  });

  describe('exportHeatingToPdf - additional edge cases', () => {
    it('should use default filename when not provided', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 10 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames);

      expect(mockDoc.save).toHaveBeenCalledWith('heating-consumption.pdf');
    });

    it('should handle single record correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 50, room_2: 50 },
        },
      ];
      const roomNames = ['Room 1', 'Room 2'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data).toHaveLength(1);
      expect(data[0][3]).toBe('100.00'); // Total
      expect(data[0][4]).toBe('-'); // No previous record
    });

    it('should handle german date formatting', async () => {
      mockLanguageService.currentLang.mockReturnValue('de');

      const records = [
        {
          date: new Date('2023-12-31'),
          rooms: { room_1: 10 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const textCalls = mockDoc.text.mock.calls;
      const generatedText = textCalls.find(
        (args: unknown[]) =>
          typeof args[0] === 'string' && (args[0] as string).startsWith('Erstellt am'),
      );
      expect(generatedText).toBeDefined();
    });

    it('should handle zero difference correctly', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 100 },
        },
        {
          date: new Date('2023-01-02'),
          rooms: { room_1: 100 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // Zero difference should show '+0.00'
      expect(data[1][3]).toBe('+0.00');
    });

    it('should handle empty rooms object', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: {},
        },
      ];
      const roomNames: string[] = [];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data).toHaveLength(1);
      expect(data[0][1]).toBe('0.00'); // Total of empty rooms is 0
    });

    it('should handle new room added between records', async () => {
      const records: { date: Date; rooms: Record<string, number> }[] = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 100 },
        },
        {
          date: new Date('2023-01-02'),
          rooms: { room_1: 110, room_2: 50 }, // room_2 is new
        },
      ];
      const roomNames = ['Room 1', 'Room 2'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // Difference: room_1 (110-100=10) + room_2 (50-0=50) = 60
      expect(data[1][4]).toBe('+60.00');
    });

    it('should handle all zero room values', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 0, room_2: 0, room_3: 0 },
        },
      ];
      const roomNames = ['Room 1', 'Room 2', 'Room 3'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      expect(data[0][4]).toBe('0.00'); // Total column
      expect(data[0][5]).toBe('-'); // Difference column
    });

    it('should handle multiple resets across different rooms', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 100, room_2: 200 },
        },
        {
          date: new Date('2023-01-02'),
          rooms: { room_1: 5, room_2: 10 }, // Both reset
        },
      ];
      const roomNames = ['Room 1', 'Room 2'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // Resets: room_1 (5) + room_2 (10) = 15
      expect(data[1][4]).toBe('+15.00');
    });

    it('should sort records by date before exporting', async () => {
      const records = [
        {
          date: new Date('2023-01-15'),
          rooms: { room_1: 150 },
        },
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 100 },
        },
        {
          date: new Date('2023-01-10'),
          rooms: { room_1: 120 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // Should be sorted: Jan 1 (100), Jan 10 (120), Jan 15 (150)
      expect(data[0][2]).toBe('100.00');
      expect(data[1][2]).toBe('120.00');
      expect(data[2][2]).toBe('150.00');
    });

    it('should add page numbers to all pages', async () => {
      mockDoc.getNumberOfPages.mockReturnValue(4);

      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 10 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      // Should call setPage for each page
      expect(mockDoc.setPage).toHaveBeenCalledWith(1);
      expect(mockDoc.setPage).toHaveBeenCalledWith(4);
    });

    it('should handle missing room value as zero', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 100 }, // room_2 missing
        },
      ];
      const roomNames = ['Room 1', 'Room 2'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const data = callArgs[1].body;

      // room_2 should show as 0.00
      expect(data[0][2]).toBe('0.00');
      // Total should be 100
      expect(data[0][3]).toBe('100.00');
    });

    it('should use German difference label when language is German', async () => {
      mockLanguageService.currentLang.mockReturnValue('de');

      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 10 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const headers = callArgs[1].head[0];

      // Last header should be 'Differenz'
      expect(headers.at(-1)).toBe('Differenz');
    });

    it('should apply correct styling for heating theme', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 10 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const options = callArgs[1];

      // Verify terracotta orange theme colors for heating
      expect(options.headStyles.fillColor).toEqual([194, 65, 12]);
      expect(options.headStyles.textColor).toBe(255);
      expect(options.theme).toBe('striped');
    });

    it('should not draw year separator line for first row', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 10 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const options = callArgs[1];

      // Clear header/footer divider lines before invoking cell hook
      mockDoc.line.mockClear();

      // Invoke the hook for first row
      const mockHookData = {
        section: 'body',
        row: { index: 0 },
        column: { index: 0 },
        doc: mockDoc,
        cell: { y: 50 },
        table: {},
      };

      options.willDrawCell(mockHookData);

      // Should not draw line for first row
      expect(mockDoc.line).not.toHaveBeenCalled();
    });

    it('should not draw year separator line when year is same', async () => {
      const records = [
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 10 },
        },
        {
          date: new Date('2023-06-15'),
          rooms: { room_1: 20 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const options = callArgs[1];

      // Clear header/footer divider lines before invoking cell hook
      mockDoc.line.mockClear();

      // Invoke the hook for second row, same year
      const mockHookData = {
        section: 'body',
        row: { index: 1 },
        column: { index: 0 },
        doc: mockDoc,
        cell: { y: 60 },
        table: {},
      };

      options.willDrawCell(mockHookData);

      // Should not draw line since same year
      expect(mockDoc.line).not.toHaveBeenCalled();
    });

    it('should not draw line for header section', async () => {
      const records = [
        {
          date: new Date('2022-12-31'),
          rooms: { room_1: 10 },
        },
        {
          date: new Date('2023-01-01'),
          rooms: { room_1: 20 },
        },
      ];
      const roomNames = ['Room 1'];

      await service.exportHeatingToPdf(records, roomNames, 'test.pdf');

      const callArgs = mockAutoTable.mock.calls[0];
      const options = callArgs[1];

      // Clear header/footer divider lines before invoking cell hook
      mockDoc.line.mockClear();

      // Invoke the hook for header section
      const mockHookData = {
        section: 'head', // Not 'body'
        row: { index: 1 },
        column: { index: 0 },
        doc: mockDoc,
        cell: { y: 50 },
        table: {},
      };

      options.willDrawCell(mockHookData);

      // Should not draw line for header
      expect(mockDoc.line).not.toHaveBeenCalled();
    });

    it('should map room values strictly by roomIds when provided regardless of JSON key order', async () => {
      const records = [
        {
          date: new Date('2024-01-01'),
          rooms: { room_3: 0, room_1: 129, room_2: 253 },
        },
        {
          date: new Date('2024-01-08'),
          rooms: { room_1: 147, room_3: 5, room_2: 266 },
        },
      ];
      const roomNames = ['Kids room', 'Bedroom', 'Livingroom'];
      const roomIds = ['room_2', 'room_1', 'room_3'];

      await service.exportHeatingToPdf(records, roomNames, 'ordered.pdf', roomIds);

      const options = mockAutoTable.mock.calls[0][1];
      // Row 0: Kids room (room_2=253), Bedroom (room_1=129), Livingroom (room_3=0)
      expect(options.body[0].slice(1, 4)).toEqual(['253.00', '129.00', '0.00']);
      // Row 1: Kids room (room_2=266), Bedroom (room_1=147), Livingroom (room_3=5)
      expect(options.body[1].slice(1, 4)).toEqual(['266.00', '147.00', '5.00']);
      // Summary footer row totals period consumption (+36.00)
      expect(options.foot[0].at(-1)).toBe('+36.00');
    });

    it('should use compact table styling for dense 6+ room heating reports and wire cellTextColor & onNewPage', async () => {
      const rooms = { r1: 10, r2: 0, r3: 20, r4: 30, r5: 40, r6: 50 };
      const records = [
        { date: new Date('2024-01-01'), rooms },
        { date: new Date('2024-01-08'), rooms: { ...rooms, r1: 25 } },
      ];
      const roomNames = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'];
      const roomIds = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'];

      await service.exportHeatingToPdf(records, roomNames, 'dense.pdf', roomIds);

      const options = mockAutoTable.mock.calls[0][1];
      expect(options.styles.fontSize).toBe(7.5);
      expect(options.cellTextColor('body', 0, 2, '0.00')).toEqual([148, 163, 184]);
      expect(options.cellTextColor('body', 0, 8, '-')).toEqual([148, 163, 184]);
      expect(options.cellTextColor('body', 1, 8, '+15.00')).toEqual([154, 52, 18]);
      expect(options.cellTextColor('body', 1, 8, '-5.00')).toEqual([185, 28, 28]);
      expect(options.cellTextColor('foot', 0, 8, '+15.00')).toEqual([194, 65, 12]);
      expect(options.cellTextColor('head', 0, 0, 'Date')).toBeNull();
      expect(options.onNewPage(mockDoc, 2)).toBe(15.5);
    });
  });
});
