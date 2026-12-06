import { TestBed } from '@angular/core/testing';
import { signal, WritableSignal } from '@angular/core';
import { HeatingComponent } from './heating.component';
import { HeatingDataService } from '../services/heating-data.service';
import { HeatingFormService } from '../services/heating-form.service';
import { HeatingRoomsService, HeatingRoomConfig } from '../services/heating-rooms.service';
import { HeatingFactsService } from '../services/heating-facts.service';
import { ConsumptionPreferencesService } from '../services/consumption-preferences.service';
import { ChartCalculationService } from '../services/chart-calculation.service';
import { LocalStorageService } from '../services/local-storage.service';
import { STORAGE_SERVICE } from '../services/storage.service';
import { Subject } from 'rxjs';
import { HeatingRoomUtilsService } from '../services/heating-room-utils.service';
import { LanguageService } from '../services/language.service';
import { ExcelSettingsService } from '../services/excel-settings.service';
import { DynamicHeatingRecord } from '../models/records.model';
import { HouseholdService } from '../services/household.service';
import { NotificationService } from '../services/notification.service';
import { PredictionService } from '../services/prediction.service';
import { DemoService } from '../services/demo.service';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';

describe('HeatingComponent', () => {
  let component: HeatingComponent;

  // Mock services
  let mockDataService: Partial<HeatingDataService>;
  let mockFormService: Partial<HeatingFormService>;
  let mockRoomsService: Partial<HeatingRoomsService>;
  let mockFactsService: Partial<HeatingFactsService>;
  let mockPreferencesService: Partial<ConsumptionPreferencesService>;
  let mockChartCalculationService: Partial<ChartCalculationService>;
  let mockLocalStorageService: Partial<LocalStorageService>;
  let dataRefreshedSubject: Subject<void>;
  let mockStorageService: {
    save: ReturnType<typeof vi.fn>;
    dataRefreshed$: ReturnType<Subject<void>['asObservable']>;
  };
  let mockRoomUtilsService: Partial<HeatingRoomUtilsService>;
  let mockLanguageService: Partial<LanguageService>;
  let mockExcelSettingsService: Partial<ExcelSettingsService>;
  let mockNotificationService: { setConfirmedHeatingSpikes: ReturnType<typeof vi.fn> };
  let mockPredictionService: { predictHeating: ReturnType<typeof vi.fn> };
  let mockDemoService: { isDemoMode: WritableSignal<boolean> };

  const createMockRecord = (
    overrides: Partial<DynamicHeatingRecord> = {},
  ): DynamicHeatingRecord => ({
    date: new Date('2025-01-15T00:00:00.000Z'),
    rooms: { 'room-1': 100, 'room-2': 50 },
    ...overrides,
  });

  const createMockRoom = (id: string, name: string): HeatingRoomConfig => ({
    id,
    name,
    type: 'LIVING_ROOM',
  });

  beforeEach(() => {
    TestBed.resetTestingModule();

    mockDataService = {
      records: signal<DynamicHeatingRecord[]>([]),
      isExporting: signal(false),
      isImporting: signal(false),
      showImportConfirmModal: signal(false),
      showSuccessModal: signal(false),
      successTitle: signal(''),
      successMessage: signal(''),
      showErrorModal: signal(false),
      errorTitle: signal(''),
      errorMessage: signal(''),
      errorDetails: signal(''),
      errorInstructions: signal<string[]>([]),
      errorType: signal<'error' | 'warning'>('error'),
      showDeleteModal: signal(false),
      recordToDelete: signal<DynamicHeatingRecord | null>(null),
      showDeleteAllModal: signal(false),
      recordsToDelete: signal<DynamicHeatingRecord[]>([]),
      loadData: vi.fn(),
      importData: vi.fn(),
      confirmImport: vi.fn(),
      cancelImport: vi.fn(),
      importFromExcel: vi.fn(),
      exportData: vi.fn(),
      exportToExcel: vi.fn(),
      exportToPdf: vi.fn(),
      closeSuccessModal: vi.fn(),
      closeErrorModal: vi.fn(),
      saveRecord: vi.fn(),
      deleteRecord: vi.fn(),
      deleteRecords: vi.fn(),
      confirmDelete: vi.fn(() => {
        const rec = mockDataService.recordToDelete?.();
        if (rec) {
          void mockDataService.deleteRecord?.(rec);
        }
        mockDataService.showDeleteModal?.set(false);
        mockDataService.recordToDelete?.set(null);
      }),
      confirmDeleteAll: vi.fn(() => {
        void mockDataService.deleteRecords?.(mockDataService.recordsToDelete?.() ?? []);
        mockDataService.showDeleteAllModal?.set(false);
        mockDataService.recordsToDelete?.set([]);
      }),
    } as never;

    mockFormService = {
      selectedDate: signal(''),
      editingRecord: signal<DynamicHeatingRecord | null>(null),
      isDateDuplicate: vi.fn().mockReturnValue(false),
      createRecordFromState: vi.fn().mockReturnValue(null),
      getRoomValue: vi.fn().mockReturnValue(0),
      startEdit: vi.fn(),
      cancelEdit: vi.fn(),
      updateField: vi.fn(),
    } as never;

    mockRoomsService = {
      rooms: signal<HeatingRoomConfig[]>([createMockRoom('room-1', 'Living Room')]),
      setRooms: vi.fn(),
    } as never;

    // Fix: Add mode ('historical' | 'country') as 3rd parameter, country as 4th
    mockFactsService = {
      getAvailableCountries: vi.fn().mockReturnValue([
        { code: 'DE', nameKey: 'COUNTRY.DE' },
        { code: 'US', nameKey: 'COUNTRY.US' },
      ]),
      getFactByIndex: vi.fn().mockReturnValue({ title: 'Fact', message: 'Message' }),
    } as never;

    mockPreferencesService = {
      heatingChartView: signal('total'),
      heatingDisplayMode: signal('incremental'),
      setChartView: vi.fn(),
      setDisplayMode: vi.fn(),
    } as never;

    mockChartCalculationService = {
      detectNewRoomSpikes: vi.fn().mockReturnValue([]),
      adjustForNewRooms: vi.fn().mockImplementation((recs: DynamicHeatingRecord[]) => recs),
    } as never;

    mockLocalStorageService = {
      getPreference: vi.fn().mockReturnValue(null),
      setPreference: vi.fn(),
    } as never;

    dataRefreshedSubject = new Subject<void>();
    mockStorageService = {
      save: vi.fn().mockResolvedValue(undefined),
      dataRefreshed$: dataRefreshedSubject.asObservable(),
    };

    mockRoomUtilsService = {
      getRoomIcon: vi.fn().mockReturnValue('sofa'),
      getRoomColor: vi.fn().mockReturnValue('#000000'),
    } as never;

    mockLanguageService = {
      currentLang: signal('en'),
      translate: vi.fn().mockImplementation((key: string) => key),
    } as never;

    mockExcelSettingsService = {
      settings: signal({ enabled: false }),
    } as never;

    const mockHouseholdService = {
      address: signal({ country: 'DE' }),
    } as never;

    mockNotificationService = {
      setConfirmedHeatingSpikes: vi.fn(),
    };

    mockPredictionService = {
      predictHeating: vi.fn().mockReturnValue(null),
    };

    mockDemoService = {
      isDemoMode: signal(false),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: HeatingDataService, useValue: mockDataService },
        { provide: HeatingFormService, useValue: mockFormService },
        { provide: HeatingRoomsService, useValue: mockRoomsService },
        { provide: HeatingFactsService, useValue: mockFactsService },
        { provide: ConsumptionPreferencesService, useValue: mockPreferencesService },
        { provide: ChartCalculationService, useValue: mockChartCalculationService },
        { provide: LocalStorageService, useValue: mockLocalStorageService },
        { provide: STORAGE_SERVICE, useValue: mockStorageService },
        { provide: HeatingRoomUtilsService, useValue: mockRoomUtilsService },
        { provide: LanguageService, useValue: mockLanguageService },
        { provide: ExcelSettingsService, useValue: mockExcelSettingsService },
        { provide: HouseholdService, useValue: mockHouseholdService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: PredictionService, useValue: mockPredictionService },
        { provide: DemoService, useValue: mockDemoService },
      ],
    });

    component = TestBed.runInInjectionContext(() => new HeatingComponent());
    component.ngOnInit();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ============ Component Creation ============

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should call loadData on initialization', () => {
    expect(mockDataService.loadData).toHaveBeenCalled();
  });

  // ============ Computed Values ============

  describe('Computed Values', () => {
    it('should compute consumptionGroups', () => {
      (mockFormService.getRoomValue as import('vitest').Mock).mockReturnValue(50);
      const groups = component['consumptionGroups']();
      expect(groups).toHaveLength(1);
      expect(groups[0].title).toBe('HEATING.READINGS_BY_ROOM');
      expect(groups[0].fields).toHaveLength(1);
      expect(groups[0].fields[0].key).toBe('room-1');
      expect(groups[0].fields[0].label).toBe('Living Room');
      expect(groups[0].fields[0].value).toBe(50);
      expect(groups[0].fields[0].icon).toBe('sofa');
    });

    it('should compute selectedCountryName', () => {
      component['selectedCountryCode'].set('DE');
      expect(component['selectedCountryName']()).toBe('COUNTRY.DE');
    });

    it('should fall back to raw selectedCountryCode if country name not found', () => {
      component['selectedCountryCode'].set('FR');
      expect(component['selectedCountryName']()).toBe('FR');
    });

    it('should calculate total for a dynamic heating record', () => {
      const record = createMockRecord({ rooms: { r1: 10, r2: 20 } });
      expect(component['calculateTotal'](record)).toBe(30);
    });

    it('should compute dateExists from form service', () => {
      (mockFormService.isDateDuplicate as import('vitest').Mock).mockReturnValue(true);
      expect(component['dateExists']()).toBe(true);
    });
  });

  // ============ Country and Facts ============

  describe('Country and Facts', () => {
    it('should compute heatingFact based on current records and mode', () => {
      (mockDataService.records as WritableSignal<DynamicHeatingRecord[]>).set([createMockRecord()]);
      const fact = component['heatingFact']();
      expect(fact).toEqual({ title: 'Fact', message: 'Message' });
      expect(mockFactsService.getFactByIndex).toHaveBeenCalled();
    });

    it('should update country code and refresh fact onCountryChange', () => {
      const seedBefore = component['factRandomSeed']();
      component['onCountryChange']('US');
      expect(component['selectedCountryCode']()).toBe('US');
      expect(component['factRandomSeed']()).not.toBe(seedBefore);
    });

    it('should compute heatingFact as null if no records', () => {
      (mockDataService.records as WritableSignal<DynamicHeatingRecord[]>).set([]);
      expect(component['heatingFact']()).toBeNull();
    });
  });

  // ============ Spike Detection ============

  describe('Spike Detection', () => {
    it('should load confirmed/dismissed spikes from local storage', () => {
      (mockLocalStorageService.getPreference as import('vitest').Mock).mockImplementation(
        (key: string) => {
          if (key === 'heating_confirmed_spikes')
            return JSON.stringify([{ date: '2025-01-01', roomId: 'r1' }]);
          if (key === 'heating_dismissed_spikes')
            return JSON.stringify([{ date: '2025-02-01', roomId: 'r2' }]);
          return null;
        },
      );
      const newComponent = TestBed.runInInjectionContext(() => new HeatingComponent());
      expect(newComponent['confirmedSpikes']()).toEqual([{ date: '2025-01-01', roomId: 'r1' }]);
      expect(newComponent['dismissedSpikes']()).toEqual([{ date: '2025-02-01', roomId: 'r2' }]);
    });

    it('should detect unconfirmed spikes from calculation service', () => {
      (mockChartCalculationService.detectNewRoomSpikes as import('vitest').Mock).mockReturnValue([
        { date: '2025-01-01', roomId: 'room-1' },
      ]);
      expect(component['unconfirmedSpike']()).toEqual({
        date: '2025-01-01',
        roomId: 'room-1',
      });
    });

    it('should exclude confirmed and dismissed spikes from unconfirmedSpike', () => {
      (mockChartCalculationService.detectNewRoomSpikes as import('vitest').Mock).mockReturnValue([
        { date: '2025-01-01', roomId: 'r1' },
      ]);
      component['confirmedSpikes'].set([{ date: '2025-01-01', roomId: 'r1' }]);
      expect(component['unconfirmedSpike']()).toBeUndefined();
    });

    it('should compute unconfirmedSpikeRoomName using translated type', () => {
      (mockChartCalculationService.detectNewRoomSpikes as import('vitest').Mock).mockReturnValue([
        { date: '2025-01-01', roomId: 'room-1' },
      ]);
      expect(component['unconfirmedSpikeRoomName']()).toBe('LIVING_ROOM');
    });

    it('should fallback to roomId if unconfirmedSpikeRoomName not found', () => {
      (mockChartCalculationService.detectNewRoomSpikes as import('vitest').Mock).mockReturnValue([
        { date: '2025-01-01', roomId: 'non-existent' },
      ]);
      expect(component['unconfirmedSpikeRoomName']()).toBe('non-existent');
    });

    it('should fallback to room.name if room has no type', () => {
      (mockRoomsService.rooms as WritableSignal<HeatingRoomConfig[]>).set([
        { id: 'room-1', name: 'Custom Room' },
      ]);
      (mockChartCalculationService.detectNewRoomSpikes as import('vitest').Mock).mockReturnValue([
        { date: '2025-01-01', roomId: 'room-1' },
      ]);
      expect(component['unconfirmedSpikeRoomName']()).toBe('Custom Room');
    });

    it('should dismiss spike and persist via StorageService', () => {
      component['dismissSpike']({ date: '2025-01-01', roomId: 'r1' });
      expect(component['dismissedSpikes']()).toContainEqual({
        date: '2025-01-01',
        roomId: 'r1',
      });
      expect(mockStorageService.save).toHaveBeenCalledWith('heating_dismissed_spikes', [
        { date: '2025-01-01', roomId: 'r1' },
      ]);
    });

    it('should confirm spike, persist via StorageService, sync NotificationService, and pass spikes to heatingPrediction', () => {
      const records = [createMockRecord()];
      (mockDataService.records as WritableSignal<DynamicHeatingRecord[]>).set(records);

      component['confirmSpike']({ date: '2025-01-01', roomId: 'r1' });
      expect(component['confirmedSpikes']()).toContainEqual({
        date: '2025-01-01',
        roomId: 'r1',
      });
      expect(mockStorageService.save).toHaveBeenCalledWith('heating_confirmed_spikes', [
        { date: '2025-01-01', roomId: 'r1' },
      ]);
      expect(mockNotificationService.setConfirmedHeatingSpikes).toHaveBeenCalledWith([
        { date: '2025-01-01', roomId: 'r1' },
      ]);

      component['heatingPrediction']();
      expect(mockPredictionService.predictHeating).toHaveBeenCalledWith(records, [
        { date: '2025-01-01', roomId: 'r1' },
      ]);
    });

    it('should reload confirmed and dismissed spikes from storage on dataRefreshed$', () => {
      const syncedConfirmed = [{ date: '2025-02-01', roomId: 'room-1' }];
      const syncedDismissed = [{ date: '2025-03-01', roomId: 'room-2' }];
      (mockLocalStorageService.getPreference as import('vitest').Mock).mockImplementation(
        (key: string) => {
          if (key === 'heating_confirmed_spikes') return JSON.stringify(syncedConfirmed);
          if (key === 'heating_dismissed_spikes') return JSON.stringify(syncedDismissed);
          return null;
        },
      );

      dataRefreshedSubject.next();

      expect(component['confirmedSpikes']()).toEqual(syncedConfirmed);
      expect(component['dismissedSpikes']()).toEqual(syncedDismissed);
      expect(mockNotificationService.setConfirmedHeatingSpikes).toHaveBeenCalledWith(
        syncedConfirmed,
      );
    });
  });

  // ============ Form Actions & Data ============

  describe('Form Actions & Data', () => {
    it('should save record if valid', () => {
      const mockRecord = createMockRecord();
      (mockFormService.createRecordFromState as import('vitest').Mock).mockReturnValue(mockRecord);
      (component as unknown as { onConsumptionSave: () => void }).onConsumptionSave();

      expect(mockDataService.saveRecord).toHaveBeenCalledWith(mockRecord, null);
      expect(mockFormService.cancelEdit).toHaveBeenCalled();
      expect(mockDataService.successTitle!()).toBe('HEATING.SUCCESS_TITLE');
      expect(mockDataService.showSuccessModal!()).toBe(true);
    });

    it('should delegate to onFieldChange', () => {
      (
        component as unknown as {
          onFieldChange: (event: { key: string; value: number | null }) => void;
        }
      ).onFieldChange({ key: 'room-1', value: 10 });
      expect(mockFormService.updateField).toHaveBeenCalledWith('room-1', 10);
    });

    it('should call startEdit and scroll when onEditRecord is triggered', () => {
      const mockScrollIntoView = vi.fn();
      const documentSpy = vi
        .spyOn(document, 'querySelector')
        .mockReturnValue({ scrollIntoView: mockScrollIntoView } as unknown as Element);

      const record = createMockRecord();
      (component as unknown as { onEditRecord: (r: DynamicHeatingRecord) => void }).onEditRecord(
        record,
      );

      expect(mockFormService.startEdit).toHaveBeenCalledWith(record);
      expect(documentSpy).toHaveBeenCalledWith('app-consumption-input');
      expect(mockScrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth' });
    });

    it('should not throw if scrollIntoView is unavailable during onEditRecord', () => {
      vi.spyOn(document, 'querySelector').mockReturnValue(null);
      const record = createMockRecord();
      expect(() =>
        (component as unknown as { onEditRecord: (r: DynamicHeatingRecord) => void }).onEditRecord(
          record,
        ),
      ).not.toThrow();
    });

    it('should set record to delete and show confirm modal', () => {
      const record = createMockRecord();
      (
        component as unknown as { onDeleteRecord: (r: DynamicHeatingRecord) => void }
      ).onDeleteRecord(record);
      expect(
        (
          component as unknown as { recordToDelete: () => DynamicHeatingRecord | null }
        ).recordToDelete(),
      ).toEqual(record);
      expect((component as unknown as { showDeleteModal: () => boolean }).showDeleteModal()).toBe(
        true,
      );
    });

    it('should confirm delete and reset modal', () => {
      const record = createMockRecord();
      (
        component as unknown as {
          recordToDelete: import('@angular/core').WritableSignal<DynamicHeatingRecord | null>;
        }
      ).recordToDelete.set(record);
      (
        component as unknown as { showDeleteModal: import('@angular/core').WritableSignal<boolean> }
      ).showDeleteModal.set(true);
      (component as unknown as { confirmDelete: () => void }).confirmDelete();

      expect(mockDataService.deleteRecord).toHaveBeenCalledWith(record);
      expect((component as unknown as { showDeleteModal: () => boolean }).showDeleteModal()).toBe(
        false,
      );
      expect(
        (
          component as unknown as { recordToDelete: () => DynamicHeatingRecord | null }
        ).recordToDelete(),
      ).toBeNull();
    });

    it('should cancel delete and reset modal', () => {
      (
        component as unknown as {
          recordToDelete: import('@angular/core').WritableSignal<DynamicHeatingRecord | null>;
        }
      ).recordToDelete.set(createMockRecord());
      (
        component as unknown as { showDeleteModal: import('@angular/core').WritableSignal<boolean> }
      ).showDeleteModal.set(true);
      (component as unknown as { cancelDelete: () => void }).cancelDelete();

      expect(mockDataService.deleteRecord).not.toHaveBeenCalled();
      expect(component['showDeleteModal']()).toBe(false);
      expect(component['recordToDelete']()).toBeNull();
    });
  });

  // ============ Bulk Delete ============

  describe('Bulk Delete', () => {
    it('should initiate mass deletion', () => {
      const records = [createMockRecord()];
      component['onDeleteAllRecords'](records);
      expect(component['recordsToDeleteAll']()).toEqual(records);
      expect(component['showDeleteAllModal']()).toBe(true);
    });

    it('should confirm delete all records', () => {
      const records = [createMockRecord()];
      component['recordsToDeleteAll'].set(records);
      component['confirmDeleteAll']();
      expect(mockDataService.deleteRecords).toHaveBeenCalledWith(records);
      expect(component['showDeleteAllModal']()).toBe(false);
      expect(component['recordsToDeleteAll']()).toEqual([]);
    });

    it('should cancel delete all records', () => {
      const records = [createMockRecord()];
      component['recordsToDeleteAll'].set(records);
      component['cancelDeleteAll']();
      expect(mockDataService.deleteRecords).not.toHaveBeenCalled();
      expect(component['showDeleteAllModal']()).toBe(false);
      expect(component['recordsToDeleteAll']()).toEqual([]);
    });

    it('should compute delete all message key correctly', () => {
      component['recordsToDeleteAll'].set([createMockRecord()]);
      expect(component['deleteAllMessageKey']()).toBe('HOME.DELETE_ALL_CONFIRM_MESSAGE_SINGULAR');

      component['recordsToDeleteAll'].set([createMockRecord(), createMockRecord()]);
      expect(component['deleteAllMessageKey']()).toBe('HOME.DELETE_ALL_CONFIRM_MESSAGE_PLURAL');
    });

    it('should compute delete all message params', () => {
      component['recordsToDeleteAll'].set([createMockRecord(), createMockRecord()]);
      expect(component['deleteAllMessageParams']()).toEqual({ count: '2' });
    });
  });

  // ============ Rooms Configuration ============

  describe('Rooms Configuration', () => {
    it('should open and save rooms', () => {
      component['openRoomsModal']();
      expect(component['showRoomsModal']()).toBe(true);

      const newRooms = [createMockRoom('new', 'New Room')];
      component['onRoomsSave'](newRooms);
      expect(mockRoomsService.setRooms).toHaveBeenCalledWith(newRooms);
      expect(component['showRoomsModal']()).toBe(false);
    });

    it('should cancel rooms edit', () => {
      component['openRoomsModal']();
      component['onRoomsCancel']();
      expect(component['showRoomsModal']()).toBe(false);
      expect(mockRoomsService.setRooms).not.toHaveBeenCalled();
    });

    it('should compute roomsWithData correctly', () => {
      (mockDataService.records as WritableSignal<DynamicHeatingRecord[]>).set([
        createMockRecord({ rooms: { 'room-1': 100 } }),
        createMockRecord({ rooms: { 'room-2': 50 } }),
      ]);
      const roomsWithData = component['roomsWithData']();
      expect(roomsWithData).toContain('room-1');
      expect(roomsWithData).toContain('room-2');
      expect(roomsWithData).toHaveLength(2);
    });

    it('should open demo wizard when empty and not in demo mode', () => {
      mockDemoService.isDemoMode.set(false);
      (mockDataService.records as WritableSignal<DynamicHeatingRecord[]>).set([]);

      component['openRelevantDemoGuide']();

      expect(component['showDemoWizard']()).toBe(true);
      expect(component['showDemoTour']()).toBe(false);
    });

    it('should open interactive page tour when records exist outside demo mode', () => {
      mockDemoService.isDemoMode.set(false);
      (mockDataService.records as WritableSignal<DynamicHeatingRecord[]>).set([createMockRecord()]);

      component['openRelevantDemoGuide']();

      expect(component['showDemoTour']()).toBe(true);
      expect(component['showDemoWizard']()).toBe(false);
    });

    it('should open interactive page tour when in demo mode even without records', () => {
      mockDemoService.isDemoMode.set(true);
      (mockDataService.records as WritableSignal<DynamicHeatingRecord[]>).set([]);

      component['openRelevantDemoGuide']();

      expect(component['showDemoTour']()).toBe(true);
      expect(component['showDemoWizard']()).toBe(false);
    });
  });

  // ============ Chart Setup & Delegations ============

  describe('Chart Setup & Delegations', () => {
    it('should delegate onChartViewChange', () => {
      component['onChartViewChange']('by-room');
      expect(mockPreferencesService.setChartView).toHaveBeenCalledWith('by-room', 'heating');
    });

    it('should delegate onDisplayModeChange', () => {
      component['onDisplayModeChange']('total');
      expect(mockPreferencesService.setDisplayMode).toHaveBeenCalledWith('total', 'heating');
    });

    it('should delegate to other DataService methods', () => {
      const event = {} as Event;

      component['importData'](event);
      expect(mockDataService.importData).toHaveBeenCalledWith(event);

      component['confirmImport']();
      expect(mockDataService.confirmImport).toHaveBeenCalled();

      component['cancelImport']();
      expect(mockDataService.cancelImport).toHaveBeenCalled();

      component['importFromExcel'](event);
      expect(mockDataService.importFromExcel).toHaveBeenCalledWith(event);

      component['exportData']();
      expect(mockDataService.exportData).toHaveBeenCalled();

      component['exportToExcel']();
      expect(mockDataService.exportToExcel).toHaveBeenCalled();

      component['exportToPdf']();
      expect(mockDataService.exportToPdf).toHaveBeenCalled();

      component['closeSuccessModal']();
      expect(mockDataService.closeSuccessModal).toHaveBeenCalled();

      component['closeErrorModal']();
      expect(mockDataService.closeErrorModal).toHaveBeenCalled();
    });
  });
});
