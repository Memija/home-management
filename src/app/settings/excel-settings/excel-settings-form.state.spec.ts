import { signal } from '@angular/core';
import { describe, it, expect } from 'vitest';
import { ExcelSettingsFormState } from './excel-settings-form.state';
import { ExcelSettings } from '../../services/excel-settings.service';
import { HeatingRoomConfig } from '../../services/heating-rooms.service';
import { WaterMeterConfig } from '../../models/records.model';

describe('ExcelSettingsFormState', () => {
  const createState = () => {
    const rooms = signal<HeatingRoomConfig[]>([{ id: 'room_1', name: 'Living Room' }]);
    const meters = signal<WaterMeterConfig[]>([{ id: 'meter_1', name: 'Washer', mode: 'cold' }]);
    const lang = signal('en');
    const version = signal(0);

    const state = new ExcelSettingsFormState({
      getRooms: () => rooms(),
      getWaterMeters: () => meters(),
      getWaterMeterDisplayName: (m) => m.name,
      getCurrentLang: () => lang(),
      getTranslationVersion: () => version(),
      translate: (key, params) => (params?.['name'] ? `${key}:${params['name']}` : key),
      getValidationError: (val) => (val.trim() ? '' : 'REQUIRED'),
      validateMappings: (w, h) => ({
        isValid: [...w, ...h].every((v) => v.trim().length > 0),
      }),
      isDuplicate: (val, all) =>
        all.filter((c) => c.trim().toLowerCase() === val.trim().toLowerCase()).length > 1,
    });

    return { state, rooms, meters, lang, version };
  };

  const baseSettings: ExcelSettings = {
    enabled: true,
    waterMapping: {
      date: 'Date',
      kitchenWarm: 'KW',
      kitchenCold: 'KC',
      bathroomWarm: 'BW',
      bathroomCold: 'BC',
      extraMeters: { 'extra:meter_1:cold': 'Washer Col' },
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

  it('should sync settings, track unsaved changes, and build trimmed payload', () => {
    const { state } = createState();
    state.enabled.set(true);
    state.syncFromSettings(baseSettings);

    expect(state.hasChanges(baseSettings)).toBe(false);
    expect(state.waterPreviewColumns()).toEqual(['Date', 'KW', 'KC', 'BW', 'BC', 'Washer Col']);
    expect(state.heatingPreviewRooms()).toEqual([{ id: 'room_1', displayValue: 'Living' }]);
    expect(state.isFormValid()).toBe(true);

    state.updateWaterExtraCol('extra:meter_1:cold', '  Basement Washer  ');
    state.updateRoomCol('room_1', '  Living Room  ');
    expect(state.hasChanges(baseSettings)).toBe(true);

    const payload = state.buildSettingsPayload();
    expect(payload.waterMapping.extraMeters).toEqual({ 'extra:meter_1:cold': 'Basement Washer' });
    expect(payload.heatingMapping.rooms).toEqual({ room_1: 'Living Room' });
  });

  it('should compute duplicate flags and validation errors across sections', () => {
    const { state } = createState();
    state.syncFromSettings(baseSettings);

    state.waterKitchenWarmCol.set('Date');
    expect(state.isDuplicateWater('Date')).toBe(true);
    expect(state.waterFieldStates()[0].isDuplicate).toBe(true);

    state.heatingDateCol.set('Living');
    expect(state.isDuplicateHeating('Living')).toBe(true);
    expect(state.heatingDateFieldState().isDuplicate).toBe(true);

    state.electricityValueCol.set('');
    expect(state.electricityFieldStates()[1].validationError).toBe('REQUIRED');
    expect(state.isFormValid()).toBe(false);
  });
});
