import { describe, expect, it } from 'vitest';
import { DynamicHeatingRecord } from '../models/records.model';
import { applyHeatingRoomOffsets, detectHeatingRoomSpikes } from './heating-spike.utils';

describe('heating-spike.utils', () => {
  describe('detectHeatingRoomSpikes', () => {
    it('should return empty array when fewer than 2 valid records exist', () => {
      expect(detectHeatingRoomSpikes([{ date: new Date('2025-01-01'), rooms: { a: 10 } }])).toEqual(
        [],
      );
    });

    it('should detect new room spikes both with and without existing room baselines', () => {
      const withBaseline: DynamicHeatingRecord[] = [
        { date: new Date('2025-01-01'), rooms: { living: 100, newRoom: 0 } },
        { date: new Date('2025-02-01'), rooms: { living: 110, newRoom: 200 } }, // avgOtherDelta = 10, newRoom delta = 200 (> 50 and > 10*5)
      ];
      expect(detectHeatingRoomSpikes(withBaseline)).toEqual([
        { date: '2025-02-01', roomId: 'newRoom', value: 200, averageDelta: 10 },
      ]);

      const withoutBaseline: DynamicHeatingRecord[] = [
        { date: new Date('2025-01-01'), rooms: { newRoom: 0 } },
        { date: new Date('2025-02-01'), rooms: { newRoom: 150 } }, // otherDeltasCount = 0, delta = 150 (> 100)
      ];
      expect(detectHeatingRoomSpikes(withoutBaseline)).toEqual([
        { date: '2025-02-01', roomId: 'newRoom', value: 150, averageDelta: 0 },
      ]);
    });
  });

  describe('applyHeatingRoomOffsets', () => {
    it('should return original records when fewer than 2 records or no ignored spikes', () => {
      const records: DynamicHeatingRecord[] = [
        { date: new Date('2025-01-01'), rooms: { living: 10 } },
      ];
      expect(applyHeatingRoomOffsets(records, [{ date: '2025-02-01', roomId: 'living' }])).toBe(
        records,
      );
      expect(
        applyHeatingRoomOffsets(
          [...records, { date: new Date('2025-02-01'), rooms: { living: 20 } }],
          [],
        ),
      ).toHaveLength(2);
    });

    it('should subtract spike offsets and reset offset if subsequent reading drops below offset', () => {
      const records: DynamicHeatingRecord[] = [
        { date: new Date('2025-01-01'), rooms: { living: 100, attic: 0 } },
        { date: new Date('2025-02-01'), rooms: { living: 120, attic: 500 } }, // spike on attic -> offset = 500
        { date: new Date('2025-03-01'), rooms: { living: 140, attic: 530 } }, // 530 - 500 = 30
        { date: new Date('2025-04-01'), rooms: { living: 160, attic: 15 } }, // rawVal (15) < offset (500) -> resets offset to 0
      ];

      const adjusted = applyHeatingRoomOffsets(records, [{ date: '2025-02-01', roomId: 'attic' }]);
      expect(adjusted[1].rooms['attic']).toBe(0);
      expect(adjusted[2].rooms['attic']).toBe(30);
      expect(adjusted[3].rooms['attic']).toBe(15);
    });
  });
});
