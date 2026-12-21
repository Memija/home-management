import { describe, it, expect } from 'vitest';
import {
  FEATURE_KEYS,
  HERO_PREVIEW_DATA,
  HIGHLIGHT_KEYS,
  HOW_STEPS,
  STAT_KEYS,
} from './landing.constants';

describe('landing.constants', () => {
  it('should define 4 hero highlight cards with 3 tags each', () => {
    expect(HIGHLIGHT_KEYS).toHaveLength(4);
    for (const item of HIGHLIGHT_KEYS) {
      expect(item.tags).toHaveLength(3);
      expect(item.titleKey).toContain('LANDING.HIGHLIGHTS.');
    }
  });

  it('should define 9 feature cards with branded icon keys', () => {
    expect(FEATURE_KEYS).toHaveLength(9);
    expect(FEATURE_KEYS[0].titleKey).toBe('LANDING.FEATURES.WATER_TITLE');
    expect(FEATURE_KEYS[0].icon).toBe('water');
  });

  it('should define 4 stat cards', () => {
    expect(STAT_KEYS).toHaveLength(4);
  });

  it('should define 3 interactive hero preview tabs for water, heating, and electricity', () => {
    expect(HERO_PREVIEW_DATA).toHaveLength(3);
    expect(HERO_PREVIEW_DATA.map((item) => item.id)).toEqual(['water', 'heating', 'electricity']);
    for (const preview of HERO_PREVIEW_DATA) {
      expect(preview.bars).toHaveLength(8);
      expect(preview.linePath).toContain('M 0');
      expect(preview.areaPath).toContain('Z');
    }
  });

  it('should define 3 unnumbered workflow steps with bespoke branded icons', () => {
    expect(HOW_STEPS).toHaveLength(3);
    expect(HOW_STEPS.map((s) => s.icon)).toEqual(['meter', 'entry', 'insights']);
  });
});
