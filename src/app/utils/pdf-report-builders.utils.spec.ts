import { describe, expect, it } from 'vitest';
import { PDF_REPORT_THEMES } from './pdf-theme.utils';
import {
  PdfReportFormatContext,
  buildElectricityPdfReportSpec,
  buildHeatingPdfReportSpec,
  buildWaterPdfReportSpec,
} from './pdf-report-builders.utils';

function createContext(
  locale = 'en-US',
  translations: Record<string, string> = {},
): PdfReportFormatContext {
  return {
    locale,
    translate: (key: string) => translations[key] ?? key,
    formatDate: (d: Date) => d.toISOString().slice(0, 10),
  };
}

describe('pdf-report-builders.utils', () => {
  describe('buildWaterPdfReportSpec', () => {
    it('should sort records, compute meter-reset-safe diffs, and build 7-column landscape spec', () => {
      const ctx = createContext('en-US', {
        'PDF.DATE': 'Date',
        'WATER.KITCHEN': 'Kitchen',
        'WATER.BATHROOM': 'Bathroom',
        'WATER.WARM': 'Warm',
        'WATER.COLD': 'Cold',
        'HOME.TOTAL': 'Total',
        'PDF.DIFFERENCE': 'Difference',
        'PDF.UNIT_LITERS': 'L',
      });

      const spec = buildWaterPdfReportSpec(
        [
          {
            date: new Date('2025-02-01T00:00:00Z'),
            kitchenWarm: 5,
            kitchenCold: 105,
            bathroomWarm: 105,
            bathroomCold: 105,
          },
          {
            date: new Date('2025-01-01T00:00:00Z'),
            kitchenWarm: 100,
            kitchenCold: 100,
            bathroomWarm: 100,
            bathroomCold: 100,
          },
        ],
        ctx,
      );

      expect(spec.orientation).toBe('landscape');
      expect(spec.theme).toEqual(PDF_REPORT_THEMES.water);
      expect(spec.headers).toEqual([
        'Date',
        'Kitchen Warm',
        'Kitchen Cold',
        'Bathroom Warm',
        'Bathroom Cold',
        'Total',
        'Difference',
      ]);
      expect(spec.body[0][0]).toBe('2025-01-01');
      expect(spec.body[0][5]).toBe('400.00');
      expect(spec.body[0][6]).toBe('-');
      expect(spec.body[1][6]).toBe('+20.00');
      expect(spec.totalConsumption).toBe(20);
      expect(spec.diffColIndex).toBe(6);
      expect(spec.unitLabel).toBe('L');
    });

    it('should append extra water meter columns and include them in total and diff', () => {
      const ctx = createContext('en-US', {
        'PDF.DATE': 'Date',
        'WATER.KITCHEN': 'Kitchen',
        'WATER.BATHROOM': 'Bathroom',
        'WATER.WARM': 'Warm',
        'WATER.COLD': 'Cold',
        'HOME.TOTAL': 'Total',
        'PDF.DIFFERENCE': 'Difference',
        'PDF.UNIT_LITERS': 'L',
      });

      const spec = buildWaterPdfReportSpec(
        [
          {
            date: new Date('2025-01-01T00:00:00Z'),
            kitchenWarm: 100,
            kitchenCold: 100,
            bathroomWarm: 100,
            bathroomCold: 100,
            extraMeters: { meter_1: { cold: 500 } },
          },
          {
            date: new Date('2025-02-01T00:00:00Z'),
            kitchenWarm: 110,
            kitchenCold: 110,
            bathroomWarm: 110,
            bathroomCold: 110,
            extraMeters: { meter_1: { cold: 560 } },
          },
        ],
        ctx,
        [{ id: 'meter_1', name: 'Washing Machine', mode: 'cold' }],
      );

      expect(spec.headers).toEqual([
        'Date',
        'Kitchen Warm',
        'Kitchen Cold',
        'Bathroom Warm',
        'Bathroom Cold',
        'Washing Machine Cold',
        'Total',
        'Difference',
      ]);
      expect(spec.body[0][5]).toBe('500.00');
      expect(spec.body[0][6]).toBe('900.00');
      expect(spec.body[1][7]).toBe('+100.00');
      expect(spec.totalConsumption).toBe(100);
      expect(spec.diffColIndex).toBe(7);
    });
  });

  describe('buildHeatingPdfReportSpec', () => {
    it('should map rooms strictly by roomIds and apply dense sizing for 6+ rooms', () => {
      const ctx = createContext('en-US', {
        'PDF.DATE': 'Date',
        'HOME.TOTAL': 'Total',
        'PDF.DIFFERENCE': 'Difference',
      });

      const spec = buildHeatingPdfReportSpec(
        [
          {
            date: new Date('2024-01-01T00:00:00Z'),
            rooms: { r3: 30, r1: 10, r2: 20, r4: 40, r5: 50, r6: 60 },
          },
          {
            date: new Date('2024-01-08T00:00:00Z'),
            rooms: { r6: 65, r5: 50, r4: 40, r3: 30, r2: 25, r1: 15 },
          },
        ],
        ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'],
        ctx,
        ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'],
      );

      expect(spec.orientation).toBe('landscape');
      expect(spec.theme).toEqual(PDF_REPORT_THEMES.heating);
      expect(spec.body[0].slice(1, 7)).toEqual([
        '10.00',
        '20.00',
        '30.00',
        '40.00',
        '50.00',
        '60.00',
      ]);
      expect(spec.body[0][7]).toBe('210.00');
      expect(spec.body[1][8]).toBe('+15.00');
      expect(spec.totalConsumption).toBe(15);
      expect(spec.styles?.fontSize).toBe(7.5);
      expect(spec.willDrawCell).toBeInstanceOf(Function);
    });

    it('should fall back to Object.keys order when roomIds are omitted', () => {
      const ctx = createContext('en-US', { 'PDF.DATE': '' });
      const spec = buildHeatingPdfReportSpec(
        [{ date: new Date('2024-01-01T00:00:00Z'), rooms: { a: 12, b: 8 } }],
        ['Room A', 'Room B'],
        ctx,
      );

      expect(spec.headers[0]).toBe('Date');
      expect(spec.body[0].slice(1, 4)).toEqual(['12.00', '8.00', '20.00']);
      expect(spec.styles?.fontSize).toBe(8.5);
    });
  });

  describe('buildElectricityPdfReportSpec', () => {
    it('should build portrait spec, avoid duplicating unit in value header, and format values by locale', () => {
      const ctx = createContext('de-DE', {
        'PDF.DATE': 'Datum',
        'ELECTRICITY.VALUE': 'Verbrauch',
        'ELECTRICITY.UNIT': 'kWh',
        'PDF.DIFFERENCE': 'Differenz',
      });

      const spec = buildElectricityPdfReportSpec(
        [
          { date: new Date('2025-01-01T00:00:00Z'), value: 1200 },
          { date: new Date('2025-02-01T00:00:00Z'), value: 1450 },
        ],
        ctx,
      );

      expect(spec.orientation).toBe('portrait');
      expect(spec.theme).toEqual(PDF_REPORT_THEMES.electricity);
      expect(spec.headers).toEqual(['Datum', 'Verbrauch (kWh)', 'Differenz']);
      expect(spec.body[0][1]).toBe('1.200,00');
      expect(spec.body[1][2]).toBe('+250,00');
      expect(spec.totalConsumption).toBe(250);

      // Avoid duplicating unit if value label already contains it
      const preformattedCtx = createContext('en-US', {
        'ELECTRICITY.VALUE': 'Usage (kWh)',
        'ELECTRICITY.UNIT': 'kWh',
      });
      const preformattedSpec = buildElectricityPdfReportSpec([], preformattedCtx);
      expect(preformattedSpec.headers[1]).toBe('Usage (kWh)');
    });
  });
});
