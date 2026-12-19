import { signal } from '@angular/core';
import { ExcelSettings } from '../../services/excel-settings.service';

export interface ExcelSettingsImportDeps {
  readonly importFromFile: <T>(file: File) => Promise<T>;
  readonly validateImportedSettings: (rawData: unknown) => ExcelSettings;
  readonly mapImportError: (err: unknown) => {
    message: string;
    details: string;
    instructions: string[];
  };
  readonly updateSettings: (settings: ExcelSettings) => void;
  readonly translate: (key: string) => string;
}

/**
 * Manages Excel settings JSON import confirmation, validation, error state, and success banner.
 */
export class ExcelSettingsImportState {
  readonly showSuccess = signal(false);
  readonly showConfirmModal = signal(false);
  readonly pendingFile = signal<File | null>(null);
  readonly showErrorModal = signal(false);
  readonly errorMessage = signal('');
  readonly errorDetails = signal('');
  readonly errorInstructions = signal<string[]>([]);

  selectFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.pendingFile.set(file);
      this.showConfirmModal.set(true);
      input.value = '';
    }
  }

  async confirmImport(deps: ExcelSettingsImportDeps): Promise<void> {
    const file = this.pendingFile();
    if (file) {
      if (!file.name.toLowerCase().endsWith('.json')) {
        this.errorMessage.set(deps.translate('SETTINGS.IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE'));
        this.errorInstructions.set([
          'SETTINGS.IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE_INSTRUCTION_1',
          'SETTINGS.IMPORT_EXCEL_SETTINGS_INVALID_FILE_TYPE_INSTRUCTION_2',
        ]);
        this.showErrorModal.set(true);
        this.showConfirmModal.set(false);
        this.pendingFile.set(null);
        return;
      }

      try {
        const rawData = await deps.importFromFile<unknown>(file);
        const settings = deps.validateImportedSettings(rawData);
        deps.updateSettings(settings);

        this.showSuccess.set(true);
        setTimeout(() => this.showSuccess.set(false), 3000);
      } catch (err: unknown) {
        console.error('Failed to import settings:', err);
        const { message, details, instructions } = deps.mapImportError(err);
        this.errorMessage.set(deps.translate(message));
        this.errorDetails.set(details);
        this.errorInstructions.set(instructions);
        this.showErrorModal.set(true);
      }
    }
    this.showConfirmModal.set(false);
    this.pendingFile.set(null);
  }

  cancelImport(): void {
    this.showConfirmModal.set(false);
    this.pendingFile.set(null);
  }

  closeErrorModal(): void {
    this.showErrorModal.set(false);
    this.errorMessage.set('');
    this.errorDetails.set('');
    this.errorInstructions.set([]);
  }
}
