import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { WaterMetersModalComponent } from './water-meters-modal.component';
import {
  PREDEFINED_WATER_METER_PRESETS,
  WaterMeterConfig,
  WaterMetersService,
} from '../../services/water-meters.service';
import { LanguageService } from '../../services/language.service';

describe('WaterMetersModalComponent', () => {
  let component: WaterMetersModalComponent;
  let fixture: ComponentFixture<WaterMetersModalComponent>;
  let mockLanguageService: {
    translate: ReturnType<typeof vi.fn>;
    currentLang: WritableSignal<string>;
    translationVersion: WritableSignal<number>;
  };
  let mockMetersService: {
    meters: WritableSignal<WaterMeterConfig[]>;
    generateNextId: ReturnType<typeof vi.fn>;
    getNextPreset: ReturnType<typeof vi.fn>;
    exportMeters: ReturnType<typeof vi.fn>;
    importMeters: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockLanguageService = {
      translate: vi.fn((key: string) => key),
      currentLang: signal('de'),
      translationVersion: signal(0),
    };

    mockMetersService = {
      meters: signal<WaterMeterConfig[]>([]),
      generateNextId: vi.fn((existing: WaterMeterConfig[]) => `meter_${existing.length + 1}`),
      getNextPreset: vi.fn(() => PREDEFINED_WATER_METER_PRESETS[0]),
      exportMeters: vi.fn(),
      importMeters: vi.fn().mockResolvedValue({ success: true }),
    };

    await TestBed.configureTestingModule({
      imports: [WaterMetersModalComponent],
      providers: [
        { provide: LanguageService, useValue: mockLanguageService },
        { provide: WaterMetersService, useValue: mockMetersService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WaterMetersModalComponent);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('show', true);
    fixture.componentRef.setInput('meters', []);
    fixture.componentRef.setInput('maxMeters', 3);
    fixture.componentRef.setInput('metersWithDataArray', []);
    fixture.detectChanges();
  });

  it('should create and allow saving with zero additional meters', () => {
    expect(component).toBeTruthy();
    expect(component['hasErrors']()).toBe(false);

    const saveSpy = vi.fn();
    component.save.subscribe(saveSpy);
    component['onSave']();
    expect(saveSpy).toHaveBeenCalledWith([]);
  });

  it('should add a cold-water Washing Machine preset meter by default', () => {
    component['addMeter']();
    const editing = component['editingMeters']();

    expect(editing).toHaveLength(1);
    expect(editing[0].mode).toBe('cold');
    expect(editing[0].presetKey).toBe(PREDEFINED_WATER_METER_PRESETS[0].key);
    expect(component['hasChanges']()).toBe(true);
  });

  it('should support adding any quick-add preset directly with its default water mode', () => {
    const secondBathPreset = component['quickPresets'].find(
      (p) => p.key === 'WATER.METERS.PRESET_SECOND_BATHROOM',
    );
    expect(secondBathPreset).toBeDefined();

    component['addPresetMeter'](secondBathPreset!);
    const editing = component['editingMeters']();
    expect(editing).toHaveLength(1);
    expect(editing[0].mode).toBe('both');
    expect(editing[0].presetKey).toBe('WATER.METERS.PRESET_SECOND_BATHROOM');
  });

  it('should clear presetKey when user renames a meter and update mode cleanly', () => {
    component['addMeter']();
    const id = component['editingMeters']()[0].id;

    component['updateMeterMode'](id, 'both');
    expect(component['editingMeters']()[0].mode).toBe('both');

    component['updateMeterName'](id, 'Waschmaschine Keller');
    expect(component['editingMeters']()[0].name).toBe('Waschmaschine Keller');
    expect(component['editingMeters']()[0].presetKey).toBeUndefined();
  });

  it('should detect duplicate meter names and block save', () => {
    fixture.componentRef.setInput('meters', [
      { id: 'meter_1', name: 'Keller', mode: 'cold' },
      { id: 'meter_2', name: 'keller', mode: 'cold' },
    ]);
    component['onModalShow']();

    expect(component['hasErrors']()).toBe(true);
    const saveSpy = vi.fn();
    component.save.subscribe(saveSpy);
    component['onSave']();
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('should lock meters that have historical data until unlocked via confirmation', () => {
    fixture.componentRef.setInput('meters', [
      { id: 'meter_1', name: 'Waschmaschine', mode: 'cold' },
    ]);
    fixture.componentRef.setInput('metersWithDataArray', ['meter_1']);
    component['onModalShow']();

    expect(component['meterStates']()[0].isLocked).toBe(true);

    component['requestUnlock']('meter_1');
    expect(component['pendingUnlockMeterId']()).toBe('meter_1');

    component['confirmUnlock']();
    expect(component['meterStates']()[0].isLocked).toBe(false);

    component['lockMeter']('meter_1');
    expect(component['meterStates']()[0].isLocked).toBe(true);
  });

  it('should prompt discard confirmation when closing with unsaved changes', () => {
    const cancelSpy = vi.fn();
    component.cancelModal.subscribe(cancelSpy);

    component['addMeter']();
    component['onCancel']();

    expect(component['showDiscardWarning']()).toBe(true);
    expect(cancelSpy).not.toHaveBeenCalled();

    component['confirmDiscard']();
    expect(component['showDiscardWarning']()).toBe(false);
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });

  it('should display inline error message when configuration import fails', async () => {
    mockMetersService.importMeters.mockResolvedValue({ success: false, error: 'Bad JSON' });
    const mockInput = { files: [new File(['bad'], 'bad.json')], value: 'bad.json' };
    await component['importConfiguration']({ target: mockInput } as unknown as Event);

    expect(component['importError']()).toBe('Bad JSON');
    expect(mockInput.value).toBe('');
  });

  it('should update localized location suggestions when the selected language changes', () => {
    const translations: Record<string, Record<string, string>> = {
      de: {
        'WATER.METERS.PRESET_WASHING_MACHINE': 'Waschmaschine (Keller)',
        'WATER.METERS.PRESET_GARDEN': 'Garten / Außenbereich',
        'WATER.METERS.MODE_COLD': 'Kaltwasser',
        'WATER.METERS.MODE_WARM': 'Warmwasser',
        'WATER.METERS.MODE_BOTH': 'Beide',
      },
      en: {
        'WATER.METERS.PRESET_WASHING_MACHINE': 'Washing Machine (Basement)',
        'WATER.METERS.PRESET_GARDEN': 'Garden / Outdoor',
        'WATER.METERS.MODE_COLD': 'Cold',
        'WATER.METERS.MODE_WARM': 'Warm',
        'WATER.METERS.MODE_BOTH': 'Warm & Cold',
      },
    };
    mockLanguageService.translate.mockImplementation(
      (key: string) => translations[mockLanguageService.currentLang()]?.[key] ?? key,
    );

    mockLanguageService.currentLang.set('de');
    mockLanguageService.translationVersion.update((v) => v + 1);
    expect(component['localizedLocationOptions']()[0]).toEqual({
      id: 'WATER.METERS.PRESET_WASHING_MACHINE',
      label: 'Waschmaschine (Keller)',
      badgeLabel: 'Kaltwasser',
      badgeVariant: 'cold',
    });

    mockLanguageService.currentLang.set('en');
    expect(component['localizedLocationOptions']()[0]).toEqual({
      id: 'WATER.METERS.PRESET_WASHING_MACHINE',
      label: 'Washing Machine (Basement)',
      badgeLabel: 'Cold',
      badgeVariant: 'cold',
    });
  });

  it('should exclude names already used by other meters from autocomplete suggestions', () => {
    mockLanguageService.translate.mockImplementation((key: string) => {
      if (key === 'WATER.METERS.PRESET_BASEMENT') return 'Keller';
      if (key === 'WATER.METERS.PRESET_GARDEN') return 'Garten / Außenbereich';
      return key;
    });
    mockLanguageService.translationVersion.update((v) => v + 1);

    fixture.componentRef.setInput('meters', [
      { id: 'meter_1', name: 'Keller', mode: 'cold' },
      { id: 'meter_2', name: 'Garten / Außenbereich', mode: 'cold' },
    ]);
    component['onModalShow']();

    const states = component['meterStates']();
    const meter1OptionLabels = states[0].locationOptions.map((opt) => opt.label);
    const meter2OptionLabels = states[1].locationOptions.map((opt) => opt.label);

    expect(meter1OptionLabels).toContain('Keller');
    expect(meter1OptionLabels).not.toContain('Garten / Außenbereich');
    expect(meter2OptionLabels).toContain('Garten / Außenbereich');
    expect(meter2OptionLabels).not.toContain('Keller');
  });

  it('should apply selected autocomplete preset name, key, and default mode for new meters', () => {
    component['addMeter']();
    const id = component['editingMeters']()[0].id;

    component['onLocationOptionSelected'](id, {
      id: 'WATER.METERS.PRESET_GUEST_BATHROOM',
      label: 'Gästebad',
      badgeLabel: 'Beide',
      badgeVariant: 'both',
    });

    const updated = component['editingMeters']()[0];
    expect(updated).toEqual({
      id,
      name: 'Gästebad',
      mode: 'both',
      presetKey: 'WATER.METERS.PRESET_GUEST_BATHROOM',
    });
  });

  it('should preserve existing mode when selecting an autocomplete location on a meter with saved data', () => {
    fixture.componentRef.setInput('meters', [{ id: 'meter_1', name: 'Custom', mode: 'cold' }]);
    fixture.componentRef.setInput('metersWithDataArray', ['meter_1']);
    component['onModalShow']();
    component['requestUnlock']('meter_1');
    component['confirmUnlock']();

    component['onLocationOptionSelected']('meter_1', {
      id: 'WATER.METERS.PRESET_SECOND_BATHROOM',
      label: 'Zweites Badezimmer',
      badgeLabel: 'Beide',
      badgeVariant: 'both',
    });

    const updated = component['editingMeters']()[0];
    expect(updated.name).toBe('Zweites Badezimmer');
    expect(updated.presetKey).toBe('WATER.METERS.PRESET_SECOND_BATHROOM');
    expect(updated.mode).toBe('cold');
  });
});
