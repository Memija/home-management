import { describe, it, expect } from 'vitest';
import {
  MAX_WATER_METER_NAME_LENGTH,
  collectWaterRecordExtraMeterIds,
  getDefaultExtraWaterExcelColumn,
  getExtraWaterMeterColors,
  getWaterMeterIdsWithData,
  isValidWaterMeterMode,
  resolveEffectiveExtraWaterMeters,
  resolveWaterMeterDisplayName,
  validateWaterMeterName,
} from './water-meters.utils';
import { ConsumptionRecord, WaterMeterConfig } from '../models/records.model';

describe('water-meters.utils', () => {
  describe('getExtraWaterMeterColors', () => {
    it('should return distinct palettes and wrap cleanly around palette length', () => {
      const p0 = getExtraWaterMeterColors(0);
      const p1 = getExtraWaterMeterColors(1);
      const p10 = getExtraWaterMeterColors(10);

      expect(p0.total.border).not.toBe(p1.total.border);
      expect(p10).toEqual(p0);
      expect(getExtraWaterMeterColors(-1)).toEqual(p1);
    });
  });

  describe('isValidWaterMeterMode', () => {
    it('should accept cold, warm, and both and reject invalid values', () => {
      expect(isValidWaterMeterMode('cold')).toBe(true);
      expect(isValidWaterMeterMode('warm')).toBe(true);
      expect(isValidWaterMeterMode('both')).toBe(true);
      expect(isValidWaterMeterMode('hot')).toBe(false);
      expect(isValidWaterMeterMode(null)).toBe(false);
      expect(isValidWaterMeterMode(123)).toBe(false);
    });
  });

  describe('resolveWaterMeterDisplayName', () => {
    it('should use translated presetKey when translation exists', () => {
      const meter: WaterMeterConfig = {
        id: 'meter_1',
        name: 'Fallback Name',
        mode: 'cold',
        presetKey: 'WATER.METERS.PRESET_WASHING_MACHINE',
      };
      const translate = (key: string) =>
        key === 'WATER.METERS.PRESET_WASHING_MACHINE' ? 'Waschmaschine (Keller)' : key;

      expect(resolveWaterMeterDisplayName(meter, translate)).toBe('Waschmaschine (Keller)');
    });

    it('should fall back to meter.name when presetKey is missing or untranslated', () => {
      const customMeter: WaterMeterConfig = { id: 'meter_1', name: 'Gartenhahn', mode: 'cold' };
      const untranslatedMeter: WaterMeterConfig = {
        id: 'meter_2',
        name: 'Basement',
        mode: 'cold',
        presetKey: 'MISSING.KEY',
      };
      const identity = (key: string) => key;

      expect(resolveWaterMeterDisplayName(customMeter, identity)).toBe('Gartenhahn');
      expect(resolveWaterMeterDisplayName(untranslatedMeter, identity)).toBe('Basement');
    });
  });

  describe('getWaterMeterIdsWithData & collectWaterRecordExtraMeterIds', () => {
    const records: ConsumptionRecord[] = [
      {
        date: new Date('2025-01-01'),
        kitchenWarm: 100,
        kitchenCold: 200,
        bathroomWarm: 300,
        bathroomCold: 400,
        extraMeters: {
          meter_1: { cold: 0 },
          meter_2: { cold: 150 },
        },
      },
      {
        date: new Date('2025-01-08'),
        kitchenWarm: 110,
        kitchenCold: 210,
        bathroomWarm: 310,
        bathroomCold: 410,
        extraMeters: {
          meter_3: { warm: 50, cold: 0 },
        },
      },
    ];

    it('should return only extra meter IDs with non-zero readings', () => {
      expect(getWaterMeterIdsWithData(records)).toEqual(['meter_2', 'meter_3']);
    });

    it('should collect all extra meter IDs present across records', () => {
      expect(collectWaterRecordExtraMeterIds(records)).toEqual(['meter_1', 'meter_2', 'meter_3']);
    });
  });

  describe('validateWaterMeterName', () => {
    it('should reject empty or whitespace-only names', () => {
      expect(validateWaterMeterName('')).toBe('WATER.METERS.ERROR_NAME_REQUIRED');
      expect(validateWaterMeterName('   ')).toBe('WATER.METERS.ERROR_NAME_REQUIRED');
    });

    it('should reject names exceeding max length', () => {
      expect(validateWaterMeterName('a'.repeat(MAX_WATER_METER_NAME_LENGTH + 1))).toBe(
        'WATER.METERS.ERROR_NAME_TOO_LONG',
      );
    });

    it('should reject symbol-only names and accept Unicode letters', () => {
      expect(validateWaterMeterName('---!!!')).toBe('WATER.METERS.ERROR_NAME_INVALID_CHARS');
      expect(validateWaterMeterName('Gäste-WC')).toBeNull();
      expect(validateWaterMeterName('Веш машина')).toBeNull();
      expect(validateWaterMeterName('Łazienka 2')).toBeNull();
    });

    it('should reject duplicate names when count map indicates duplicates', () => {
      const counts = new Map<string, number>([['keller', 2]]);
      expect(validateWaterMeterName('Keller', counts)).toBe('WATER.METERS.ERROR_NAME_DUPLICATE');
    });
  });

  describe('getDefaultExtraWaterExcelColumn', () => {
    it('should append temperature label only in both mode', () => {
      expect(getDefaultExtraWaterExcelColumn('Washing Machine', 'cold', 'cold', 'Cold')).toBe(
        'Washing Machine',
      );
      expect(getDefaultExtraWaterExcelColumn('Second Bathroom', 'both', 'warm', 'Warm')).toBe(
        'Second Bathroom (Warm)',
      );
      expect(getDefaultExtraWaterExcelColumn('Second Bathroom', 'both', 'cold', 'Cold')).toBe(
        'Second Bathroom (Cold)',
      );
    });
  });

  describe('resolveEffectiveExtraWaterMeters', () => {
    it('should combine configured meters with historical-only record meters', () => {
      const records: ConsumptionRecord[] = [
        {
          date: new Date('2025-01-01'),
          kitchenWarm: 10,
          kitchenCold: 20,
          bathroomWarm: 30,
          bathroomCold: 40,
          extraMeters: {
            meter_1: { warm: 5, cold: 15 },
            meter_legacy: { warm: 12 },
          },
        },
      ];
      const configured: WaterMeterConfig[] = [
        { id: 'meter_1', name: 'Washer', mode: 'cold', presetKey: 'WATER.METERS.PRESET_BASEMENT' },
      ];

      const effective = resolveEffectiveExtraWaterMeters(records, configured);

      expect(effective).toEqual([
        {
          id: 'meter_1',
          name: 'Washer',
          mode: 'cold',
          presetKey: 'WATER.METERS.PRESET_BASEMENT',
          hasWarm: true,
          hasCold: true,
        },
        {
          id: 'meter_legacy',
          name: 'meter_legacy',
          mode: 'warm',
          hasWarm: true,
          hasCold: false,
        },
      ]);
    });
  });
});
