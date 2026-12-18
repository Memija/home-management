import { describe, it, expect, vi } from 'vitest';
import { ExcelSettingsImportState } from './excel-settings-import.utils';
import { ExcelSettings } from '../../services/excel-settings.service';

describe('ExcelSettingsImportState', () => {
  const validSettings: ExcelSettings = {
    enabled: true,
    waterMapping: {
      date: 'Date',
      kitchenWarm: 'KW',
      kitchenCold: 'KC',
      bathroomWarm: 'BW',
      bathroomCold: 'BC',
    },
    heatingMapping: { date: 'Date', rooms: {} },
    electricityMapping: { date: 'Date', value: 'kWh' },
  };

  it('should reject non-JSON files and populate error modal state', async () => {
    const state = new ExcelSettingsImportState();
    const file = new File(['bad'], 'settings.txt', { type: 'text/plain' });
    state.selectFile({ target: { files: [file], value: 'settings.txt' } } as unknown as Event);

    expect(state.showConfirmModal()).toBe(true);
    await state.confirmImport({
      importFromFile: vi.fn(),
      validateImportedSettings: vi.fn(),
      mapImportError: vi.fn(),
      updateSettings: vi.fn(),
      translate: (key) => key,
    });

    expect(state.showErrorModal()).toBe(true);
    expect(state.showConfirmModal()).toBe(false);
    expect(state.pendingFile()).toBeNull();
    expect(state.errorMessage()).toBe('SETTINGS.IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE');
  });

  it('should import valid JSON settings and trigger success state', async () => {
    vi.useFakeTimers();
    const state = new ExcelSettingsImportState();
    const updateSettings = vi.fn();
    const file = new File(['{}'], 'settings.json', { type: 'application/json' });
    state.pendingFile.set(file);

    await state.confirmImport({
      importFromFile: vi.fn().mockResolvedValue(validSettings),
      validateImportedSettings: vi.fn().mockReturnValue(validSettings),
      mapImportError: vi.fn(),
      updateSettings,
      translate: (key) => key,
    });

    expect(updateSettings).toHaveBeenCalledWith(validSettings);
    expect(state.showSuccess()).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(state.showSuccess()).toBe(false);
    vi.useRealTimers();
  });
});
