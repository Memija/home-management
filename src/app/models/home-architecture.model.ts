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

export const HOME_ARCHITECTURE_ORDER: readonly HomeArchitectureType[] =
  HOME_ARCHITECTURE_OPTIONS.map((option) => option.id);

export const UTILITY_CHANNEL_ORDER: readonly UtilityStageChannel[] = [
  'water',
  'heating',
  'electricity',
];

export interface StageCycleState {
  readonly home: HomeArchitectureType;
  readonly utility: UtilityStageChannel;
}

/**
 * Advances a stage through water -> heating -> electricity within the active
 * dwelling, then steps house -> apartment -> villa -> house unless the
 * dwelling is manually locked.
 */
export function getNextStageCycleState(
  currentHome: HomeArchitectureType,
  currentUtility: UtilityStageChannel,
  isHomeLocked: boolean,
): StageCycleState {
  const utilityIdx = UTILITY_CHANNEL_ORDER.indexOf(currentUtility);
  const nextUtilityIdx = (utilityIdx + 1) % UTILITY_CHANNEL_ORDER.length;
  const nextUtility = UTILITY_CHANNEL_ORDER[nextUtilityIdx];

  if (nextUtilityIdx !== 0 || isHomeLocked) {
    return { home: currentHome, utility: nextUtility };
  }

  const homeIdx = HOME_ARCHITECTURE_ORDER.indexOf(currentHome);
  const nextHomeIdx = (homeIdx + 1) % HOME_ARCHITECTURE_ORDER.length;
  return {
    home: HOME_ARCHITECTURE_ORDER[nextHomeIdx],
    utility: nextUtility,
  };
}

export function getHomeArchitectureLabelKey(home: HomeArchitectureType): string {
  return (
    HOME_ARCHITECTURE_OPTIONS.find((option) => option.id === home)?.labelKey ??
    'LANDING.HOME_TYPE_HOUSE'
  );
}
