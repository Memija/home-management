import { Injectable, signal, computed } from '@angular/core';
import {
  ConsumptionRecord,
  WaterMeterConfig,
  WaterMeterReading,
  getIsoDateKey,
  parseExtraWaterFieldKey,
} from '../models/records.model';

export interface ExtraWaterMeterFormValues {
  warm: number | null;
  cold: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class ConsumptionFormService {
  // Form State
  readonly selectedDate = signal<string>('');
  readonly kitchenWarm = signal<number | null>(null);
  readonly kitchenCold = signal<number | null>(null);
  readonly bathroomWarm = signal<number | null>(null);
  readonly bathroomCold = signal<number | null>(null);
  readonly extraMeters = signal<Record<string, ExtraWaterMeterFormValues>>({});
  readonly editingRecord = signal<ConsumptionRecord | null>(null);

  // Validation
  readonly hasValidInput = computed(() => {
    if (
      this.kitchenWarm() !== null ||
      this.kitchenCold() !== null ||
      this.bathroomWarm() !== null ||
      this.bathroomCold() !== null
    ) {
      return true;
    }
    const extra = this.extraMeters();
    for (const id in extra) {
      if (Object.hasOwn(extra, id)) {
        const entry = extra[id];
        if (entry.warm !== null || entry.cold !== null) {
          return true;
        }
      }
    }
    return false;
  });

  isDateDuplicate(records: ConsumptionRecord[]): boolean {
    if (this.editingRecord()) return false;
    const selected = this.selectedDate();
    if (!selected) return false;
    return records.some((r) => getIsoDateKey(r.date) === selected);
  }

  getExtraMeterValue(meterId: string, temp: 'warm' | 'cold'): number | null {
    return this.extraMeters()[meterId]?.[temp] ?? null;
  }

  // Actions
  startEdit(record: ConsumptionRecord) {
    this.editingRecord.set(record);
    const isoDate = getIsoDateKey(record.date);
    if (isoDate) {
      this.selectedDate.set(isoDate);
    }
    this.kitchenWarm.set(record.kitchenWarm);
    this.kitchenCold.set(record.kitchenCold);
    this.bathroomWarm.set(record.bathroomWarm);
    this.bathroomCold.set(record.bathroomCold);

    const nextExtra: Record<string, ExtraWaterMeterFormValues> = {};
    if (record.extraMeters) {
      for (const [meterId, reading] of Object.entries(record.extraMeters)) {
        nextExtra[meterId] = {
          warm: typeof reading?.warm === 'number' ? reading.warm : null,
          cold: typeof reading?.cold === 'number' ? reading.cold : null,
        };
      }
    }
    this.extraMeters.set(nextExtra);
  }

  cancelEdit() {
    this.editingRecord.set(null);
    this.selectedDate.set('');
    this.kitchenWarm.set(null);
    this.kitchenCold.set(null);
    this.bathroomWarm.set(null);
    this.bathroomCold.set(null);
    this.extraMeters.set({});
  }

  updateField(key: string, value: number | null) {
    switch (key) {
      case 'kitchenWarm':
        this.kitchenWarm.set(value);
        return;
      case 'kitchenCold':
        this.kitchenCold.set(value);
        return;
      case 'bathroomWarm':
        this.bathroomWarm.set(value);
        return;
      case 'bathroomCold':
        this.bathroomCold.set(value);
        return;
    }

    const parsedExtra = parseExtraWaterFieldKey(key);
    if (parsedExtra) {
      const { meterId, temp } = parsedExtra;
      this.extraMeters.update((current) => {
        const existing = current[meterId] ?? { warm: null, cold: null };
        return {
          ...current,
          [meterId]: {
            ...existing,
            [temp]: value,
          },
        };
      });
    }
  }

  /**
   * Removes form values belonging to deleted extra meters or disabled temperature tracks.
   */
  pruneExtraMeters(configuredMeters: readonly WaterMeterConfig[]): void {
    const modeById = new Map(configuredMeters.map((m) => [m.id, m.mode]));
    this.extraMeters.update((current) => {
      const next: Record<string, ExtraWaterMeterFormValues> = {};
      for (const [meterId, entry] of Object.entries(current)) {
        const mode = modeById.get(meterId);
        if (!mode) continue;
        const warm = mode === 'warm' || mode === 'both' ? entry.warm : null;
        const cold = mode === 'cold' || mode === 'both' ? entry.cold : null;
        if (warm !== null || cold !== null) {
          next[meterId] = { warm, cold };
        }
      }
      return next;
    });
  }

  updateDate(date: string) {
    this.selectedDate.set(date);
  }

  createRecordFromState(): ConsumptionRecord | null {
    if (!this.selectedDate()) return null;

    const record: ConsumptionRecord = {
      date: new Date(this.selectedDate()),
      kitchenWarm: this.kitchenWarm() || 0,
      kitchenCold: this.kitchenCold() || 0,
      bathroomWarm: this.bathroomWarm() || 0,
      bathroomCold: this.bathroomCold() || 0,
    };

    const extra: Record<string, WaterMeterReading> = {};
    let hasExtra = false;
    for (const [meterId, values] of Object.entries(this.extraMeters())) {
      const reading: WaterMeterReading = {};
      if (values.warm !== null) {
        reading.warm = values.warm;
      }
      if (values.cold !== null) {
        reading.cold = values.cold;
      }
      if (reading.warm !== undefined || reading.cold !== undefined) {
        extra[meterId] = reading;
        hasExtra = true;
      }
    }

    if (hasExtra) {
      record.extraMeters = extra;
    }

    return record;
  }
}
