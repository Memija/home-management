import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConsumptionRecord } from '../models/records.model';
import {
  buildPdfPeriodLabel,
  buildPdfSummaryCards,
  calculateHeatingPdfDiff,
  calculateHeatingPdfDiffValue,
  calculateWaterPdfDiff,
  calculateWaterPdfDiffValue,
  formatPdfNumber,
  formatSignedDiff,
  loadImageAsBase64,
  sortRecordsByDateAsc,
} from './pdf.utils';

function installMockImage(behavior: {
  width?: number;
  height?: number;
  shouldFailFor?: (url: string, attempt: number) => boolean;
}): { getAttemptCount: () => number; getInstances: () => { crossOrigin: string; src: string }[] } {
  let attempts = 0;
  const instances: { crossOrigin: string; src: string }[] = [];

  class MockImage {
    width = behavior.width ?? 64;
    height = behavior.height ?? 48;
    crossOrigin = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private currentSrc = '';

    get src(): string {
      return this.currentSrc;
    }

    set src(url: string) {
      this.currentSrc = url;
      attempts++;
      const currentAttempt = attempts;
      instances.push({ crossOrigin: this.crossOrigin, src: url });
      queueMicrotask(() => {
        if (behavior.shouldFailFor?.(url, currentAttempt)) {
          this.onerror?.();
        } else {
          this.onload?.();
        }
      });
    }
  }

  vi.stubGlobal('Image', MockImage);
  return {
    getAttemptCount: () => attempts,
    getInstances: () => instances,
  };
}

function installMockCanvas(options?: { nullContextOnFirstCall?: boolean; dataUrl?: string }): {
  drawImage: ReturnType<typeof vi.fn>;
  getLastDimensions: () => { width: number; height: number };
} {
  const origCreateElement = document.createElement.bind(document);
  const drawImage = vi.fn();
  let getContextCalls = 0;
  let lastWidth = 0;
  let lastHeight = 0;

  vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
    if (tagName === 'canvas') {
      const mockCanvas = {
        set width(val: number) {
          lastWidth = val;
        },
        get width(): number {
          return lastWidth;
        },
        set height(val: number) {
          lastHeight = val;
        },
        get height(): number {
          return lastHeight;
        },
        getContext: vi.fn(() => {
          getContextCalls++;
          if (options?.nullContextOnFirstCall && getContextCalls === 1) {
            return null;
          }
          return { drawImage };
        }),
        toDataURL: vi.fn().mockReturnValue(options?.dataUrl ?? 'data:image/png;base64,logo'),
      };
      return mockCanvas as unknown as HTMLCanvasElement;
    }
    return origCreateElement(tagName);
  });

  return {
    drawImage,
    getLastDimensions: () => ({ width: lastWidth, height: lastHeight }),
  };
}

function buildWaterRecord(overrides: Partial<ConsumptionRecord> = {}): ConsumptionRecord {
  return {
    date: new Date('2025-01-01T00:00:00Z'),
    kitchenWarm: 10,
    kitchenCold: 20,
    bathroomWarm: 30,
    bathroomCold: 40,
    ...overrides,
  };
}

describe('pdf.utils', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('loadImageAsBase64', () => {
    it('should load an image with anonymous CORS, draw it onto a sized canvas, and cache per URL', async () => {
      const imageTracker = installMockImage({ width: 128, height: 96 });
      const canvasTracker = installMockCanvas({ dataUrl: 'data:image/png;base64,encoded' });

      const firstPromise = loadImageAsBase64('/assets/logo.png');
      const secondPromise = loadImageAsBase64('/assets/logo.png');

      expect(firstPromise).toBe(secondPromise);
      await expect(firstPromise).resolves.toBe('data:image/png;base64,encoded');
      expect(imageTracker.getAttemptCount()).toBe(1);
      expect(imageTracker.getInstances()[0]).toEqual({
        crossOrigin: 'anonymous',
        src: '/assets/logo.png',
      });
      expect(canvasTracker.getLastDimensions()).toEqual({ width: 128, height: 96 });
      expect(canvasTracker.drawImage).toHaveBeenCalledTimes(1);
    });

    it('should cache distinct URLs independently under the same Image constructor', async () => {
      const imageTracker = installMockImage({});
      installMockCanvas({ dataUrl: 'data:image/png;base64,img' });

      await loadImageAsBase64('/assets/one.png');
      await loadImageAsBase64('/assets/two.png');

      expect(imageTracker.getAttemptCount()).toBe(2);
    });

    it('should evict failed URLs on image load error so subsequent retries can succeed', async () => {
      const imageTracker = installMockImage({
        shouldFailFor: (_url, attempt) => attempt === 1,
      });
      installMockCanvas({ dataUrl: 'data:image/png;base64,recovered' });

      await expect(loadImageAsBase64('/assets/flaky.png')).rejects.toThrow(
        'Failed to load image: /assets/flaky.png',
      );
      await expect(loadImageAsBase64('/assets/flaky.png')).resolves.toBe(
        'data:image/png;base64,recovered',
      );
      expect(imageTracker.getAttemptCount()).toBe(2);
    });

    it('should reject and evict URL from cache when 2D canvas context is unavailable', async () => {
      installMockImage({});
      installMockCanvas({
        nullContextOnFirstCall: true,
        dataUrl: 'data:image/png;base64,retry-ok',
      });

      await expect(loadImageAsBase64('/assets/no-ctx.png')).rejects.toThrow(
        'Could not get canvas context',
      );
      await expect(loadImageAsBase64('/assets/no-ctx.png')).resolves.toBe(
        'data:image/png;base64,retry-ok',
      );
    });
  });

  describe('sortRecordsByDateAsc', () => {
    it('should return a new shallow copy for empty and single-element arrays', () => {
      const empty: { date: Date }[] = [];
      const single = [{ date: new Date('2025-05-01T00:00:00Z') }];

      const sortedEmpty = sortRecordsByDateAsc(empty);
      const sortedSingle = sortRecordsByDateAsc(single);

      expect(sortedEmpty).toEqual([]);
      expect(sortedEmpty).not.toBe(empty);
      expect(sortedSingle).toEqual(single);
      expect(sortedSingle).not.toBe(single);
    });

    it('should fast-path already sorted records (including equal timestamps) without mutating input', () => {
      const input = [
        { id: 'a', date: new Date('2025-01-01T00:00:00Z') },
        { id: 'b', date: new Date('2025-01-01T00:00:00Z') },
        { id: 'c', date: new Date('2025-02-01T00:00:00Z') },
      ];

      const result = sortRecordsByDateAsc(input);

      expect(result.map((r) => r.id)).toEqual(['a', 'b', 'c']);
      expect(result).not.toBe(input);
    });

    it('should sort out-of-order records ascending without mutating the original array and support non-Date date representations', () => {
      const input = [
        { id: 'mar', date: new Date('2025-03-01T00:00:00Z') },
        { id: 'jan', date: '2025-01-15T00:00:00Z' as unknown as Date },
        { id: 'feb', date: { seconds: 1738368000 } as unknown as Date },
      ];
      const snapshot = [...input];

      const result = sortRecordsByDateAsc(input);

      expect(result.map((r) => r.id)).toEqual(['jan', 'feb', 'mar']);
      expect(input).toEqual(snapshot);
    });
  });

  describe('formatPdfNumber', () => {
    it('should format numbers with 2 decimals and optional locale grouping separators', () => {
      expect(formatPdfNumber(12345.6)).toBe('12345.60');
      expect(formatPdfNumber(-0)).toBe('0.00');
      expect(formatPdfNumber(12345.6, 'en-US')).toBe('12,345.60');
      expect(formatPdfNumber(12345.6, 'de-DE')).toBe('12.345,60');
      expect(formatPdfNumber(12345.6, 'invalid_locale_$$$')).toBe('12345.60');
    });
  });

  describe('formatSignedDiff', () => {
    it('should prefix zero, negative zero, and positive numbers with + and keep - for negatives', () => {
      expect(formatSignedDiff(0)).toBe('+0.00');
      expect(formatSignedDiff(-0)).toBe('+0.00');
      expect(formatSignedDiff(12.346)).toBe('+12.35');
      expect(formatSignedDiff(-4.5)).toBe('-4.50');
      expect(formatSignedDiff(2041, 'en-US')).toBe('+2,041.00');
      expect(formatSignedDiff(-2041, 'de-DE')).toBe('-2.041,00');
    });
  });

  describe('calculateWaterPdfDiff', () => {
    it('should sum positive deltas across all four water meters and return +0.00 when unchanged', () => {
      const prev = buildWaterRecord({
        kitchenWarm: 10,
        kitchenCold: 20,
        bathroomWarm: 30,
        bathroomCold: 40,
      });
      const curr = buildWaterRecord({
        kitchenWarm: 12.5,
        kitchenCold: 25,
        bathroomWarm: 31.25,
        bathroomCold: 41.25,
      });

      expect(calculateWaterPdfDiffValue(curr, prev)).toBe(10);
      expect(calculateWaterPdfDiff(curr, prev)).toBe('+10.00');
      expect(calculateWaterPdfDiff(prev, prev)).toBe('+0.00');
    });

    it('should treat decreased individual water meter readings as meter resets using current value', () => {
      const prev = buildWaterRecord({
        kitchenWarm: 100,
        kitchenCold: 50,
        bathroomWarm: 80,
        bathroomCold: 40,
      });
      const curr = buildWaterRecord({
        kitchenWarm: 5, // reset -> +5
        kitchenCold: 55, // normal -> +5
        bathroomWarm: 0, // reset to zero -> +0
        bathroomCold: 42.5, // normal -> +2.5
      });

      expect(calculateWaterPdfDiff(curr, prev)).toBe('+12.50');
    });
  });

  describe('calculateHeatingPdfDiff', () => {
    it('should handle normal increases, room meter resets, newly added rooms, and empty room maps', () => {
      expect(calculateHeatingPdfDiff({ rooms: {} }, { rooms: {} })).toBe('+0.00');

      const prev = { rooms: { living: 100, bedroom: 50, hallway: 30 } };
      const curr = {
        rooms: {
          living: 120, // +20
          bedroom: 8, // meter reset (< 50) -> +8
          hallway: 0, // meter reset to zero -> +0
          office: 15, // new room -> +15
        },
      };

      expect(calculateHeatingPdfDiffValue(curr, prev)).toBe(43);
      expect(calculateHeatingPdfDiff(curr, prev)).toBe('+43.00');
    });

    it('should handle rooms removed since prevRecord for positive, zero, and negative previous values and ignore prototype keys', () => {
      const proto = { inheritedRoom: 500 };
      const currRooms = Object.assign(Object.create(proto) as Record<string, number>, {
        living: 10,
      });
      const prevPositiveRemoved = Object.assign(Object.create(proto) as Record<string, number>, {
        living: 10,
        removedPositive: 75,
        removedZero: 0,
      });

      expect(calculateHeatingPdfDiff({ rooms: currRooms }, { rooms: prevPositiveRemoved })).toBe(
        '+0.00',
      );

      const prevNegativeRemoved = { rooms: { removedNegative: -6 } };
      expect(calculateHeatingPdfDiff({ rooms: {} }, prevNegativeRemoved)).toBe('+6.00');
    });
  });

  describe('buildPdfPeriodLabel & buildPdfSummaryCards', () => {
    const fmt = (d: Date): string => d.toISOString().slice(0, 10);

    it('should build period labels for empty, single, same-day, and multi-day record lists', () => {
      expect(buildPdfPeriodLabel([], fmt)).toBe('—');
      expect(buildPdfPeriodLabel([{ date: new Date('2025-01-01T00:00:00Z') }], fmt)).toBe(
        '2025-01-01',
      );
      expect(
        buildPdfPeriodLabel(
          [{ date: new Date('2025-01-01T00:00:00Z') }, { date: new Date('2025-01-01T12:00:00Z') }],
          fmt,
        ),
      ).toBe('2025-01-01');
      expect(
        buildPdfPeriodLabel(
          [{ date: new Date('2025-01-01T00:00:00Z') }, { date: new Date('2025-01-11T00:00:00Z') }],
          fmt,
        ),
      ).toBe('2025-01-01 – 2025-01-11');
    });

    it('should build four KPI summary cards with formatted totals and daily averages', () => {
      const cards = buildPdfSummaryCards({
        sortedRecords: [
          { date: new Date('2025-01-01T00:00:00Z') },
          { date: new Date('2025-01-11T00:00:00Z') },
        ],
        totalConsumption: 2500,
        locale: 'en-US',
        unitLabel: 'L',
        formatShortDate: fmt,
        translate: (key) => (key === 'PREDICTIONS.DAILY_UNIT' ? ' / day' : key),
      });

      expect(cards).toHaveLength(4);
      expect(cards[0].value).toBe('2025-01-01 – 2025-01-11');
      expect(cards[1].value).toBe('2');
      expect(cards[2]).toMatchObject({ value: '2,500.00 L', highlight: true });
      expect(cards[3].value).toBe('250.00 L / day');
    });
  });
});
