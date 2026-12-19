import { describe, it, expect } from 'vitest';
import {
  WATER_METERS_HELP_STEPS,
  WATER_METERS_QUICK_PRESETS,
  applySelectedLocationOption,
  buildLocalizedWaterLocationOptions,
  buildWaterMeterViewStates,
} from './water-meters-modal.utils';
import { WaterMeterConfig } from '../../services/water-meters.service';

describe('water-meters-modal.utils', () => {
  it('should expose quick presets and help steps', () => {
    expect(WATER_METERS_QUICK_PRESETS).toHaveLength(4);
    expect(WATER_METERS_HELP_STEPS).toHaveLength(4);
  });

  it('should build localized location options with translated mode badges', () => {
    const dict: Record<string, string> = {
      'WATER.METERS.MODE_COLD': 'Kaltwasser',
      'WATER.METERS.MODE_WARM': 'Warmwasser',
      'WATER.METERS.MODE_BOTH': 'Beide',
      'WATER.METERS.PRESET_WASHING_MACHINE': 'Waschmaschine (Keller)',
      'WATER.METERS.PRESET_SECOND_BATHROOM': 'Zweites Badezimmer',
    };
    const options = buildLocalizedWaterLocationOptions((key) => dict[key] ?? key);

    expect(options[0]).toEqual({
      id: 'WATER.METERS.PRESET_WASHING_MACHINE',
      label: 'Waschmaschine (Keller)',
      badgeLabel: 'Kaltwasser',
      badgeVariant: 'cold',
    });
    expect(options.find((o) => o.id === 'WATER.METERS.PRESET_SECOND_BATHROOM')).toEqual({
      id: 'WATER.METERS.PRESET_SECOND_BATHROOM',
      label: 'Zweites Badezimmer',
      badgeLabel: 'Beide',
      badgeVariant: 'both',
    });
  });

  it('should compute lock state, duplicate errors, and per-meter filtered location options', () => {
    const meters: WaterMeterConfig[] = [
      { id: 'meter_1', name: 'Keller', mode: 'cold' },
      { id: 'meter_2', name: 'Garten', mode: 'cold' },
    ];
    const allOptions = [
      { id: 'preset_basement', label: 'Keller' },
      { id: 'preset_garden', label: 'Garten' },
      { id: 'preset_garage', label: 'Garage' },
    ];

    const states = buildWaterMeterViewStates(
      meters,
      allOptions,
      new Set(['meter_1']),
      new Set<string>(),
    );

    expect(states[0].isLocked).toBe(true);
    expect(states[0].locationOptions.map((o) => o.label)).toEqual(['Keller', 'Garage']);
    expect(states[1].isLocked).toBe(false);
    expect(states[1].locationOptions.map((o) => o.label)).toEqual(['Garten', 'Garage']);
  });

  it('should apply selected preset default mode only when meter has no historical data', () => {
    const meters: WaterMeterConfig[] = [{ id: 'meter_1', name: 'Old', mode: 'cold' }];
    const option = { id: 'WATER.METERS.PRESET_SECOND_BATHROOM', label: 'Second Bathroom' };

    expect(applySelectedLocationOption(meters, 'meter_1', option, false)).toEqual([
      {
        id: 'meter_1',
        name: 'Second Bathroom',
        mode: 'both',
        presetKey: 'WATER.METERS.PRESET_SECOND_BATHROOM',
      },
    ]);

    expect(applySelectedLocationOption(meters, 'meter_1', option, true)).toEqual([
      {
        id: 'meter_1',
        name: 'Second Bathroom',
        mode: 'cold',
        presetKey: 'WATER.METERS.PRESET_SECOND_BATHROOM',
      },
    ]);
  });
});
