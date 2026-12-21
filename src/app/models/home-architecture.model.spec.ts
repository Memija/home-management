import { describe, expect, it } from 'vitest';
import {
  HOME_ARCHITECTURE_OPTIONS,
  STAGE_AUTOPLAY_INTERVAL_MS,
  UTILITY_DEFAULT_HOME,
  getHomeArchitectureLabelKey,
  type HomeArchitectureType,
} from './home-architecture.model';

describe('home-architecture.model', () => {
  it('should define the ordered dwelling options with localized label keys', () => {
    expect(HOME_ARCHITECTURE_OPTIONS).toEqual([
      { id: 'house', labelKey: 'LANDING.HOME_TYPE_HOUSE' },
      { id: 'apartment', labelKey: 'LANDING.HOME_TYPE_APARTMENT' },
      { id: 'villa', labelKey: 'LANDING.HOME_TYPE_VILLA' },
    ]);
    expect(STAGE_AUTOPLAY_INTERVAL_MS).toBe(4500);
  });

  it('should map each utility channel to a valid default dwelling architecture', () => {
    const validIds = new Set(HOME_ARCHITECTURE_OPTIONS.map((option) => option.id));

    expect(UTILITY_DEFAULT_HOME).toEqual({
      water: 'house',
      heating: 'apartment',
      electricity: 'villa',
    });
    for (const home of Object.values(UTILITY_DEFAULT_HOME)) {
      expect(validIds.has(home)).toBe(true);
    }
  });

  it('should return the matching translation key for each dwelling type', () => {
    expect(getHomeArchitectureLabelKey('house')).toBe('LANDING.HOME_TYPE_HOUSE');
    expect(getHomeArchitectureLabelKey('apartment')).toBe('LANDING.HOME_TYPE_APARTMENT');
    expect(getHomeArchitectureLabelKey('villa')).toBe('LANDING.HOME_TYPE_VILLA');
  });

  it('should fall back to the house label key when given an unknown dwelling type', () => {
    const unknownHome = 'cabin' as unknown as HomeArchitectureType;
    expect(getHomeArchitectureLabelKey(unknownHome)).toBe('LANDING.HOME_TYPE_HOUSE');
  });
});
