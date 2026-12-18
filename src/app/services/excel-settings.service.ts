import { Injectable, signal, effect, inject, untracked, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { STORAGE_SERVICE } from './storage.service';
import { HeatingRoomsService } from './heating-rooms.service';
import { WaterMetersService } from './water-meters.service';
import { buildExtraWaterFieldKey } from '../models/records.model';
import { getDefaultExtraWaterExcelColumn } from '../utils/water-meters.utils';

export interface WaterColumnMapping {
  date: string;
  kitchenWarm: string;
  kitchenCold: string;
  bathroomWarm: string;
  bathroomCold: string;
  /** Optional dynamic column mappings for additional water meters, keyed by `extra:<id>:warm|cold` */
  extraMeters?: Record<string, string>;
}

/**
 * Dynamic heating column mapping - supports dynamic rooms for export/import
 */
export interface HeatingColumnMapping {
  date: string;
  /** Map of room ID to column name for dynamic export/import */
  rooms: Record<string, string>;
}

export interface ElectricityColumnMapping {
  date: string;
  value: string;
}

export interface ExcelSettings {
  enabled: boolean;
  waterMapping: WaterColumnMapping;
  heatingMapping: HeatingColumnMapping;
  electricityMapping: ElectricityColumnMapping;
}

@Injectable({
  providedIn: 'root',
})
export class ExcelSettingsService {
  private readonly storage = inject(STORAGE_SERVICE);
  private readonly destroyRef = inject(DestroyRef);
  private readonly heatingRoomsService = inject(HeatingRoomsService);
  private readonly waterMetersService = inject(WaterMetersService);
  private isInitialized = false;

  readonly settings = signal<ExcelSettings>(this.getDefaultSettings());

  constructor() {
    if (typeof this.storage?.loadSync === 'function') {
      const settings = this.storage.loadSync<ExcelSettings>('excel_settings');
      if (settings) {
        this.settings.set({
          enabled: settings.enabled ?? false,
          waterMapping: { ...this.getDefaultWaterMapping(), ...settings.waterMapping },
          heatingMapping: { ...this.getDefaultHeatingMapping(), ...settings.heatingMapping },
          electricityMapping: {
            ...this.getDefaultElectricityMapping(),
            ...settings.electricityMapping,
          },
        });
      }
      setTimeout(() => {
        this.isInitialized = true;
      }, 0);
    } else {
      queueMicrotask(() => {
        void this.loadSettings();
      });
    }
    this.storage.dataRefreshed$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.loadSettings());

    effect(() => {
      const currentSettings = this.settings();
      if (this.isInitialized) {
        untracked(() => void this.storage.save('excel_settings', currentSettings));
      }
    });
  }

  private getDefaultSettings(): ExcelSettings {
    return {
      enabled: false,
      waterMapping: this.getDefaultWaterMapping(),
      heatingMapping: this.getDefaultHeatingMapping(),
      electricityMapping: this.getDefaultElectricityMapping(),
    };
  }

  private getDefaultWaterExtraMapping(): Record<string, string> {
    const meters = this.waterMetersService.meters();
    const extra: Record<string, string> = {};
    for (const meter of meters) {
      const displayName = this.waterMetersService.getMeterDisplayName(meter);
      if (meter.mode === 'warm' || meter.mode === 'both') {
        extra[buildExtraWaterFieldKey(meter.id, 'warm')] = getDefaultExtraWaterExcelColumn(
          displayName,
          meter.mode,
          'warm',
          'Warm',
        );
      }
      if (meter.mode === 'cold' || meter.mode === 'both') {
        extra[buildExtraWaterFieldKey(meter.id, 'cold')] = getDefaultExtraWaterExcelColumn(
          displayName,
          meter.mode,
          'cold',
          'Cold',
        );
      }
    }
    return extra;
  }

  private getDefaultWaterMapping(): WaterColumnMapping {
    const extraMeters = this.getDefaultWaterExtraMapping();
    return {
      date: 'Date',
      kitchenWarm: 'Kitchen Warm Water',
      kitchenCold: 'Kitchen Cold Water',
      bathroomWarm: 'Bathroom Warm Water',
      bathroomCold: 'Bathroom Cold Water',
      ...(Object.keys(extraMeters).length > 0 ? { extraMeters } : {}),
    };
  }

  private getDefaultElectricityMapping(): ElectricityColumnMapping {
    return {
      date: 'Date',
      value: 'Electricity Consumption (kWh)',
    };
  }

  private getDefaultHeatingMapping(): HeatingColumnMapping {
    const configuredRooms = this.heatingRoomsService.rooms();
    const rooms: Record<string, string> = {};

    // Use configured room names as default column names
    configuredRooms.forEach((room) => {
      rooms[room.id] = room.name;
    });

    return {
      date: 'Date',
      rooms,
    };
  }

  async loadSettings(): Promise<void> {
    this.isInitialized = false;
    const settings = await this.storage.load<ExcelSettings>('excel_settings');
    if (settings) {
      this.settings.set({
        enabled: settings.enabled ?? false,
        waterMapping: { ...this.getDefaultWaterMapping(), ...settings.waterMapping },
        heatingMapping: { ...this.getDefaultHeatingMapping(), ...settings.heatingMapping },
        electricityMapping: {
          ...this.getDefaultElectricityMapping(),
          ...settings.electricityMapping,
        },
      });
    }
    // Delay initialization flag to ensure initial signal updates don't trigger effects
    setTimeout(() => {
      this.isInitialized = true;
    }, 0);
  }

  updateSettings(settings: ExcelSettings) {
    this.settings.set(settings);
  }

  resetToDefaults() {
    this.settings.set(this.getDefaultSettings());
  }

  getWaterMapping(): WaterColumnMapping {
    const stored = this.settings().waterMapping;
    const defaultExtra = this.getDefaultWaterExtraMapping();
    const extraKeys = Object.keys(defaultExtra);

    if (extraKeys.length === 0) {
      return {
        date: stored.date,
        kitchenWarm: stored.kitchenWarm,
        kitchenCold: stored.kitchenCold,
        bathroomWarm: stored.bathroomWarm,
        bathroomCold: stored.bathroomCold,
      };
    }

    const extraMeters: Record<string, string> = {};
    for (const key of extraKeys) {
      extraMeters[key] = stored.extraMeters?.[key] || defaultExtra[key];
    }

    return {
      date: stored.date,
      kitchenWarm: stored.kitchenWarm,
      kitchenCold: stored.kitchenCold,
      bathroomWarm: stored.bathroomWarm,
      bathroomCold: stored.bathroomCold,
      extraMeters,
    };
  }

  getElectricityMapping(): ElectricityColumnMapping {
    return this.settings().electricityMapping;
  }

  getHeatingMapping(): HeatingColumnMapping {
    const stored = this.settings().heatingMapping;
    const currentRooms = this.heatingRoomsService.rooms();
    const rooms: Record<string, string> = {};

    // Build mapping using stored names or falling back to room display names
    currentRooms.forEach((room) => {
      rooms[room.id] = stored.rooms?.[room.id] || room.name;
    });

    return {
      date: stored.date || 'Date',
      rooms,
    };
  }

  isEnabled(): boolean {
    return this.settings().enabled;
  }
}
