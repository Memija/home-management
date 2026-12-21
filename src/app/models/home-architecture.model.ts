export type HomeArchitectureType = 'house' | 'apartment' | 'villa';

export type UtilityStageChannel = 'water' | 'heating' | 'electricity';

export interface HomeArchitectureOption {
  readonly id: HomeArchitectureType;
  readonly labelKey: string;
}

export const STAGE_AUTOPLAY_INTERVAL_MS = 4500;

export const HOME_ARCHITECTURE_OPTIONS: readonly HomeArchitectureOption[] = [
  { id: 'house', labelKey: 'LANDING.HOME_TYPE_HOUSE' },
  { id: 'apartment', labelKey: 'LANDING.HOME_TYPE_APARTMENT' },
  { id: 'villa', labelKey: 'LANDING.HOME_TYPE_VILLA' },
];

export const UTILITY_DEFAULT_HOME: Readonly<Record<UtilityStageChannel, HomeArchitectureType>> = {
  water: 'house',
  heating: 'apartment',
  electricity: 'villa',
};

export function getHomeArchitectureLabelKey(home: HomeArchitectureType): string {
  return (
    HOME_ARCHITECTURE_OPTIONS.find((option) => option.id === home)?.labelKey ??
    'LANDING.HOME_TYPE_HOUSE'
  );
}
