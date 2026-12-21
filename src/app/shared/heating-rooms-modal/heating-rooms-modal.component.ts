import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  signal,
  computed,
  inject,
  effect,
} from '@angular/core';
import {
  LucideAngularModule,
  Plus,
  Settings,
  TriangleAlert,
  Download,
  Upload,
  CircleQuestionMark,
} from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { HelpModalComponent } from '../help-modal/help-modal.component';
import { ConfirmationModalComponent } from '../confirmation-modal/confirmation-modal.component';
import { DeleteConfirmationModalComponent } from '../delete-confirmation-modal/delete-confirmation-modal.component';
import { AutocompleteOption } from '../autocomplete-input/autocomplete-input.component';
import { HeatingRoomItemComponent } from './heating-room-item/heating-room-item.component';
import {
  HEATING_ROOMS_HELP_STEPS,
  MAX_HEATING_ROOM_NAME_LENGTH,
  buildHeatingRoomViewStates,
  buildLocalizedHeatingRoomOptions,
  createNextHeatingRoom,
  validateHeatingRoomName,
} from './heating-rooms-modal.utils';
import { HeatingRoomConfig, HeatingRoomsService } from '../../services/heating-rooms.service';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-heating-rooms-modal',
  standalone: true,
  imports: [
    LucideAngularModule,
    TranslatePipe,
    HelpModalComponent,
    ConfirmationModalComponent,
    DeleteConfirmationModalComponent,
    HeatingRoomItemComponent,
  ],
  templateUrl: './heating-rooms-modal.component.html',
  styleUrl: './heating-rooms-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeatingRoomsModalComponent {
  private readonly languageService = inject(LanguageService);
  private readonly roomsService = inject(HeatingRoomsService);

  protected readonly PlusIcon = Plus;
  protected readonly SettingsIcon = Settings;
  protected readonly TriangleAlertIcon = TriangleAlert;
  protected readonly DownloadIcon = Download;
  protected readonly UploadIcon = Upload;
  protected readonly HelpIcon = CircleQuestionMark;

  readonly MAX_ROOM_NAME_LENGTH = MAX_HEATING_ROOM_NAME_LENGTH;
  protected readonly helpSteps = [...HEATING_ROOMS_HELP_STEPS];

  // Inputs
  readonly show = input<boolean>(false);

  readonly rooms = input<HeatingRoomConfig[], HeatingRoomConfig[] | null | undefined>([], {
    transform: (val) => val || [],
  });

  readonly maxRooms = input<number>(10);

  readonly roomsWithDataArray = input<string[], string[] | null | undefined>([], {
    transform: (val) => val || [],
  });

  // Outputs
  readonly save = output<HeatingRoomConfig[]>();
  readonly cancelModal = output<void>();

  // Local editing state
  private readonly cachedRoomsWithData = signal<Set<string>>(new Set());
  protected readonly editingRooms = signal<HeatingRoomConfig[]>([]);
  protected readonly hasChanges = signal(false);
  protected readonly unlockedRooms = signal<Set<string>>(new Set());
  protected readonly pendingUnlockRoomId = signal<string | null>(null);
  protected readonly openDropdownRoomId = signal<string | null>(null);
  protected readonly showDiscardWarning = signal(false);
  protected readonly showHelpModal = signal(false);

  // Computed
  protected readonly canAddRoom = computed(() => this.editingRooms().length < this.maxRooms());
  protected readonly canRemoveRoom = computed(() => this.editingRooms().length > 0);

  protected readonly localizedRoomOptions = computed<readonly AutocompleteOption[]>(() => {
    this.languageService.currentLang();
    this.languageService.translationVersion?.();
    return buildLocalizedHeatingRoomOptions((key) => this.languageService.translate(key));
  });

  protected readonly roomStates = computed(() =>
    buildHeatingRoomViewStates(
      this.editingRooms(),
      this.localizedRoomOptions(),
      this.cachedRoomsWithData(),
      this.unlockedRooms(),
    ),
  );

  protected readonly hasErrors = computed(() => {
    const states = this.roomStates();
    return states.length === 0 || states.some((r) => r.error !== null);
  });

  protected readonly maxRoomsMessage = computed(() =>
    this.languageService.translate('HEATING.MAX_ROOMS_REACHED', { max: this.maxRooms() }),
  );

  constructor() {
    effect(() => {
      if (this.show()) {
        this.onModalShow();
      }
    });
  }

  protected isLocked(id: string): boolean {
    return this.cachedRoomsWithData().has(id) && !this.unlockedRooms().has(id);
  }

  protected hasData(id: string): boolean {
    return this.cachedRoomsWithData().has(id);
  }

  protected requestUnlock(id: string): void {
    this.pendingUnlockRoomId.set(id);
  }

  protected confirmUnlock(): void {
    const roomId = this.pendingUnlockRoomId();
    if (roomId) {
      this.unlockedRooms.update((set) => new Set(set).add(roomId));
    }
    this.pendingUnlockRoomId.set(null);
  }

  protected cancelUnlock(): void {
    this.pendingUnlockRoomId.set(null);
  }

  protected lockRoom(id: string): void {
    this.unlockedRooms.update((set) => {
      const next = new Set(set);
      next.delete(id);
      return next;
    });
  }

  protected onModalShow(): void {
    this.cachedRoomsWithData.set(new Set(this.roomsWithDataArray()));
    this.editingRooms.set(this.rooms().map((r) => ({ ...r })));
    this.hasChanges.set(false);
    this.unlockedRooms.set(new Set());
    this.pendingUnlockRoomId.set(null);
    this.openDropdownRoomId.set(null);
    this.showDiscardWarning.set(false);
  }

  protected addRoom(): void {
    if (!this.canAddRoom()) return;
    const newRoom = createNextHeatingRoom(this.editingRooms(), (key) =>
      this.languageService.translate(key),
    );
    this.editingRooms.update((rooms) => [...rooms, newRoom]);
    this.hasChanges.set(true);
  }

  protected removeRoom(id: string): void {
    if (!this.canRemoveRoom()) return;
    this.editingRooms.update((rooms) => rooms.filter((r) => r.id !== id));
    if (this.openDropdownRoomId() === id) {
      this.openDropdownRoomId.set(null);
    }
    this.hasChanges.set(true);
  }

  protected updateRoomName(id: string, name: string): void {
    this.editingRooms.update((rooms) => rooms.map((r) => (r.id === id ? { id: r.id, name } : r)));
    this.hasChanges.set(true);
  }

  protected onRoomOptionSelected(id: string, option: AutocompleteOption): void {
    this.editingRooms.update((rooms) =>
      rooms.map((r) => (r.id === id ? { ...r, name: option.label, type: option.id } : r)),
    );
    this.hasChanges.set(true);
  }

  protected openRoomDropdown(id: string): void {
    this.openDropdownRoomId.set(id);
  }

  protected closeRoomDropdown(id: string): void {
    if (this.openDropdownRoomId() === id) {
      this.openDropdownRoomId.set(null);
    }
  }

  protected getRoomError(name: string): string | null {
    return validateHeatingRoomName(name);
  }

  protected onSave(): void {
    if (this.hasErrors()) return;
    this.save.emit(this.editingRooms().map((r) => ({ ...r, name: r.name.trim() })));
  }

  protected onCancel(): void {
    if (this.hasChanges()) {
      this.showDiscardWarning.set(true);
    } else {
      this.cancelModal.emit();
    }
  }

  protected confirmDiscard(): void {
    this.showDiscardWarning.set(false);
    this.cancelModal.emit();
  }

  protected cancelDiscard(): void {
    this.showDiscardWarning.set(false);
  }

  protected exportConfiguration(): void {
    this.roomsService.exportRooms();
  }

  protected async importConfiguration(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;

    const result = await this.roomsService.importRooms(file);
    if (result.success) {
      this.editingRooms.set(this.roomsService.rooms().map((r) => ({ ...r })));
      this.hasChanges.set(true);
    } else {
      alert(result.error);
    }
    inputEl.value = '';
  }

  protected showHelp(): void {
    this.showHelpModal.set(true);
  }

  protected closeHelp(): void {
    this.showHelpModal.set(false);
  }
}
