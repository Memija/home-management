import { describe, expect, it } from 'vitest';
import {
  HOME_ARCHITECTURE_OPTIONS,
  HOME_ARCHITECTURE_ORDER,
  STAGE_AUTOPLAY_INTERVAL_MS,
  UTILITY_CHANNEL_ORDER,
  getHomeArchitectureLabelKey,
  getNextStageCycleState,
  type HomeArchitectureType,
  type StageCycleState,
} from './home-architecture.model';

describe('home-architecture.model', () => {
  it('should define the ordered dwelling options and utility channel order', () => {
    expect(HOME_ARCHITECTURE_OPTIONS).toEqual([
      { id: 'house', labelKey: 'LANDING.HOME_TYPE_HOUSE' },
      { id: 'apartment', labelKey: 'LANDING.HOME_TYPE_APARTMENT' },
      { id: 'villa', labelKey: 'LANDING.HOME_TYPE_VILLA' },
    ]);
    expect(HOME_ARCHITECTURE_ORDER).toEqual(['house', 'apartment', 'villa']);
    expect(UTILITY_CHANNEL_ORDER).toEqual(['water', 'heating', 'electricity']);
    expect(STAGE_AUTOPLAY_INTERVAL_MS).toBe(4500);
  });

  it('should cycle water, heating, electricity for house, then apartment, then villa, and loop back', () => {
    const expectedSequence: readonly StageCycleState[] = [
      { home: 'house', utility: 'water' },
      { home: 'house', utility: 'heating' },
      { home: 'house', utility: 'electricity' },
      { home: 'apartment', utility: 'water' },
      { home: 'apartment', utility: 'heating' },
      { home: 'apartment', utility: 'electricity' },
      { home: 'villa', utility: 'water' },
      { home: 'villa', utility: 'heating' },
      { home: 'villa', utility: 'electricity' },
      { home: 'house', utility: 'water' },
    ];

    let state: StageCycleState = expectedSequence[0];
    for (let i = 1; i < expectedSequence.length; i++) {
      state = getNextStageCycleState(state.home, state.utility, false);
      expect(state).toEqual(expectedSequence[i]);
    }
  });

  it('should keep the same dwelling when home is locked while cycling utilities', () => {
    expect(getNextStageCycleState('apartment', 'electricity', true)).toEqual({
      home: 'apartment',
      utility: 'water',
    });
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
