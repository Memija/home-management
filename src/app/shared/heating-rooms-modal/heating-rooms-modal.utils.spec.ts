import { describe, it, expect } from 'vitest';
import {
  HEATING_ROOMS_HELP_STEPS,
  MAX_HEATING_ROOM_NAME_LENGTH,
  buildHeatingRoomViewStates,
  buildLocalizedHeatingRoomOptions,
  createNextHeatingRoom,
  validateHeatingRoomName,
} from './heating-rooms-modal.utils';
import { HeatingRoomConfig } from '../../services/heating-rooms.service';

describe('heating-rooms-modal.utils', () => {
  it('should expose help steps and validate Unicode room names', () => {
    expect(HEATING_ROOMS_HELP_STEPS).toHaveLength(3);
    expect(validateHeatingRoomName('   ')).toBe('HEATING.ERROR_ROOM_NAME_REQUIRED');
    expect(validateHeatingRoomName('a'.repeat(MAX_HEATING_ROOM_NAME_LENGTH + 1))).toBe(
      'HEATING.ERROR_ROOM_NAME_TOO_LONG',
    );
    expect(validateHeatingRoomName('!!!')).toBe('HEATING.ERROR_ROOM_NAME_INVALID_CHARS');
    expect(validateHeatingRoomName('Küche')).toBeNull();
    expect(validateHeatingRoomName('Дневни Боравак')).toBeNull();
  });

  it('should build localized heating room autocomplete options', () => {
    const options = buildLocalizedHeatingRoomOptions((key) =>
      key === 'HEATING.ROOM_LIVING_ROOM' ? 'Wohnzimmer' : key,
    );
    expect(options[0]).toEqual({ id: 'HEATING.ROOM_LIVING_ROOM', label: 'Wohnzimmer' });
    expect(options.length).toBeGreaterThanOrEqual(10);
  });

  it('should compute lock state and exclude names already used by other rooms', () => {
    const rooms: HeatingRoomConfig[] = [
      { id: 'room_1', name: 'Wohnzimmer' },
      { id: 'room_2', name: 'Küche' },
    ];
    const options = [
      { id: 'HEATING.ROOM_LIVING_ROOM', label: 'Wohnzimmer' },
      { id: 'HEATING.ROOM_KITCHEN', label: 'Küche' },
      { id: 'HEATING.ROOM_OFFICE', label: 'Büro' },
    ];

    const states = buildHeatingRoomViewStates(
      rooms,
      options,
      new Set(['room_1']),
      new Set<string>(),
    );

    expect(states[0].isLocked).toBe(true);
    expect(states[0].roomOptions.map((o) => o.label)).toEqual(['Wohnzimmer', 'Büro']);
    expect(states[1].isLocked).toBe(false);
    expect(states[1].roomOptions.map((o) => o.label)).toEqual(['Küche', 'Büro']);
  });

  it('should create the next room with a unique ID and unused predefined room type', () => {
    const dict: Record<string, string> = {
      'HEATING.ROOM_LIVING_ROOM': 'Wohnzimmer',
      'HEATING.ROOM_BEDROOM': 'Schlafzimmer',
    };
    const next = createNextHeatingRoom(
      [{ id: 'room_1', name: 'Wohnzimmer' }],
      (key) => dict[key] ?? key,
    );

    expect(next).toEqual({
      id: 'room_2',
      name: 'Schlafzimmer',
      type: 'HEATING.ROOM_BEDROOM',
    });
  });
});
