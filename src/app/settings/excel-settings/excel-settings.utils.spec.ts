import { describe, it, expect } from 'vitest';
import {
  EXCEL_HELP_STEPS,
  ExcelDraftMappings,
  buildColumnFieldState,
  buildDuplicateFrequencyMap,
  buildInitialHeatingRoomCols,
  buildInitialWaterExtraCols,
  buildSavedExcelSettings,
  buildWaterExtraFieldSpecs,
  hasExcelMappingChanges,
} from './excel-settings.utils';
import { ExcelSettings } from '../../services/excel-settings.service';
import { WaterMeterConfig } from '../../models/records.model';

describe('excel-settings.utils', () => {
  const savedSettings: ExcelSettings = {
    enabled: true,
    waterMapping: {
      date: 'Date',
      kitchenWarm: 'KW',
      kitchenCold: 'KC',
      bathroomWarm: 'BW',
      bathroomCold: 'BC',
      extraMeters: { 'extra:meter_1:cold': 'Washer' },
    },
    heatingMapping: {
      date: 'Date',
      rooms: { room_1: 'Living' },
    },
    electricityMapping: {
      date: 'Date',
      value: 'kWh',
    },
  };

  it('should define 4 excel help steps', () => {
    expect(EXCEL_HELP_STEPS).toHaveLength(4);
  });

  it('should build extra water meter field specs according to meter mode', () => {
    const meters: WaterMeterConfig[] = [
      { id: 'meter_1', name: 'Washer', mode: 'cold' },
      { id: 'meter_2', name: 'Guest Bath', mode: 'both' },
    ];
    const specs = buildWaterExtraFieldSpecs(
      meters,
      (m) => m.name,
      (key, params) => (params?.['name'] ? `Col: ${params['name']}` : key),
    );

    expect(specs).toHaveLength(3);
    expect(specs[0].fieldKey).toBe('extra:meter_1:cold');
    expect(specs[0].placeholder).toBe('Washer');
    expect(specs[1].fieldKey).toBe('extra:meter_2:warm');
    expect(specs[1].placeholder).toBe('Guest Bath (Warm)');
    expect(specs[2].fieldKey).toBe('extra:meter_2:cold');
    expect(specs[2].placeholder).toBe('Guest Bath (Cold)');
  });

  it('should detect duplicate columns case-insensitively and compute field state', () => {
    const counts = buildDuplicateFrequencyMap(['Date', ' date ', 'KW', '']);
    expect(buildColumnFieldState('Date', counts, () => '')).toEqual({
      value: 'Date',
      validationError: '',
      isDuplicate: true,
    });
    expect(buildColumnFieldState('KW', counts, () => '')).toEqual({
      value: 'KW',
      validationError: '',
      isDuplicate: false,
    });
  });

  it('should build initial column maps, detect changes, and build trimmed settings payload', () => {
    const specs = [
      { fieldKey: 'extra:meter_1:cold', fieldId: 'id1', label: 'L1', placeholder: 'Washer' },
    ];
    const rooms = [{ id: 'room_1', name: 'Living' }];

    const extraCols = buildInitialWaterExtraCols(specs, savedSettings.waterMapping.extraMeters);
    const roomCols = buildInitialHeatingRoomCols(rooms, savedSettings.heatingMapping.rooms);

    const draft: ExcelDraftMappings = {
      waterDate: 'Date',
      waterKitchenWarm: 'KW',
      waterKitchenCold: 'KC',
      waterBathroomWarm: 'BW',
      waterBathroomCold: 'BC',
      waterExtraCols: extraCols,
      heatingDate: 'Date',
      heatingRoomCols: roomCols,
      electricityDate: 'Date',
      electricityValue: 'kWh',
    };

    expect(hasExcelMappingChanges(draft, savedSettings, specs)).toBe(false);
    expect(
      hasExcelMappingChanges(
        { ...draft, waterExtraCols: { 'extra:meter_1:cold': 'Washer 2' } },
        savedSettings,
        specs,
      ),
    ).toBe(true);

    const built = buildSavedExcelSettings(
      true,
      { ...draft, waterDate: '  Datum  ', heatingRoomCols: { room_1: '  Wohnzimmer  ' } },
      rooms,
      specs,
    );
    expect(built.waterMapping.date).toBe('Datum');
    expect(built.waterMapping.extraMeters).toEqual({ 'extra:meter_1:cold': 'Washer' });
    expect(built.heatingMapping.rooms).toEqual({ room_1: 'Wohnzimmer' });
  });
});
