import { DynamicHeatingRecord, getIsoDateKey } from '../models/records.model';
import { filterValidDateRecords } from './chart-calculation.utils';

export interface HeatingRoomSpike {
  date: string;
  roomId: string;
  value: number;
  averageDelta: number;
}

/**
 * Detect potential "new room" spikes (jump from 0 to high value).
 */
export function detectHeatingRoomSpikes(records: DynamicHeatingRecord[]): HeatingRoomSpike[] {
  const validRecords = filterValidDateRecords(records);
  if (validRecords.length < 2) return [];

  const spikes: HeatingRoomSpike[] = [];

  for (let i = 1; i < validRecords.length; i++) {
    collectRecordHeatingSpikes(validRecords[i - 1], validRecords[i], spikes);
  }
  return spikes;
}

function calculateAverageExistingRoomDelta(
  prevRooms: Record<string, number>,
  currRooms: Record<string, number>,
  roomIds: string[],
): { avgOtherDelta: number; hasOtherRooms: boolean } {
  let otherDeltasSum = 0;
  let otherDeltasCount = 0;

  for (const rId of roomIds) {
    const pVal = prevRooms[rId] || 0;
    if (pVal > 0) {
      const cVal = currRooms[rId] || 0;
      otherDeltasSum += Math.max(0, cVal - pVal);
      otherDeltasCount++;
    }
  }

  return {
    avgOtherDelta: otherDeltasCount > 0 ? otherDeltasSum / otherDeltasCount : 0,
    hasOtherRooms: otherDeltasCount > 0,
  };
}

function isNewRoomSpike(
  prevVal: number,
  currVal: number,
  avgOtherDelta: number,
  hasOtherRooms: boolean,
): boolean {
  if (prevVal !== 0 || currVal <= 50) return false;
  const threshold = hasOtherRooms ? avgOtherDelta * 5 : 100;
  return currVal > threshold;
}

function collectRecordHeatingSpikes(
  prevRecord: DynamicHeatingRecord,
  currRecord: DynamicHeatingRecord,
  spikes: HeatingRoomSpike[],
): void {
  const roomIds = Object.keys(currRecord.rooms);
  const { avgOtherDelta, hasOtherRooms } = calculateAverageExistingRoomDelta(
    prevRecord.rooms,
    currRecord.rooms,
    roomIds,
  );
  let currRecordDateStr: string | null = null;

  for (const rId of roomIds) {
    const pVal = prevRecord.rooms[rId] || 0;
    const cVal = currRecord.rooms[rId] || 0;
    if (isNewRoomSpike(pVal, cVal, avgOtherDelta, hasOtherRooms)) {
      currRecordDateStr ??= getIsoDateKey(currRecord.date);
      spikes.push({
        date: currRecordDateStr,
        roomId: rId,
        value: cVal,
        averageDelta: avgOtherDelta,
      });
    }
  }
}

/**
 * Adjust heating records for new room spikes by applying offsets.
 */
export function applyHeatingRoomOffsets(
  records: DynamicHeatingRecord[],
  ignoredSpikes: { date: string; roomId: string }[],
): DynamicHeatingRecord[] {
  const validRecords = filterValidDateRecords(records);
  if (validRecords.length < 2 || ignoredSpikes.length === 0) return records;

  const spikeSet = new Set(ignoredSpikes.map((s) => `${s.date}:${s.roomId}`));
  const adjustedRecords: DynamicHeatingRecord[] = [];
  const roomOffsets: Record<string, number> = {};

  for (let i = 0; i < validRecords.length; i++) {
    const record = validRecords[i];
    const recordDate = i > 0 ? getIsoDateKey(record.date) : '';
    adjustedRecords.push({
      ...record,
      rooms: adjustRecordRoomsForSpikes(record.rooms, recordDate, spikeSet, roomOffsets),
    });
  }

  return adjustedRecords;
}

function adjustRecordRoomsForSpikes(
  rooms: Record<string, number>,
  recordDate: string,
  spikeSet: Set<string>,
  roomOffsets: Record<string, number>,
): Record<string, number> {
  const newRooms: Record<string, number> = {};

  for (const roomId of Object.keys(rooms)) {
    const rawVal = rooms[roomId] || 0;

    if (recordDate && spikeSet.has(`${recordDate}:${roomId}`)) {
      roomOffsets[roomId] = (roomOffsets[roomId] || 0) + rawVal;
    }

    let offset = roomOffsets[roomId] || 0;
    if (rawVal < offset) {
      offset = 0;
      roomOffsets[roomId] = 0;
    }

    newRooms[roomId] = Math.max(0, rawVal - offset);
  }

  return newRooms;
}
