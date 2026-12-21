import { ArrowUpDown, Lock, Settings } from 'lucide-angular';
import { HelpStep } from '../help-modal/help-modal.component';
import { AutocompleteOption } from '../autocomplete-input/autocomplete-input.component';
import {
  HEATING_ROOM_SUGGESTION_KEYS,
  HeatingRoomConfig,
  PREDEFINED_ROOM_KEYS,
} from '../../services/heating-rooms.service';
import { normalizeSearchText } from '../../utils/search-text.utils';

export const MAX_HEATING_ROOM_NAME_LENGTH = 125;

export const HEATING_ROOMS_HELP_STEPS: readonly HelpStep[] = [
  {
    titleKey: 'HEATING.HELP.ROOM_MANAGEMENT_TITLE',
    descriptionKey: 'HEATING.HELP.ROOM_MANAGEMENT_DESC',
    icon: Settings,
  },
  {
    titleKey: 'HEATING.HELP.LOCKED_ROOMS_TITLE',
    descriptionKey: 'HEATING.HELP.LOCKED_ROOMS_DESC',
    icon: Lock,
  },
  {
    titleKey: 'HEATING.HELP.IMPORT_EXPORT_TITLE',
    descriptionKey: 'HEATING.HELP.IMPORT_EXPORT_DESC',
    icon: ArrowUpDown,
  },
];

export interface HeatingRoomViewState {
  readonly id: string;
  readonly name: string;
  readonly hasData: boolean;
  readonly isLocked: boolean;
  readonly error: string | null;
  readonly roomOptions: readonly AutocompleteOption[];
}

/**
 * Validates a heating room name and returns an i18n error key or null if valid.
 */
export function validateHeatingRoomName(name: string): string | null {
  if (!name || name.trim().length === 0) {
    return 'HEATING.ERROR_ROOM_NAME_REQUIRED';
  }
  if (name.length > MAX_HEATING_ROOM_NAME_LENGTH) {
    return 'HEATING.ERROR_ROOM_NAME_TOO_LONG';
  }
  if (!/[\p{L}\p{N}]/u.test(name)) {
    return 'HEATING.ERROR_ROOM_NAME_INVALID_CHARS';
  }
  return null;
}

/**
 * Builds localized autocomplete options for all heating room suggestions.
 */
export function buildLocalizedHeatingRoomOptions(
  translateFn: (key: string) => string,
): AutocompleteOption[] {
  return HEATING_ROOM_SUGGESTION_KEYS.map((key) => ({
    id: key,
    label: translateFn(key),
  }));
}

/**
 * Computes per-room UI state including validation, lock status, and filtered autocomplete options.
 */
export function buildHeatingRoomViewStates(
  rooms: readonly HeatingRoomConfig[],
  allRoomOptions: readonly AutocompleteOption[],
  roomsWithData: ReadonlySet<string>,
  unlockedRooms: ReadonlySet<string>,
): HeatingRoomViewState[] {
  const normalizedSearchNames = new Map<string, string>();
  for (const room of rooms) {
    const normalized = normalizeSearchText(room.name.trim());
    if (normalized) {
      normalizedSearchNames.set(room.id, normalized);
    }
  }

  return rooms.map((room) => {
    const hasRoomData = roomsWithData.has(room.id);
    const otherUsedNames = new Set<string>();
    for (const [otherId, normalized] of normalizedSearchNames.entries()) {
      if (otherId !== room.id) {
        otherUsedNames.add(normalized);
      }
    }

    return {
      id: room.id,
      name: room.name,
      hasData: hasRoomData,
      isLocked: hasRoomData && !unlockedRooms.has(room.id),
      error: validateHeatingRoomName(room.name),
      roomOptions: allRoomOptions.filter(
        (opt) => !otherUsedNames.has(normalizeSearchText(opt.label)),
      ),
    };
  });
}

/**
 * Creates the next heating room config with a unique ID and the next unused predefined name.
 */
export function createNextHeatingRoom(
  currentRooms: readonly HeatingRoomConfig[],
  translateFn: (key: string) => string,
): HeatingRoomConfig {
  const existingIds = new Set(currentRooms.map((r) => r.id));
  let newId: string;
  let counter = 1;
  do {
    newId = `room_${counter}`;
    counter++;
  } while (existingIds.has(newId));

  const usedTypes = new Set(currentRooms.map((r) => r.type).filter(Boolean));
  const usedNames = new Set(
    currentRooms.map((r) => normalizeSearchText(r.name.trim())).filter(Boolean),
  );
  const nextKey = PREDEFINED_ROOM_KEYS.find(
    (key) => !usedTypes.has(key) && !usedNames.has(normalizeSearchText(translateFn(key))),
  );

  return nextKey
    ? { id: newId, name: translateFn(nextKey), type: nextKey }
    : { id: newId, name: `Room ${currentRooms.length + 1}` };
}
