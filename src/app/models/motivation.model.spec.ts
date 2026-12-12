import { describe, expect, it } from 'vitest';
import {
  MIN_RECORDS_FOR_MOTIVATION,
  MOTIVATION_MESSAGE_POOL_SIZE,
  PREDICTIONS_SECTION_FRAGMENT,
} from './motivation.model';
import { MIN_RECORDS_FOR_PREDICTION } from './prediction.models';

describe('motivation.model', () => {
  it('should align minimum meter readings with Smart Predictions', () => {
    expect(MIN_RECORDS_FOR_MOTIVATION).toBe(MIN_RECORDS_FOR_PREDICTION);
    expect(MIN_RECORDS_FOR_MOTIVATION).toBeGreaterThanOrEqual(4);
  });

  it('should define positive message pool size and predictions anchor fragment', () => {
    expect(MOTIVATION_MESSAGE_POOL_SIZE).toBeGreaterThan(0);
    expect(PREDICTIONS_SECTION_FRAGMENT).toBe('predictions-section');
  });
});
