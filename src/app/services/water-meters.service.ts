import { Injectable, signal, computed, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { STORAGE_SERVICE } from './storage.service';
import { LanguageService } from './language.service';
import { WaterMeterConfig, WaterMeterMode } from '../models/records.model';
import { isValidWaterMeterMode, resolveWaterMeterDisplayName } from '../utils/water-meters.utils';
import { FILE_SECURITY_LIMITS, validateFileSize } from '../utils/file-security.utils';

export type { WaterMeterConfig, WaterMeterMode } from '../models/records.model';

export interface WaterMeterPreset {
  readonly key: string;
  readonly defaultMode: WaterMeterMode;
}

const STORAGE_KEY = 'water_meter_configuration';
export const MAX_WATER_METERS = 10;

export const PREDEFINED_WATER_METER_PRESETS: readonly WaterMeterPreset[] = [
  { key: 'WATER.METERS.PRESET_WASHING_MACHINE', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_BASEMENT', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_GARDEN', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_GUEST_WC', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_LAUNDRY_ROOM', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_SECOND_BATHROOM', defaultMode: 'both' },
  { key: 'WATER.METERS.PRESET_GARAGE', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_UTILITY_ROOM', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_GUEST_BATHROOM', defaultMode: 'both' },
  { key: 'WATER.METERS.PRESET_BALCONY_TERRACE', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_OUTDOOR_TAP', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_DISHWASHER', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_POOL', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_ATTIC', defaultMode: 'both' },
  { key: 'WATER.METERS.PRESET_HEATING_ROOM', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_WORKSHOP', defaultMode: 'cold' },
  { key: 'WATER.METERS.PRESET_GRANNY_FLAT', defaultMode: 'both' },
  { key: 'WATER.METERS.PRESET_SHOWER_ROOM', defaultMode: 'both' },
];

function extractTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function buildWaterMeterConfig(
  id: string,
  name: string,
  mode: WaterMeterMode,
  rawPresetKey: unknown,
): WaterMeterConfig {
  const presetKey = extractTrimmedString(rawPresetKey);
  return presetKey ? { id, name, mode, presetKey } : { id, name, mode };
}

function parseStoredMeterItem(item: unknown, seenIds: Set<string>): WaterMeterConfig | null {
  if (!item || typeof item !== 'object') return null;
  const obj = item as Record<string, unknown>;
  const id = extractTrimmedString(obj['id']);
  const name = extractTrimmedString(obj['name']);
  const mode = obj['mode'];
  if (!id || !name || !isValidWaterMeterMode(mode) || seenIds.has(id)) {
    return null;
  }
  seenIds.add(id);
  return buildWaterMeterConfig(id, name, mode, obj['presetKey']);
}

function sanitizeStoredMeters(raw: unknown): WaterMeterConfig[] {
  if (!Array.isArray(raw)) return [];
  const valid: WaterMeterConfig[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    const meter = parseStoredMeterItem(item, seenIds);
    if (!meter) continue;
    valid.push(meter);
    if (valid.length >= MAX_WATER_METERS) break;
  }

  return valid;
}

function validateImportedMeterEntry(
  rawEntry: unknown,
  index: number,
  seenIds: Set<string>,
): { meter?: WaterMeterConfig; error?: string } {
  const label = `Meter ${index + 1}`;
  if (!rawEntry || typeof rawEntry !== 'object') {
    return { error: `${label}: Invalid entry` };
  }
  const entry = rawEntry as Record<string, unknown>;
  const id = extractTrimmedString(entry['id']);
  if (!id) {
    return { error: `${label}: Missing or invalid 'id'` };
  }
  if (seenIds.has(id)) {
    return { error: `${label}: Duplicate 'id' (${id})` };
  }
  const name = extractTrimmedString(entry['name']);
  if (!name) {
    return { error: `${label}: Missing or invalid 'name'` };
  }
  const mode = entry['mode'];
  if (!isValidWaterMeterMode(mode)) {
    return { error: `${label}: Invalid 'mode' (expected 'cold', 'warm', or 'both')` };
  }
  seenIds.add(id);
  return { meter: buildWaterMeterConfig(id, name, mode, entry['presetKey']) };
}

@Injectable({
  providedIn: 'root',
})
export class WaterMetersService {
  private readonly storage = inject(STORAGE_SERVICE);
  private readonly destroyRef = inject(DestroyRef);
  private readonly languageService = inject(LanguageService);

  private initialSyncLoaded = false;
  private readonly _meters = signal<WaterMeterConfig[]>(this.getInitialMeters());
  readonly meters = this._meters.asReadonly();

  readonly meterCount = computed(() => this._meters().length);
  readonly canAddMeter = computed(() => this._meters().length < MAX_WATER_METERS);

  constructor() {
    if (!this.initialSyncLoaded) {
      queueMicrotask(() => {
        void this.loadMeters();
      });
    }
    this.storage.dataRefreshed$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.loadMeters());
  }

  private getInitialMeters(): WaterMeterConfig[] {
    if (!this.storage || typeof this.storage.loadSync !== 'function') {
      return [];
    }
    this.initialSyncLoaded = true;
    const stored = this.storage.loadSync<WaterMeterConfig[]>(STORAGE_KEY);
    return sanitizeStoredMeters(stored);
  }

  async loadMeters(): Promise<void> {
    if (!this.storage || typeof this.storage.load !== 'function') {
      return;
    }
    const stored = await this.storage.load<WaterMeterConfig[]>(STORAGE_KEY);
    this._meters.set(sanitizeStoredMeters(stored));
  }

  private saveMeters(): void {
    if (!this.storage || typeof this.storage.save !== 'function') {
      return;
    }
    void this.storage.save(STORAGE_KEY, this._meters());
  }

  /**
   * Generates the next available unique meter ID (`meter_1`, `meter_2`, ...).
   */
  generateNextId(existingMeters: readonly WaterMeterConfig[] = this._meters()): string {
    const existingIds = new Set(existingMeters.map((m) => m.id));
    let counter = 1;
    let candidate: string;
    do {
      candidate = `meter_${counter}`;
      counter++;
    } while (existingIds.has(candidate));
    return candidate;
  }

  /**
   * Picks the next unused preset for a newly added meter.
   */
  getNextPreset(
    existingMeters: readonly WaterMeterConfig[] = this._meters(),
  ): WaterMeterPreset | null {
    const usedPresets = new Set(
      existingMeters.map((m) => m.presetKey).filter((k): k is string => Boolean(k)),
    );
    const usedNames = new Set(
      existingMeters.map((m) => m.name.trim().toLowerCase()).filter(Boolean),
    );
    return (
      PREDEFINED_WATER_METER_PRESETS.find(
        (p) =>
          !usedPresets.has(p.key) &&
          !usedNames.has(this.languageService.translate(p.key).trim().toLowerCase()),
      ) ?? null
    );
  }

  /**
   * Adds a new extra water meter using the next available preset (or fallback name).
   */
  addMeter(modeOverride?: WaterMeterMode): void {
    if (!this.canAddMeter()) return;

    const current = this._meters();
    const newId = this.generateNextId(current);
    const preset = this.getNextPreset(current);
    const name = preset
      ? this.languageService.translate(preset.key)
      : `${this.languageService.translate('WATER.METERS.DEFAULT_NAME')} ${current.length + 1}`;
    const mode: WaterMeterMode = modeOverride ?? preset?.defaultMode ?? 'cold';

    const newMeter: WaterMeterConfig = preset
      ? { id: newId, name, mode, presetKey: preset.key }
      : { id: newId, name, mode };

    this._meters.update((meters) => [...meters, newMeter]);
    this.saveMeters();
  }

  removeMeter(id: string): void {
    this._meters.update((meters) => meters.filter((m) => m.id !== id));
    this.saveMeters();
  }

  updateMeter(id: string, patch: Partial<Pick<WaterMeterConfig, 'name' | 'mode'>>): void {
    this._meters.update((meters) =>
      meters.map((m) => {
        if (m.id !== id) return m;
        const nextName = patch.name !== undefined ? patch.name.trim() || m.name : m.name;
        const nameChanged = patch.name !== undefined && nextName !== m.name;
        const updated: WaterMeterConfig = {
          id: m.id,
          name: nextName,
          mode: patch.mode ?? m.mode,
          ...(m.presetKey && !nameChanged ? { presetKey: m.presetKey } : {}),
        };
        return updated;
      }),
    );
    this.saveMeters();
  }

  getMeter(id: string): WaterMeterConfig | undefined {
    return this._meters().find((m) => m.id === id);
  }

  /**
   * Resolves the display name of a meter, translating predefined presets dynamically.
   */
  getMeterDisplayName(meter: WaterMeterConfig): string {
    return resolveWaterMeterDisplayName(meter, (key) => this.languageService.translate(key));
  }

  setMeters(meters: WaterMeterConfig[]): void {
    this._meters.set(sanitizeStoredMeters(meters));
    this.saveMeters();
  }

  reset(): void {
    this._meters.set([]);
    this.saveMeters();
  }

  /**
   * Exports custom water meter configuration to a JSON file.
   */
  exportMeters(): void {
    const meters = this._meters();
    const dataStr = JSON.stringify(meters, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'water-meters-settings.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /**
   * Imports custom water meter configuration from a JSON file.
   */
  async importMeters(file: File): Promise<{ success: boolean; error?: string }> {
    try {
      if (!validateFileSize(file, FILE_SECURITY_LIMITS.MAX_JSON_FILE_SIZE_BYTES)) {
        return { success: false, error: 'File exceeds maximum allowed size' };
      }

      const text = await file.text();
      const data: unknown = JSON.parse(text);

      if (!Array.isArray(data)) {
        return { success: false, error: 'Invalid format: expected an array of water meters' };
      }

      if (data.length > MAX_WATER_METERS) {
        return {
          success: false,
          error: `Maximum of ${MAX_WATER_METERS} additional water meters allowed`,
        };
      }

      const validated: WaterMeterConfig[] = [];
      const seenIds = new Set<string>();
      for (let i = 0; i < data.length; i++) {
        const result = validateImportedMeterEntry(data[i], i, seenIds);
        if (result.error) {
          return { success: false, error: result.error };
        }
        validated.push(result.meter!);
      }

      this._meters.set(validated);
      this.saveMeters();
      return { success: true };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Failed to parse file' };
    }
  }
}
