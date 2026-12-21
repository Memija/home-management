import { TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { Subject } from 'rxjs';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  MAX_WATER_METERS,
  PREDEFINED_WATER_METER_PRESETS,
  WaterMeterConfig,
  WaterMetersService,
} from './water-meters.service';
import { STORAGE_SERVICE } from './storage.service';
import { LanguageService } from './language.service';

describe('WaterMetersService', () => {
  let service: WaterMetersService;
  let dataRefreshed$: Subject<void>;
  let mockStorageService: {
    load: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    dataRefreshed$: Subject<void>;
  };
  let mockLanguageService: {
    translate: ReturnType<typeof vi.fn>;
    currentLang: WritableSignal<string>;
  };

  const waitForInit = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  };

  beforeEach(() => {
    dataRefreshed$ = new Subject<void>();
    mockStorageService = {
      load: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockResolvedValue(undefined),
      dataRefreshed$,
    };

    mockLanguageService = {
      translate: vi.fn().mockImplementation((key: string) => key),
      currentLang: signal('de'),
    };

    TestBed.configureTestingModule({
      providers: [
        WaterMetersService,
        { provide: STORAGE_SERVICE, useValue: mockStorageService },
        { provide: LanguageService, useValue: mockLanguageService },
      ],
    });
    service = TestBed.inject(WaterMetersService);
  });

  it('should be created and start empty by default', async () => {
    await waitForInit();
    expect(service).toBeTruthy();
    expect(service.meters()).toEqual([]);
    expect(service.meterCount()).toBe(0);
    expect(service.canAddMeter()).toBe(true);
  });

  it('should load and sanitize meters from storage', async () => {
    const stored = [
      { id: 'meter_1', name: 'Waschmaschine', mode: 'cold' },
      { id: 'meter_1', name: 'Duplicate ID', mode: 'cold' },
      { id: 'bad', name: 'Invalid Mode', mode: 'invalid' },
      { id: '', name: 'Missing ID', mode: 'warm' },
    ];
    mockStorageService.load.mockResolvedValue(stored);

    await service.loadMeters();

    expect(service.meters()).toEqual([{ id: 'meter_1', name: 'Waschmaschine', mode: 'cold' }]);
  });

  it('should add meters using presets starting with Washing Machine (cold)', async () => {
    await waitForInit();

    service.addMeter();
    expect(service.meters()).toHaveLength(1);
    expect(service.meters()[0]).toEqual({
      id: 'meter_1',
      name: PREDEFINED_WATER_METER_PRESETS[0].key,
      mode: 'cold',
      presetKey: PREDEFINED_WATER_METER_PRESETS[0].key,
    });
    expect(mockStorageService.save).toHaveBeenCalledWith(
      'water_meter_configuration',
      service.meters(),
    );
  });

  it('should enforce MAX_WATER_METERS limit', async () => {
    await waitForInit();
    for (let i = 0; i < MAX_WATER_METERS + 3; i++) {
      service.addMeter();
    }
    expect(service.meters()).toHaveLength(MAX_WATER_METERS);
    expect(service.canAddMeter()).toBe(false);
  });

  it('should update name (clearing presetKey) and preserve presetKey on mode-only update', async () => {
    await waitForInit();
    service.addMeter();
    const id = service.meters()[0].id;

    service.updateMeter(id, { mode: 'both' });
    expect(service.meters()[0].mode).toBe('both');
    expect(service.meters()[0].presetKey).toBe(PREDEFINED_WATER_METER_PRESETS[0].key);

    service.updateMeter(id, { name: 'Keller Waschmaschine' });
    expect(service.meters()[0].name).toBe('Keller Waschmaschine');
    expect(service.meters()[0].presetKey).toBeUndefined();
  });

  it('should remove and reset meters', async () => {
    await waitForInit();
    service.addMeter();
    service.addMeter();
    service.removeMeter('meter_1');
    expect(service.meters().map((m) => m.id)).toEqual(['meter_2']);

    service.reset();
    expect(service.meters()).toEqual([]);
  });

  it('should reload meters when dataRefreshed$ emits', async () => {
    await waitForInit();
    const updated: WaterMeterConfig[] = [{ id: 'meter_1', name: 'Garden', mode: 'cold' }];
    mockStorageService.load.mockResolvedValue(updated);

    dataRefreshed$.next();
    await waitForInit();

    expect(service.meters()).toEqual(updated);
  });

  describe('importMeters', () => {
    it('should import valid configuration JSON file', async () => {
      const payload: WaterMeterConfig[] = [
        { id: 'meter_1', name: 'Washing Machine', mode: 'cold' },
        { id: 'meter_2', name: 'Guest Bathroom', mode: 'both' },
      ];
      const file = {
        size: 100,
        text: vi.fn().mockResolvedValue(JSON.stringify(payload)),
      } as unknown as File;

      const result = await service.importMeters(file);
      expect(result).toEqual({ success: true });
      expect(service.meters()).toEqual(payload);
    });

    it('should reject non-array JSON, duplicate IDs, and invalid modes', async () => {
      const nonArrayFile = {
        size: 20,
        text: vi.fn().mockResolvedValue('{}'),
      } as unknown as File;
      expect((await service.importMeters(nonArrayFile)).success).toBe(false);

      const badModeFile = {
        size: 60,
        text: vi.fn().mockResolvedValue(JSON.stringify([{ id: 'm1', name: 'A', mode: 'hot' }])),
      } as unknown as File;
      expect((await service.importMeters(badModeFile)).success).toBe(false);

      const dupIdFile = {
        size: 100,
        text: vi.fn().mockResolvedValue(
          JSON.stringify([
            { id: 'm1', name: 'A', mode: 'cold' },
            { id: 'm1', name: 'B', mode: 'cold' },
          ]),
        ),
      } as unknown as File;
      expect((await service.importMeters(dupIdFile)).success).toBe(false);
    });
  });
});
