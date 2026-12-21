import { WritableSignal } from '@angular/core';
import {
  FileSpreadsheet,
  Settings,
  ToggleRight,
  Upload,
  type LucideIconData,
} from 'lucide-angular';
import { ExcelSettings } from '../../services/excel-settings.service';
import { HeatingRoomConfig } from '../../services/heating-rooms.service';
import { WaterMeterConfig, buildExtraWaterFieldKey } from '../../models/records.model';
import { getDefaultExtraWaterExcelColumn } from '../../utils/water-meters.utils';
import { HelpStep } from '../../shared/help-modal/help-modal.component';

const EXCEL_HELP_ICONS: readonly LucideIconData[] = [
  FileSpreadsheet,
  ToggleRight,
  Settings,
  Upload,
];

export const EXCEL_HELP_STEPS: readonly HelpStep[] = [1, 2, 3, 4].map((n, index) => ({
  titleKey: `SETTINGS.EXCEL_HELP_STEP_${n}_TITLE`,
  descriptionKey: `SETTINGS.EXCEL_HELP_STEP_${n}_DESC`,
  icon: EXCEL_HELP_ICONS[index],
}));

export interface ExcelColumnFieldConfig {
  readonly id: string;
  readonly labelKey: string;
  readonly placeholderKey: string;
  readonly colSignal: WritableSignal<string>;
}

export interface ExcelColumnValidationState {
  readonly value: string;
  readonly validationError: string;
  readonly isDuplicate: boolean;
}

export interface ExcelConfiguredFieldState
  extends ExcelColumnFieldConfig, ExcelColumnValidationState {}

export interface WaterExtraFieldSpec {
  readonly fieldKey: string;
  readonly fieldId: string;
  readonly label: string;
  readonly placeholder: string;
}

export interface WaterExtraFieldState extends WaterExtraFieldSpec, ExcelColumnValidationState {}

export interface HeatingRoomFieldState extends HeatingRoomConfig, ExcelColumnValidationState {
  readonly fieldId: string;
  readonly label: string;
}

export interface ExcelDraftMappings {
  readonly waterDate: string;
  readonly waterKitchenWarm: string;
  readonly waterKitchenCold: string;
  readonly waterBathroomWarm: string;
  readonly waterBathroomCold: string;
  readonly waterExtraCols: Readonly<Record<string, string>>;
  readonly heatingDate: string;
  readonly heatingRoomCols: Readonly<Record<string, string>>;
  readonly electricityDate: string;
  readonly electricityValue: string;
}

/**
 * Builds localized field metadata for additional water meter Excel columns.
 */
export function buildWaterExtraFieldSpecs(
  meters: readonly WaterMeterConfig[],
  getMeterDisplayName: (meter: WaterMeterConfig) => string,
  translateFn: (key: string, params?: Record<string, string | number>) => string,
): WaterExtraFieldSpec[] {
  const warmLabel = translateFn('WATER.WARM');
  const coldLabel = translateFn('WATER.COLD');
  const specs: WaterExtraFieldSpec[] = [];

  for (const meter of meters) {
    const displayName = getMeterDisplayName(meter);
    if (meter.mode === 'warm' || meter.mode === 'both') {
      const label = meter.mode === 'both' ? `${displayName} (${warmLabel})` : displayName;
      specs.push({
        fieldKey: buildExtraWaterFieldKey(meter.id, 'warm'),
        fieldId: `water-extra-${meter.id}-warm`,
        label: translateFn('SETTINGS.EXCEL_COLUMN_FOR_ROOM', { name: label }),
        placeholder: getDefaultExtraWaterExcelColumn(displayName, meter.mode, 'warm', 'Warm'),
      });
    }
    if (meter.mode === 'cold' || meter.mode === 'both') {
      const label = meter.mode === 'both' ? `${displayName} (${coldLabel})` : displayName;
      specs.push({
        fieldKey: buildExtraWaterFieldKey(meter.id, 'cold'),
        fieldId: `water-extra-${meter.id}-cold`,
        label: translateFn('SETTINGS.EXCEL_COLUMN_FOR_ROOM', { name: label }),
        placeholder: getDefaultExtraWaterExcelColumn(displayName, meter.mode, 'cold', 'Cold'),
      });
    }
  }

  return specs;
}

/**
 * Counts normalized column-name frequencies for duplicate detection within a section.
 */
export function buildDuplicateFrequencyMap(cols: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of cols) {
    const normalized = c.trim().toLowerCase();
    if (normalized) {
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Computes validation and duplicate state for a single Excel column input.
 */
export function buildColumnFieldState(
  value: string,
  counts: ReadonlyMap<string, number>,
  getValidationError: (val: string) => string,
): ExcelColumnValidationState {
  const normalized = value.trim().toLowerCase();
  return {
    value,
    validationError: getValidationError(value),
    isDuplicate: normalized !== '' && (counts.get(normalized) ?? 0) > 1,
  };
}

/**
 * Builds the initial extra water meter column map from saved settings with placeholder fallbacks.
 */
export function buildInitialWaterExtraCols(
  specs: readonly WaterExtraFieldSpec[],
  savedExtra?: Readonly<Record<string, string>>,
): Record<string, string> {
  const cols: Record<string, string> = {};
  for (const spec of specs) {
    cols[spec.fieldKey] = savedExtra?.[spec.fieldKey] ?? spec.placeholder;
  }
  return cols;
}

/**
 * Builds the initial heating room column map from saved settings.
 */
export function buildInitialHeatingRoomCols(
  rooms: readonly HeatingRoomConfig[],
  savedRooms?: Readonly<Record<string, string>>,
): Record<string, string> {
  const cols: Record<string, string> = {};
  for (const room of rooms) {
    cols[room.id] = savedRooms?.[room.id] ?? '';
  }
  return cols;
}

/**
 * Returns true if any draft Excel column mapping differs from the currently saved settings.
 */
export function hasExcelMappingChanges(
  draft: ExcelDraftMappings,
  saved: ExcelSettings,
  waterExtraSpecs: readonly WaterExtraFieldSpec[],
): boolean {
  if (
    draft.waterDate.trim() !== saved.waterMapping.date ||
    draft.waterKitchenWarm.trim() !== saved.waterMapping.kitchenWarm ||
    draft.waterKitchenCold.trim() !== saved.waterMapping.kitchenCold ||
    draft.waterBathroomWarm.trim() !== saved.waterMapping.bathroomWarm ||
    draft.waterBathroomCold.trim() !== saved.waterMapping.bathroomCold ||
    draft.heatingDate.trim() !== saved.heatingMapping.date ||
    draft.electricityDate.trim() !== saved.electricityMapping.date ||
    draft.electricityValue.trim() !== saved.electricityMapping.value
  ) {
    return true;
  }

  const savedExtra = saved.waterMapping.extraMeters ?? {};
  for (const spec of waterExtraSpecs) {
    const savedVal = savedExtra[spec.fieldKey] ?? spec.placeholder;
    if ((draft.waterExtraCols[spec.fieldKey] || '').trim() !== savedVal) {
      return true;
    }
  }

  const savedRooms = saved.heatingMapping.rooms || {};
  for (const roomId of Object.keys(draft.heatingRoomCols)) {
    if ((draft.heatingRoomCols[roomId] || '').trim() !== (savedRooms[roomId] || '')) {
      return true;
    }
  }

  return false;
}

/**
 * Builds a normalized, trimmed ExcelSettings payload ready to persist.
 */
export function buildSavedExcelSettings(
  enabled: boolean,
  draft: ExcelDraftMappings,
  rooms: readonly HeatingRoomConfig[],
  waterExtraSpecs: readonly WaterExtraFieldSpec[],
): ExcelSettings {
  const heatingMappingRooms: Record<string, string> = {};
  for (const room of rooms) {
    heatingMappingRooms[room.id] = (draft.heatingRoomCols[room.id] || '').trim();
  }

  const waterExtraMapping: Record<string, string> = {};
  for (const spec of waterExtraSpecs) {
    waterExtraMapping[spec.fieldKey] = (draft.waterExtraCols[spec.fieldKey] || '').trim();
  }

  return {
    enabled,
    waterMapping: {
      date: draft.waterDate.trim(),
      kitchenWarm: draft.waterKitchenWarm.trim(),
      kitchenCold: draft.waterKitchenCold.trim(),
      bathroomWarm: draft.waterBathroomWarm.trim(),
      bathroomCold: draft.waterBathroomCold.trim(),
      ...(Object.keys(waterExtraMapping).length > 0 ? { extraMeters: waterExtraMapping } : {}),
    },
    heatingMapping: {
      date: draft.heatingDate.trim(),
      rooms: heatingMappingRooms,
    },
    electricityMapping: {
      date: draft.electricityDate.trim(),
      value: draft.electricityValue.trim(),
    },
  };
}
