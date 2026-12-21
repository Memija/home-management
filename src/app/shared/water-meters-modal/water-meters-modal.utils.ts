import { ArrowUpDown, Droplet, Droplets, Lock } from 'lucide-angular';
import { HelpStep } from '../help-modal/help-modal.component';
import { AutocompleteOption } from '../autocomplete-input/autocomplete-input.component';
import {
  PREDEFINED_WATER_METER_PRESETS,
  WaterMeterConfig,
  WaterMeterMode,
  WaterMeterPreset,
} from '../../services/water-meters.service';
import { normalizeSearchText } from '../../utils/search-text.utils';
import { getExtraWaterMeterColors, validateWaterMeterName } from '../../utils/water-meters.utils';

const QUICK_ADD_PRESET_KEYS = new Set([
  'WATER.METERS.PRESET_WASHING_MACHINE',
  'WATER.METERS.PRESET_GARDEN',
  'WATER.METERS.PRESET_GUEST_WC',
  'WATER.METERS.PRESET_SECOND_BATHROOM',
]);

export const WATER_METERS_QUICK_PRESETS: readonly WaterMeterPreset[] =
  PREDEFINED_WATER_METER_PRESETS.filter((p) => QUICK_ADD_PRESET_KEYS.has(p.key));

export const WATER_METERS_HELP_STEPS: readonly HelpStep[] = [
  {
    titleKey: 'WATER.METERS.HELP.OVERVIEW_TITLE',
    descriptionKey: 'WATER.METERS.HELP.OVERVIEW_DESC',
    icon: Droplets,
  },
  {
    titleKey: 'WATER.METERS.HELP.TYPES_TITLE',
    descriptionKey: 'WATER.METERS.HELP.TYPES_DESC',
    icon: Droplet,
  },
  {
    titleKey: 'WATER.METERS.HELP.LOCKED_TITLE',
    descriptionKey: 'WATER.METERS.HELP.LOCKED_DESC',
    icon: Lock,
  },
  {
    titleKey: 'WATER.METERS.HELP.IMPORT_EXPORT_TITLE',
    descriptionKey: 'WATER.METERS.HELP.IMPORT_EXPORT_DESC',
    icon: ArrowUpDown,
  },
];

export interface WaterMeterViewState {
  readonly id: string;
  readonly name: string;
  readonly mode: WaterMeterMode;
  readonly accentColor: string;
  readonly hasData: boolean;
  readonly isLocked: boolean;
  readonly error: string | null;
  readonly locationOptions: readonly AutocompleteOption[];
}

/**
 * Builds localized autocomplete options for all predefined water meter presets.
 */
export function buildLocalizedWaterLocationOptions(
  translateFn: (key: string) => string,
): AutocompleteOption[] {
  const modeLabels: Record<WaterMeterMode, string> = {
    cold: translateFn('WATER.METERS.MODE_COLD'),
    warm: translateFn('WATER.METERS.MODE_WARM'),
    both: translateFn('WATER.METERS.MODE_BOTH'),
  };

  return PREDEFINED_WATER_METER_PRESETS.map((preset) => ({
    id: preset.key,
    label: translateFn(preset.key),
    badgeLabel: modeLabels[preset.defaultMode],
    badgeVariant: preset.defaultMode,
  }));
}

/**
 * Computes per-meter UI state including duplicate validation, lock status, and filtered location options.
 */
export function buildWaterMeterViewStates(
  meters: readonly WaterMeterConfig[],
  allLocationOptions: readonly AutocompleteOption[],
  metersWithData: ReadonlySet<string>,
  unlockedMeters: ReadonlySet<string>,
): WaterMeterViewState[] {
  const nameCounts = new Map<string, number>();
  const normalizedSearchNames = new Map<string, string>();

  for (const meter of meters) {
    const trimmed = meter.name.trim();
    const lower = trimmed.toLowerCase();
    if (lower) {
      nameCounts.set(lower, (nameCounts.get(lower) ?? 0) + 1);
    }
    const searchNormalized = normalizeSearchText(trimmed);
    if (searchNormalized) {
      normalizedSearchNames.set(meter.id, searchNormalized);
    }
  }

  return meters.map((meter, index) => {
    const hasMeterData = metersWithData.has(meter.id);
    const otherUsedNames = new Set<string>();
    for (const [otherId, normalized] of normalizedSearchNames.entries()) {
      if (otherId !== meter.id) {
        otherUsedNames.add(normalized);
      }
    }

    return {
      id: meter.id,
      name: meter.name,
      mode: meter.mode,
      accentColor: getExtraWaterMeterColors(index).total.border,
      hasData: hasMeterData,
      isLocked: hasMeterData && !unlockedMeters.has(meter.id),
      error: validateWaterMeterName(meter.name, nameCounts),
      locationOptions: allLocationOptions.filter(
        (opt) => !otherUsedNames.has(normalizeSearchText(opt.label)),
      ),
    };
  });
}

/**
 * Applies a selected autocomplete location option to a meter, preserving mode if historical data exists.
 */
export function applySelectedLocationOption(
  meters: readonly WaterMeterConfig[],
  id: string,
  option: AutocompleteOption,
  hasMeterData: boolean,
): WaterMeterConfig[] {
  const preset = PREDEFINED_WATER_METER_PRESETS.find((p) => p.key === option.id);
  return meters.map((m) => {
    if (m.id !== id) return m;
    const nextMode = !hasMeterData && preset ? preset.defaultMode : m.mode;
    return preset
      ? { id: m.id, name: option.label, mode: nextMode, presetKey: preset.key }
      : { id: m.id, name: option.label, mode: nextMode };
  });
}
