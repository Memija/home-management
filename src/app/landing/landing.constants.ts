import type { BrandIconName } from '../shared/brand-icon/brand-icon.component';

export type LandingPreviewUtility = 'water' | 'heating' | 'electricity';

export interface LandingHighlight {
  icon: BrandIconName;
  titleKey: string;
  descKey: string;
  tags: string[];
  themeClass: string;
}

export interface LandingFeature {
  icon: BrandIconName;
  titleKey: string;
  descKey: string;
  accentClass: string;
}

export interface LandingStat {
  value: string;
  labelKey: string;
}

export interface HowStep {
  id: string;
  iconClass: string;
  icon: BrandIconName;
  titleKey: string;
  descKey: string;
}

export interface HeroPreviewMetric {
  readonly id: LandingPreviewUtility;
  readonly labelKey: string;
  readonly titleKey: string;
  readonly icon: BrandIconName;
  readonly currentValue: string;
  readonly unit: string;
  readonly dailyAvg: string;
  readonly forecast30d: string;
  readonly deltaText: string;
  readonly trendKey: string;
  readonly linePath: string;
  readonly areaPath: string;
  readonly bars: readonly number[];
  readonly accentClass: string;
}

export const HERO_PREVIEW_DATA: readonly HeroPreviewMetric[] = [
  {
    id: 'water',
    labelKey: 'MENU.WATER',
    titleKey: 'DASHBOARD.WATER_TRACKER',
    icon: 'water',
    currentValue: '9,420',
    unit: 'L',
    dailyAvg: '314 L',
    forecast30d: '9,180 L',
    deltaText: '-6.4%',
    trendKey: 'PREDICTIONS.TREND_FALLING',
    linePath:
      'M 0 118 C 52 104, 88 92, 140 98 C 192 104, 228 74, 280 68 C 332 62, 372 78, 420 56 C 468 38, 512 46, 560 34',
    areaPath:
      'M 0 118 C 52 104, 88 92, 140 98 C 192 104, 228 74, 280 68 C 332 62, 372 78, 420 56 C 468 38, 512 46, 560 34 L 560 150 L 0 150 Z',
    bars: [68, 62, 74, 58, 64, 54, 51, 48],
    accentClass: 'preview--water',
  },
  {
    id: 'heating',
    labelKey: 'MENU.HEATING',
    titleKey: 'DASHBOARD.HEATING_TRACKER',
    icon: 'heating',
    currentValue: '412',
    unit: 'kWh',
    dailyAvg: '13.7 kWh',
    forecast30d: '385 kWh',
    deltaText: '-9.1%',
    trendKey: 'PREDICTIONS.TREND_FALLING',
    linePath:
      'M 0 42 C 56 54, 92 60, 140 72 C 196 86, 232 66, 280 82 C 332 98, 374 92, 420 104 C 468 114, 512 96, 560 108',
    areaPath:
      'M 0 42 C 56 54, 92 60, 140 72 C 196 86, 232 66, 280 82 C 332 98, 374 92, 420 104 C 468 114, 512 96, 560 108 L 560 150 L 0 150 Z',
    bars: [88, 82, 76, 68, 62, 54, 49, 44],
    accentClass: 'preview--heating',
  },
  {
    id: 'electricity',
    labelKey: 'MENU.ELECTRICITY',
    titleKey: 'DASHBOARD.ELECTRICITY_TRACKER',
    icon: 'electricity',
    currentValue: '248',
    unit: 'kWh',
    dailyAvg: '8.3 kWh',
    forecast30d: '244 kWh',
    deltaText: '-2.3%',
    trendKey: 'PREDICTIONS.TREND_STABLE',
    linePath:
      'M 0 88 C 52 80, 92 84, 140 74 C 192 64, 234 78, 280 70 C 332 62, 372 68, 420 58 C 468 50, 512 56, 560 48',
    areaPath:
      'M 0 88 C 52 80, 92 84, 140 74 C 192 64, 234 78, 280 70 C 332 62, 372 68, 420 58 C 468 50, 512 56, 560 48 L 560 150 L 0 150 Z',
    bars: [60, 58, 64, 55, 61, 57, 54, 53],
    accentClass: 'preview--electricity',
  },
];

export const HIGHLIGHT_KEYS: LandingHighlight[] = [
  {
    icon: 'local',
    titleKey: 'LANDING.HIGHLIGHTS.LOCAL_TITLE',
    descKey: 'LANDING.HIGHLIGHTS.LOCAL_DESC',
    tags: [
      'LANDING.HIGHLIGHTS.LOCAL_TAG_1',
      'LANDING.HIGHLIGHTS.LOCAL_TAG_2',
      'LANDING.HIGHLIGHTS.LOCAL_TAG_3',
    ],
    themeClass: 'highlight--local',
  },
  {
    icon: 'forecast',
    titleKey: 'LANDING.HIGHLIGHTS.PREDICT_TITLE',
    descKey: 'LANDING.HIGHLIGHTS.PREDICT_DESC',
    tags: [
      'LANDING.HIGHLIGHTS.PREDICT_TAG_1',
      'LANDING.HIGHLIGHTS.PREDICT_TAG_2',
      'LANDING.HIGHLIGHTS.PREDICT_TAG_3',
    ],
    themeClass: 'highlight--predict',
  },
  {
    icon: 'unified',
    titleKey: 'LANDING.HIGHLIGHTS.UNIFIED_TITLE',
    descKey: 'LANDING.HIGHLIGHTS.UNIFIED_DESC',
    tags: [
      'LANDING.HIGHLIGHTS.UNIFIED_TAG_1',
      'LANDING.HIGHLIGHTS.UNIFIED_TAG_2',
      'LANDING.HIGHLIGHTS.UNIFIED_TAG_3',
    ],
    themeClass: 'highlight--unified',
  },
  {
    icon: 'privacy',
    titleKey: 'LANDING.HIGHLIGHTS.PRIVACY_TITLE',
    descKey: 'LANDING.HIGHLIGHTS.PRIVACY_DESC',
    tags: [
      'LANDING.HIGHLIGHTS.PRIVACY_TAG_1',
      'LANDING.HIGHLIGHTS.PRIVACY_TAG_2',
      'LANDING.HIGHLIGHTS.PRIVACY_TAG_3',
    ],
    themeClass: 'highlight--privacy',
  },
];

export const FEATURE_KEYS: LandingFeature[] = [
  {
    icon: 'water',
    titleKey: 'LANDING.FEATURES.WATER_TITLE',
    descKey: 'LANDING.FEATURES.WATER_DESC',
    accentClass: 'accent--water',
  },
  {
    icon: 'heating',
    titleKey: 'LANDING.FEATURES.HEATING_TITLE',
    descKey: 'LANDING.FEATURES.HEATING_DESC',
    accentClass: 'accent--heating',
  },
  {
    icon: 'electricity',
    titleKey: 'LANDING.FEATURES.ELECTRICITY_TITLE',
    descKey: 'LANDING.FEATURES.ELECTRICITY_DESC',
    accentClass: 'accent--electricity',
  },
  {
    icon: 'family',
    titleKey: 'LANDING.FEATURES.FAMILY_TITLE',
    descKey: 'LANDING.FEATURES.FAMILY_DESC',
    accentClass: 'accent--teal',
  },
  {
    icon: 'analytics',
    titleKey: 'LANDING.FEATURES.ANALYTICS_TITLE',
    descKey: 'LANDING.FEATURES.ANALYTICS_DESC',
    accentClass: 'accent--water',
  },
  {
    icon: 'forecast',
    titleKey: 'LANDING.FEATURES.PREDICTIONS_TITLE',
    descKey: 'LANDING.FEATURES.PREDICTIONS_DESC',
    accentClass: 'accent--neutral',
  },
  {
    icon: 'benchmarks',
    titleKey: 'LANDING.FEATURES.COUNTRY_TITLE',
    descKey: 'LANDING.FEATURES.COUNTRY_DESC',
    accentClass: 'accent--teal',
  },
  {
    icon: 'cloud',
    titleKey: 'LANDING.FEATURES.CLOUD_TITLE',
    descKey: 'LANDING.FEATURES.CLOUD_DESC',
    accentClass: 'accent--water',
  },
  {
    icon: 'export',
    titleKey: 'LANDING.FEATURES.EXPORT_TITLE',
    descKey: 'LANDING.FEATURES.EXPORT_DESC',
    accentClass: 'accent--teal',
  },
];

export const STAT_KEYS: LandingStat[] = [
  { value: '100%', labelKey: 'LANDING.STATS.FREE' },
  { value: '3', labelKey: 'LANDING.STATS.TRACKERS' },
  { value: '∞', labelKey: 'LANDING.STATS.DATA_POINTS' },
  { value: '0', labelKey: 'LANDING.STATS.ADS' },
];

export const HOW_STEPS: HowStep[] = [
  {
    id: 'meter',
    iconClass: 'step-icon-1',
    icon: 'meter',
    titleKey: 'LANDING.HOW.STEP_1_TITLE',
    descKey: 'LANDING.HOW.STEP_1_DESC',
  },
  {
    id: 'entry',
    iconClass: 'step-icon-2',
    icon: 'entry',
    titleKey: 'LANDING.HOW.STEP_2_TITLE',
    descKey: 'LANDING.HOW.STEP_2_DESC',
  },
  {
    id: 'insights',
    iconClass: 'step-icon-3',
    icon: 'insights',
    titleKey: 'LANDING.HOW.STEP_3_TITLE',
    descKey: 'LANDING.HOW.STEP_3_DESC',
  },
];

export { FAQ_KEYS, type LandingFaqItem } from '../models/seo.model';
