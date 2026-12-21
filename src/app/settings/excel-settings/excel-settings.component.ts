import {
  Component,
  DestroyRef,
  inject,
  computed,
  signal,
  effect,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  HostListener,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideAngularModule,
  ChevronDown,
  ChevronUp,
  CircleQuestionMark,
  Download,
  Upload,
  Pencil,
  TriangleAlert,
} from 'lucide-angular';
import { ExcelSettingsService } from '../../services/excel-settings.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { LanguageService } from '../../services/language.service';
import { LocalStorageService } from '../../services/local-storage.service';
import { STORAGE_SERVICE } from '../../services/storage.service';
import { parseStoredBoolean, saveSyncedPreference } from '../../utils/storage-sync.utils';
import { FileStorageService } from '../../services/file-storage.service';
import { HelpModalComponent } from '../../shared/help-modal/help-modal.component';
import { ConfirmationModalComponent } from '../../shared/confirmation-modal/confirmation-modal.component';
import { ErrorModalComponent } from '../../shared/error-modal/error-modal.component';
import { ExcelValidationService } from '../../services/excel-validation.service';
import { ExcelImportService } from '../../services/excel-import.service';
import { DeleteConfirmationModalComponent } from '../../shared/delete-confirmation-modal/delete-confirmation-modal.component';
import { HeatingRoomsService } from '../../services/heating-rooms.service';
import { WaterMetersService } from '../../services/water-meters.service';
import { NavigationGuardState } from '../../utils/navigation-guard.utils';
import { ExcelEditModalComponent } from './excel-edit-modal/excel-edit-modal.component';
import { ExcelSettingsImportState } from './excel-settings-import.utils';
import { ExcelSettingsFormState } from './excel-settings-form.state';
import { EXCEL_HELP_STEPS } from './excel-settings.utils';

@Component({
  selector: 'app-excel-settings',
  standalone: true,
  imports: [
    TranslatePipe,
    LucideAngularModule,
    HelpModalComponent,
    ConfirmationModalComponent,
    DeleteConfirmationModalComponent,
    ErrorModalComponent,
    ExcelEditModalComponent,
  ],
  templateUrl: './excel-settings.component.html',
  styleUrl: './excel-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExcelSettingsComponent {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly storageService = inject(STORAGE_SERVICE, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private readonly fileStorage = inject(FileStorageService);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly validationService = inject(ExcelValidationService);
  private readonly importService = inject(ExcelImportService);
  protected readonly excelSettingsService = inject(ExcelSettingsService);
  protected readonly languageService = inject(LanguageService);
  protected readonly heatingRoomsService = inject(HeatingRoomsService);
  protected readonly waterMetersService = inject(WaterMetersService);

  protected readonly ChevronDownIcon = ChevronDown;
  protected readonly ChevronUpIcon = ChevronUp;
  protected readonly HelpIcon = CircleQuestionMark;
  protected readonly ExportIcon = Download;
  protected readonly ImportIcon = Upload;
  protected readonly EditIcon = Pencil;
  protected readonly TriangleAlertIcon = TriangleAlert;

  protected readonly helpSteps = [...EXCEL_HELP_STEPS];
  protected readonly showHelpModal = signal(false);
  protected readonly showModal = signal(false);
  protected readonly showSaveSuccess = signal(false);
  protected readonly validationError = signal('');
  protected readonly isPreviewCollapsed = signal(false);

  private readonly importState = new ExcelSettingsImportState();
  protected readonly showImportSuccess = this.importState.showSuccess;
  protected readonly showImportConfirmModal = this.importState.showConfirmModal;
  protected readonly pendingImportFile = this.importState.pendingFile;
  protected readonly showImportErrorModal = this.importState.showErrorModal;
  protected readonly importErrorMessage = this.importState.errorMessage;
  protected readonly importErrorDetails = this.importState.errorDetails;
  protected readonly importErrorInstructions = this.importState.errorInstructions;

  private readonly navGuard = new NavigationGuardState();
  protected readonly showUnsavedChangesModal = this.navGuard.showModal;
  protected readonly pendingNavigation = this.navGuard.pendingNavigation;

  protected readonly formState = new ExcelSettingsFormState({
    getRooms: () => this.heatingRoomsService.rooms(),
    getWaterMeters: () => this.waterMetersService.meters(),
    getWaterMeterDisplayName: (m) => this.waterMetersService.getMeterDisplayName(m),
    getCurrentLang: () => this.languageService.currentLang(),
    getTranslationVersion: () => this.languageService.translationVersion?.(),
    translate: (key, params) => this.languageService.translate(key, params),
    getValidationError: (val) => this.validationService.getValidationError(val),
    validateMappings: (w, h) => this.validationService.validateMappings(w, h),
    isDuplicate: (val, cols) => this.validationService.isDuplicate(val, cols),
  });

  protected readonly enabled = this.formState.enabled;
  protected readonly waterDateCol = this.formState.waterDateCol;
  protected readonly waterKitchenWarmCol = this.formState.waterKitchenWarmCol;
  protected readonly waterKitchenColdCol = this.formState.waterKitchenColdCol;
  protected readonly waterBathroomWarmCol = this.formState.waterBathroomWarmCol;
  protected readonly waterBathroomColdCol = this.formState.waterBathroomColdCol;
  protected readonly heatingDateCol = this.formState.heatingDateCol;
  protected readonly electricityDateCol = this.formState.electricityDateCol;
  protected readonly electricityValueCol = this.formState.electricityValueCol;
  protected readonly heatingRoomCols = this.formState.heatingRoomCols;
  protected readonly waterColumns = this.formState.waterColumns;
  protected readonly heatingColumns = this.formState.heatingColumns;
  protected readonly electricityColumns = this.formState.electricityColumns;
  protected readonly isFormValid = this.formState.isFormValid;
  protected readonly heatingRoomCount = computed(() => this.heatingRoomsService.rooms().length);

  public readonly hasUnsavedChanges = computed(() => {
    if (!this.showModal()) return false;
    return this.formState.hasChanges(this.excelSettingsService.settings());
  });

  constructor() {
    effect(() => {
      const settings = this.excelSettingsService.settings();
      this.waterMetersService.meters();
      this.enabled.set(settings.enabled);
      this.formState.syncFromSettings(settings);
      this.cdr.markForCheck();
    });

    this.loadPreviewCollapsedState(true);
    this.storageService?.dataRefreshed$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadPreviewCollapsedState(false));
  }

  private loadPreviewCollapsedState(writeDefaultIfMissing: boolean): void {
    const saved = this.localStorageService.getPreference('excel_preview_is_collapsed');
    const parsed = parseStoredBoolean(saved);
    if (parsed !== null) {
      this.isPreviewCollapsed.set(parsed);
    } else if (writeDefaultIfMissing) {
      this.localStorageService.setPreference('excel_preview_is_collapsed', 'false');
    }
  }

  protected updateRoomCol(roomId: string, value: string): void {
    this.formState.updateRoomCol(roomId, value);
  }

  protected getRoomCol(roomId: string): string {
    return this.formState.getRoomCol(roomId);
  }

  protected isDuplicateWater(value: string): boolean {
    return this.formState.isDuplicateWater(value);
  }

  protected isDuplicateHeating(value: string): boolean {
    return this.formState.isDuplicateHeating(value);
  }

  protected isDuplicateElectricity(value: string): boolean {
    return this.formState.isDuplicateElectricity(value);
  }

  protected togglePreview(): void {
    this.isPreviewCollapsed.update((val) => !val);
    saveSyncedPreference(
      'excel_preview_is_collapsed',
      this.isPreviewCollapsed(),
      this.localStorageService,
      this.storageService,
    );
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): string | undefined {
    if (event.defaultPrevented) return undefined;
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
      return '';
    }
    return undefined;
  }

  protected onEnabledChange(event?: Event): void {
    if (event) {
      this.enabled.set((event.target as HTMLInputElement).checked);
    }
    const current = this.excelSettingsService.settings();
    this.excelSettingsService.updateSettings({ ...current, enabled: this.enabled() });
  }

  protected openModal(): void {
    this.showModal.set(true);
    this.validationError.set('');
  }

  protected closeModal(): void {
    if (this.hasUnsavedChanges()) {
      this.triggerNavigationWarning(() => this.performCloseModal());
    } else {
      this.performCloseModal();
    }
  }

  private performCloseModal(): void {
    this.formState.syncFromSettings(this.excelSettingsService.settings());
    this.showModal.set(false);
    this.showSaveSuccess.set(false);
    this.validationError.set('');
  }

  public triggerNavigationWarning(onLeave: () => void): boolean {
    return this.navGuard.triggerWarning(this.hasUnsavedChanges(), onLeave);
  }

  confirmLeaveWithoutSaving(): void {
    this.navGuard.confirmLeave();
  }

  stayAndSave(): void {
    this.navGuard.stay();
  }

  protected saveSettings(): void {
    const validation = this.validationService.validateMappings(
      this.waterColumns(),
      this.heatingColumns(),
    );
    if (!validation.isValid) {
      this.validationError.set(
        this.languageService.translate(validation.errorKey || 'EXCEL.VALIDATION_FORM_INVALID'),
      );
      return;
    }

    this.excelSettingsService.updateSettings(this.formState.buildSettingsPayload());
    this.validationError.set('');
    this.showSaveSuccess.set(true);
    setTimeout(() => this.showSaveSuccess.set(false), 3000);
    setTimeout(() => {
      this.showSaveSuccess.set(false);
      this.showModal.set(false);
    }, 2000);
  }

  protected resetDefaults(): void {
    this.excelSettingsService.resetToDefaults();
    this.validationError.set('');
  }

  protected async exportSettings(): Promise<void> {
    try {
      await this.fileStorage.exportData(
        this.excelSettingsService.settings(),
        'excel-settings.json',
      );
    } catch (error) {
      console.error('Failed to export settings:', error);
    }
  }

  protected importSettings(event: Event): void {
    this.importState.selectFile(event);
  }

  protected async confirmImportSettings(): Promise<void> {
    await this.importState.confirmImport({
      importFromFile: (file) => this.fileStorage.importFromFile(file),
      validateImportedSettings: (raw) => this.importService.validateImportedSettings(raw),
      mapImportError: (err) => this.importService.mapImportError(err),
      updateSettings: (settings) => this.excelSettingsService.updateSettings(settings),
      translate: (key) => this.languageService.translate(key),
    });
  }

  protected cancelImportSettings(): void {
    this.importState.cancelImport();
  }

  protected closeImportErrorModal(): void {
    this.importState.closeErrorModal();
  }
}
