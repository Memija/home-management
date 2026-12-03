/**
 * Shared types and constants for Consumption Motivation Messages.
 */
import { MIN_RECORDS_FOR_PREDICTION } from './prediction.models';

export type MotivationTrackerType = 'water' | 'heating' | 'electricity';

export type MotivationTrendState = 'saving' | 'stable' | 'spike';

export interface MotivationInsight {
  /** Which consumption tracker this insight belongs to */
  readonly tracker: MotivationTrackerType;
  /** Classified consumption trend state */
  readonly state: MotivationTrendState;
  /** Rounded percentage difference (always non-negative, matching Smart Predictions) */
  readonly changePercent: number;
  /** Daily consumption rate for the most recent reading interval */
  readonly latestDailyRate: number;
  /** Historical baseline daily consumption rate (earlier half average of active intervals) */
  readonly baselineDailyRate: number;
  /** Unit of measurement ('L' or 'kWh') */
  readonly unit: string;
  /** Translation key for the short title / notification heading */
  readonly titleKey: string;
  /** Translation key for the active motivational message */
  readonly messageKey: string;
  /** Interpolation parameters for messageKey ({{percent}}) */
  readonly messageParams: Record<string, string | number>;
  /** YYYY-MM-DD key of the most recent reading */
  readonly latestDateIso: string;
  /** Current 0-based index in the message pool */
  readonly tipIndex: number;
}

/** Minimum number of meter readings required to evaluate a consumption trend (aligned with Smart Predictions) */
export const MIN_RECORDS_FOR_MOTIVATION = MIN_RECORDS_FOR_PREDICTION;

/** Number of distinct motivational tips available per tracker and trend state */
export const MOTIVATION_MESSAGE_POOL_SIZE = 10;

/** DOM anchor ID of the Smart Predictions and trend insight section on tracker pages */
export const PREDICTIONS_SECTION_FRAGMENT = 'predictions-section';
