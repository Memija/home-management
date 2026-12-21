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
  TriangleAlert,
  Download,
  Upload,
  CircleQuestionMark,
  Droplet,
  Droplets,
  Check,
  X,
} from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { HelpModalComponent } from '../help-modal/help-modal.component';
import { ConfirmationModalComponent } from '../confirmation-modal/confirmation-modal.component';
import { DeleteConfirmationModalComponent } from '../delete-confirmation-modal/delete-confirmation-modal.component';
import { AutocompleteOption } from '../autocomplete-input/autocomplete-input.component';
import { WaterMeterCardComponent } from './water-meter-card/water-meter-card.component';
import {
  WATER_METERS_HELP_STEPS,
  WATER_METERS_QUICK_PRESETS,
  applySelectedLocationOption,
  buildLocalizedWaterLocationOptions,
  buildWaterMeterViewStates,
} from './water-meters-modal.utils';
import {
  MAX_WATER_METERS,
  WaterMeterConfig,
  WaterMeterMode,
  WaterMeterPreset,
  WaterMetersService,
} from '../../services/water-meters.service';
import { LanguageService } from '../../services/language.service';
import {
  MAX_WATER_METER_NAME_LENGTH,
  resolveWaterMeterDisplayName,
} from '../../utils/water-meters.utils';

@Component({
  selector: 'app-water-meters-modal',
  standalone: true,
  imports: [
    LucideAngularModule,
    TranslatePipe,
    HelpModalComponent,
    ConfirmationModalComponent,
    DeleteConfirmationModalComponent,
    WaterMeterCardComponent,
  ],
  templateUrl: './water-meters-modal.component.html',
  styleUrl: './water-meters-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaterMetersModalComponent {
  private readonly languageService = inject(LanguageService);
  private readonly metersService = inject(WaterMetersService);

  protected readonly PlusIcon = Plus;
  protected readonly TriangleAlertIcon = TriangleAlert;
  protected readonly DownloadIcon = Download;
  protected readonly UploadIcon = Upload;
  protected readonly HelpIcon = CircleQuestionMark;
  protected readonly DropletIcon = Droplet;
  protected readonly DropletsIcon = Droplets;
  protected readonly CheckIcon = Check;
  protected readonly XIcon = X;

  readonly MAX_NAME_LENGTH = MAX_WATER_METER_NAME_LENGTH;
  protected readonly quickPresets = WATER_METERS_QUICK_PRESETS;
  protected readonly helpSteps = [...WATER_METERS_HELP_STEPS];

  // Inputs
  readonly show = input<boolean>(false);

  readonly meters = input<WaterMeterConfig[], WaterMeterConfig[] | null | undefined>([], {
    transform: (val) => val || [],
  });

  readonly maxMeters = input<number>(MAX_WATER_METERS);

  readonly metersWithDataArray = input<string[], string[] | null | undefined>([], {
    transform: (val) => val || [],
  });

  // Outputs
  readonly save = output<WaterMeterConfig[]>();
  readonly cancelModal = output<void>();

  // Local editing state
  private readonly cachedMetersWithData = signal<Set<string>>(new Set());
  protected readonly editingMeters = signal<WaterMeterConfig[]>([]);
  protected readonly hasChanges = signal(false);
  protected readonly importError = signal<string | null>(null);
  protected readonly unlockedMeters = signal<Set<string>>(new Set());
  protected readonly pendingUnlockMeterId = signal<string | null>(null);
  protected readonly openDropdownMeterId = signal<string | null>(null);
  protected readonly showDiscardWarning = signal(false);
  protected readonly showHelpModal = signal(false);

  protected readonly canAddMeter = computed(() => this.editingMeters().length < this.maxMeters());

  protected readonly localizedLocationOptions = computed<readonly AutocompleteOption[]>(() => {
    this.languageService.currentLang();
    this.languageService.translationVersion?.();
    return buildLocalizedWaterLocationOptions((key) => this.languageService.translate(key));
  });

  protected readonly meterStates = computed(() =>
    buildWaterMeterViewStates(
      this.editingMeters(),
      this.localizedLocationOptions(),
      this.cachedMetersWithData(),
      this.unlockedMeters(),
    ),
  );

  protected readonly hasErrors = computed(() => this.meterStates().some((m) => m.error !== null));

  protected readonly maxMetersMessage = computed(() =>
    this.languageService.translate('WATER.METERS.MAX_REACHED', { max: this.maxMeters() }),
  );

  constructor() {
    effect(() => {
      if (this.show()) {
        this.onModalShow();
      }
    });
  }

  protected onModalShow(): void {
    this.cachedMetersWithData.set(new Set(this.metersWithDataArray()));
    this.editingMeters.set(
      this.meters().map((m) => ({
        ...m,
        name: resolveWaterMeterDisplayName(m, (key) => this.languageService.translate(key)),
      })),
    );
    this.hasChanges.set(false);
    this.importError.set(null);
    this.unlockedMeters.set(new Set());
    this.pendingUnlockMeterId.set(null);
    this.openDropdownMeterId.set(null);
    this.showDiscardWarning.set(false);
  }

  protected addMeter(): void {
    if (!this.canAddMeter()) return;

    const current = this.editingMeters();
    const preset = this.metersService.getNextPreset(current);
    if (preset) {
      this.addPresetMeter(preset);
      return;
    }

    const newId = this.metersService.generateNextId(current);
    const name = `${this.languageService.translate('WATER.METERS.DEFAULT_NAME')} ${current.length + 1}`;
    this.editingMeters.update((meters) => [...meters, { id: newId, name, mode: 'cold' }]);
    this.hasChanges.set(true);
    this.importError.set(null);
  }

  protected addPresetMeter(preset: WaterMeterPreset): void {
    if (!this.canAddMeter()) return;

    const current = this.editingMeters();
    const newId = this.metersService.generateNextId(current);
    const name = this.languageService.translate(preset.key);
    this.editingMeters.update((meters) => [
      ...meters,
      { id: newId, name, mode: preset.defaultMode, presetKey: preset.key },
    ]);
    this.hasChanges.set(true);
    this.importError.set(null);
  }

  protected removeMeter(id: string): void {
    this.editingMeters.update((meters) => meters.filter((m) => m.id !== id));
    if (this.openDropdownMeterId() === id) {
      this.openDropdownMeterId.set(null);
    }
    this.hasChanges.set(true);
    this.importError.set(null);
  }

  protected updateMeterName(id: string, name: string): void {
    this.editingMeters.update((meters) =>
      meters.map((m) => (m.id === id ? { id: m.id, name, mode: m.mode } : m)),
    );
    this.hasChanges.set(true);
  }

  protected onLocationOptionSelected(id: string, option: AutocompleteOption): void {
    const hasMeterData = this.cachedMetersWithData().has(id);
    this.editingMeters.update((meters) =>
      applySelectedLocationOption(meters, id, option, hasMeterData),
    );
    this.hasChanges.set(true);
  }

  protected openMeterDropdown(id: string): void {
    this.openDropdownMeterId.set(id);
  }

  protected closeMeterDropdown(id: string): void {
    if (this.openDropdownMeterId() === id) {
      this.openDropdownMeterId.set(null);
    }
  }

  protected updateMeterMode(id: string, mode: WaterMeterMode): void {
    this.editingMeters.update((meters) => meters.map((m) => (m.id === id ? { ...m, mode } : m)));
    this.hasChanges.set(true);
  }

  protected requestUnlock(id: string): void {
    this.pendingUnlockMeterId.set(id);
  }

  protected confirmUnlock(): void {
    const meterId = this.pendingUnlockMeterId();
    if (meterId) {
      this.unlockedMeters.update((set) => new Set(set).add(meterId));
    }
    this.pendingUnlockMeterId.set(null);
  }

  protected cancelUnlock(): void {
    this.pendingUnlockMeterId.set(null);
  }

  protected lockMeter(id: string): void {
    this.unlockedMeters.update((set) => {
      const next = new Set(set);
      next.delete(id);
      return next;
    });
  }

  protected onSave(): void {
    if (this.hasErrors()) return;
    this.save.emit(this.editingMeters().map((m) => ({ ...m, name: m.name.trim() })));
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
    this.metersService.exportMeters();
  }

  protected async importConfiguration(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;

    const result = await this.metersService.importMeters(file);
    if (result.success) {
      this.editingMeters.set(
        this.metersService.meters().map((m) => ({
          ...m,
          name: resolveWaterMeterDisplayName(m, (key) => this.languageService.translate(key)),
        })),
      );
      this.hasChanges.set(true);
      this.importError.set(null);
    } else {
      this.importError.set(result.error ?? 'Failed to import water meter settings');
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
