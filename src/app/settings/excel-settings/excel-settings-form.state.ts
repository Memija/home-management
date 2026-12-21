import { computed, signal, WritableSignal } from '@angular/core';
import { ExcelSettings } from '../../services/excel-settings.service';
import { HeatingRoomConfig } from '../../services/heating-rooms.service';
import { WaterMeterConfig } from '../../models/records.model';
import {
  ExcelColumnFieldConfig,
  ExcelDraftMappings,
  buildColumnFieldState,
  buildDuplicateFrequencyMap,
  buildInitialHeatingRoomCols,
  buildInitialWaterExtraCols,
  buildSavedExcelSettings,
  buildWaterExtraFieldSpecs,
  hasExcelMappingChanges,
} from './excel-settings.utils';

export interface ExcelSettingsFormDeps {
  readonly getRooms: () => readonly HeatingRoomConfig[];
  readonly getWaterMeters: () => readonly WaterMeterConfig[];
  readonly getWaterMeterDisplayName: (meter: WaterMeterConfig) => string;
  readonly getCurrentLang: () => string;
  readonly getTranslationVersion: () => number | undefined;
  readonly translate: (key: string, params?: Record<string, string | number>) => string;
  readonly getValidationError: (value: string) => string;
  readonly validateMappings: (
    waterCols: string[],
    heatingCols: string[],
  ) => { isValid: boolean; errorKey?: string };
  readonly isDuplicate: (value: string, allCols: string[]) => boolean;
}

/**
 * Encapsulates reactive draft column signals, duplicate/validation states, and payload builders
 * for the Excel Settings editor.
 */
export class ExcelSettingsFormState {
  readonly enabled = signal(false);
  readonly waterDateCol = signal('');
  readonly waterKitchenWarmCol = signal('');
  readonly waterKitchenColdCol = signal('');
  readonly waterBathroomWarmCol = signal('');
  readonly waterBathroomColdCol = signal('');
  readonly heatingDateCol = signal('');
  readonly electricityDateCol = signal('');
  readonly electricityValueCol = signal('');
  readonly waterExtraCols = signal<Record<string, string>>({});
  readonly heatingRoomCols = signal<Record<string, string>>({});

  readonly waterFieldConfigs: ExcelColumnFieldConfig[];
  readonly electricityFieldConfigs: ExcelColumnFieldConfig[];

  readonly waterExtraFieldSpecs;
  readonly waterColumns;
  readonly waterPreviewColumns;
  readonly heatingColumns;
  readonly electricityColumns;
  readonly heatingPreviewRooms;
  readonly waterFieldStates;
  readonly waterExtraFieldStates;
  readonly heatingDateFieldState;
  readonly heatingRoomFieldStates;
  readonly electricityFieldStates;
  readonly isFormValid;

  constructor(private readonly deps: ExcelSettingsFormDeps) {
    const fieldCfg = (
      id: string,
      key: string,
      colSignal: WritableSignal<string>,
    ): ExcelColumnFieldConfig => ({
      id,
      labelKey: `SETTINGS.EXCEL_COLUMN_${key}_NAME`,
      placeholderKey: `EXCEL.DEFAULT_${key}`,
      colSignal,
    });

    this.waterFieldConfigs = [
      fieldCfg('water-date', 'DATE', this.waterDateCol),
      fieldCfg('water-kitchen-warm', 'KITCHEN_WARM', this.waterKitchenWarmCol),
      fieldCfg('water-kitchen-cold', 'KITCHEN_COLD', this.waterKitchenColdCol),
      fieldCfg('water-bathroom-warm', 'BATHROOM_WARM', this.waterBathroomWarmCol),
      fieldCfg('water-bathroom-cold', 'BATHROOM_COLD', this.waterBathroomColdCol),
    ];

    this.electricityFieldConfigs = [
      fieldCfg('electricity-date', 'DATE', this.electricityDateCol),
      fieldCfg('electricity-value', 'ELECTRICITY_VALUE', this.electricityValueCol),
    ];

    this.waterExtraFieldSpecs = computed(() => {
      this.deps.getTranslationVersion();
      this.deps.getCurrentLang();
      return buildWaterExtraFieldSpecs(
        this.deps.getWaterMeters(),
        this.deps.getWaterMeterDisplayName,
        this.deps.translate,
      );
    });

    this.waterColumns = computed(() => {
      const extraCols = this.waterExtraCols();
      return [
        this.waterDateCol(),
        this.waterKitchenWarmCol(),
        this.waterKitchenColdCol(),
        this.waterBathroomWarmCol(),
        this.waterBathroomColdCol(),
        ...this.waterExtraFieldSpecs().map((s) => extraCols[s.fieldKey] ?? ''),
      ];
    });

    this.waterPreviewColumns = computed(() => {
      const extraCols = this.waterExtraCols();
      return [
        this.waterDateCol(),
        this.waterKitchenWarmCol(),
        this.waterKitchenColdCol(),
        this.waterBathroomWarmCol(),
        this.waterBathroomColdCol(),
        ...this.waterExtraFieldSpecs().map((s) => extraCols[s.fieldKey] || s.placeholder),
      ];
    });

    this.heatingColumns = computed(() => {
      const roomCols = this.heatingRoomCols();
      return [this.heatingDateCol(), ...this.deps.getRooms().map((r) => roomCols[r.id] || '')];
    });

    this.electricityColumns = computed(() => [
      this.electricityDateCol(),
      this.electricityValueCol(),
    ]);

    const waterDuplicateMap = computed(() => buildDuplicateFrequencyMap(this.waterColumns()));
    const heatingDuplicateMap = computed(() => buildDuplicateFrequencyMap(this.heatingColumns()));

    this.heatingPreviewRooms = computed(() => {
      const roomCols = this.heatingRoomCols();
      return this.deps
        .getRooms()
        .map((r) => ({ id: r.id, displayValue: roomCols[r.id] || r.name }));
    });

    this.waterFieldStates = computed(() => {
      const counts = waterDuplicateMap();
      return this.waterFieldConfigs.map((f) => ({
        ...f,
        ...buildColumnFieldState(f.colSignal(), counts, this.deps.getValidationError),
      }));
    });

    this.waterExtraFieldStates = computed(() => {
      const counts = waterDuplicateMap();
      const extraCols = this.waterExtraCols();
      return this.waterExtraFieldSpecs().map((spec) => ({
        ...spec,
        ...buildColumnFieldState(
          extraCols[spec.fieldKey] ?? '',
          counts,
          this.deps.getValidationError,
        ),
      }));
    });

    this.heatingDateFieldState = computed(() =>
      buildColumnFieldState(
        this.heatingDateCol(),
        heatingDuplicateMap(),
        this.deps.getValidationError,
      ),
    );

    this.heatingRoomFieldStates = computed(() => {
      this.deps.getTranslationVersion();
      this.deps.getCurrentLang();
      const counts = heatingDuplicateMap();
      return this.deps.getRooms().map((r) => ({
        ...r,
        fieldId: `heating-room-${r.id}`,
        label: this.deps.translate('SETTINGS.EXCEL_COLUMN_FOR_ROOM', { name: r.name }),
        ...buildColumnFieldState(this.getRoomCol(r.id), counts, this.deps.getValidationError),
      }));
    });

    this.electricityFieldStates = computed(() => {
      const counts = buildDuplicateFrequencyMap(this.electricityColumns());
      return this.electricityFieldConfigs.map((f) => ({
        ...f,
        ...buildColumnFieldState(f.colSignal(), counts, this.deps.getValidationError),
      }));
    });

    this.isFormValid = computed(
      () =>
        this.deps.validateMappings(this.waterColumns(), this.heatingColumns()).isValid &&
        this.deps.validateMappings(this.electricityColumns(), []).isValid,
    );
  }

  getDraftMappings(): ExcelDraftMappings {
    return {
      waterDate: this.waterDateCol(),
      waterKitchenWarm: this.waterKitchenWarmCol(),
      waterKitchenCold: this.waterKitchenColdCol(),
      waterBathroomWarm: this.waterBathroomWarmCol(),
      waterBathroomCold: this.waterBathroomColdCol(),
      waterExtraCols: this.waterExtraCols(),
      heatingDate: this.heatingDateCol(),
      heatingRoomCols: this.heatingRoomCols(),
      electricityDate: this.electricityDateCol(),
      electricityValue: this.electricityValueCol(),
    };
  }

  syncFromSettings(settings: ExcelSettings): void {
    this.waterDateCol.set(settings.waterMapping.date);
    this.waterKitchenWarmCol.set(settings.waterMapping.kitchenWarm);
    this.waterKitchenColdCol.set(settings.waterMapping.kitchenCold);
    this.waterBathroomWarmCol.set(settings.waterMapping.bathroomWarm);
    this.waterBathroomColdCol.set(settings.waterMapping.bathroomCold);
    this.heatingDateCol.set(settings.heatingMapping.date);
    this.electricityDateCol.set(settings.electricityMapping.date);
    this.electricityValueCol.set(settings.electricityMapping.value);
    this.waterExtraCols.set(
      buildInitialWaterExtraCols(this.waterExtraFieldSpecs(), settings.waterMapping.extraMeters),
    );
    this.heatingRoomCols.set(
      buildInitialHeatingRoomCols(this.deps.getRooms(), settings.heatingMapping.rooms),
    );
  }

  hasChanges(saved: ExcelSettings): boolean {
    return hasExcelMappingChanges(this.getDraftMappings(), saved, this.waterExtraFieldSpecs());
  }

  buildSettingsPayload(): ExcelSettings {
    return buildSavedExcelSettings(
      this.enabled(),
      this.getDraftMappings(),
      this.deps.getRooms(),
      this.waterExtraFieldSpecs(),
    );
  }

  updateWaterExtraCol(fieldKey: string, value: string): void {
    this.waterExtraCols.update((cols) => ({ ...cols, [fieldKey]: value }));
  }

  updateRoomCol(roomId: string, value: string): void {
    this.heatingRoomCols.update((cols) => ({ ...cols, [roomId]: value }));
  }

  getRoomCol(roomId: string): string {
    return this.heatingRoomCols()[roomId] || '';
  }

  isDuplicateWater(value: string): boolean {
    return this.deps.isDuplicate(value, this.waterColumns());
  }

  isDuplicateHeating(value: string): boolean {
    return this.deps.isDuplicate(value, this.heatingColumns());
  }

  isDuplicateElectricity(value: string): boolean {
    return this.deps.isDuplicate(value, this.electricityColumns());
  }
}
