import { Injectable, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { STORAGE_SERVICE } from './storage.service';
import { FileStorageService } from './file-storage.service';
import { LanguageService } from './language.service';
import { ExcelService } from './excel.service';
import { PdfService } from './pdf.service';
import { ImportValidationService } from './import-validation.service';
import { NotificationService } from './notification.service';
import { HeatingRoomsService } from './heating-rooms.service';
import {
  DynamicHeatingRecord,
  filterZeroPlaceholders,
  isDynamicHeatingRecordAllZero,
  parseSafeDate,
} from '../models/records.model';
import { ConsumptionDataServiceContract } from '../shared/base-consumption.directive';

/**
 * Service for heating data management including CRUD, import/export operations.
 * Mirrors the pattern used in ConsumptionDataService for water.
 */
@Injectable({
  providedIn: 'root',
})
export class HeatingDataService implements ConsumptionDataServiceContract<DynamicHeatingRecord> {
  private readonly storage = inject(STORAGE_SERVICE);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fileStorage = inject(FileStorageService);
  private readonly languageService = inject(LanguageService);
  private readonly excelService = inject(ExcelService);
  private readonly pdfService = inject(PdfService);
  private readonly importValidationService = inject(ImportValidationService);
  private readonly notificationService = inject(NotificationService);
  private readonly roomsService = inject(HeatingRoomsService);

  // State signals
  private initialSyncLoaded = false;
  readonly records = signal<DynamicHeatingRecord[]>(this.getInitialRecords());
  readonly isInitialized = signal<boolean>(this.initialSyncLoaded);
  readonly isExporting = signal(false);
  readonly isImporting = signal(false);
  readonly pendingImportFile = signal<File | null>(null);
  readonly showImportConfirmModal = signal(false);

  // Error state signals
  readonly showErrorModal = signal(false);
  readonly errorTitle = signal('ERROR.TITLE');
  readonly errorMessage = signal('');
  readonly errorDetails = signal('');
  readonly errorInstructions = signal<string[]>([]);
  readonly errorType = signal<'error' | 'warning' | 'success'>('error');

  // Success state signals
  readonly showSuccessModal = signal(false);
  readonly successTitle = signal('HEATING.SUCCESS_TITLE');
  readonly successMessage = signal('HEATING.RECORD_SAVED');

  // Delete confirmation state signals
  readonly showDeleteModal = signal(false);
  readonly recordToDelete = signal<DynamicHeatingRecord | null>(null);
  readonly showDeleteAllModal = signal(false);
  readonly recordsToDelete = signal<DynamicHeatingRecord[]>([]);

  constructor() {
    if (this.initialSyncLoaded) {
      this.notificationService.setHeatingRecords(this.records());
    } else {
      queueMicrotask(() => {
        void this.loadData();
      });
    }
    this.storage.dataRefreshed$?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      void this.loadData();
    });
  }

  private getInitialRecords(): DynamicHeatingRecord[] {
    if (!this.storage || typeof this.storage.loadSync !== 'function') {
      return [];
    }
    this.initialSyncLoaded = true;
    const records = this.storage.loadSync<DynamicHeatingRecord[]>('heating_consumption_records');
    if (!records) return [];
    return records
      .map((r) => ({ ...r, date: parseSafeDate(r.date) }))
      .filter((r) => {
        return r.date instanceof Date && !Number.isNaN(r.date.getTime());
      });
  }

  /**
   * Load records from storage
   */
  async loadData(): Promise<void> {
    const records = await this.storage.load<DynamicHeatingRecord[]>('heating_consumption_records');
    const parsedRecords = (records || [])
      .map((r) => ({ ...r, date: parseSafeDate(r.date) }))
      .filter((r) => {
        return r.date instanceof Date && !Number.isNaN(r.date.getTime());
      });
    this.records.set(parsedRecords);
    this.isInitialized.set(true);
    this.notificationService.setHeatingRecords(this.records());
  }

  /**
   * Save a new or updated record
   */
  async saveRecord(
    newRecord: DynamicHeatingRecord,
    editingRecord: DynamicHeatingRecord | null,
  ): Promise<void> {
    if (editingRecord) {
      this.records.update((records) =>
        records.map((r) => (r.date.getTime() === editingRecord.date.getTime() ? newRecord : r)),
      );
    } else {
      this.records.update((records) => [...records, newRecord]);
    }
    await this.storage.save('heating_consumption_records', this.records());
    this.notificationService.setHeatingRecords(this.records());
    this.notificationService.resetMotivationDismissal?.('heating');
  }

  /**
   * Delete a single record
   */
  async deleteRecord(record: DynamicHeatingRecord): Promise<void> {
    this.records.update((records) =>
      records.filter((r) => r.date.getTime() !== record.date.getTime()),
    );
    await this.storage.save('heating_consumption_records', this.records());
    this.notificationService.setHeatingRecords(this.records());
  }

  /**
   * Delete multiple records
   */
  async deleteRecords(recordsToDelete: DynamicHeatingRecord[]): Promise<void> {
    const datesToDelete = new Set(recordsToDelete.map((r) => r.date.getTime()));
    this.records.update((records) => records.filter((r) => !datesToDelete.has(r.date.getTime())));
    await this.storage.save('heating_consumption_records', this.records());
    this.notificationService.setHeatingRecords(this.records());
  }

  confirmDelete(): void {
    const record = this.recordToDelete();
    if (record) {
      void this.deleteRecord(record);
    }
    this.showDeleteModal.set(false);
    this.recordToDelete.set(null);
  }

  confirmDeleteAll(): void {
    void this.deleteRecords(this.recordsToDelete());
    this.showDeleteAllModal.set(false);
    this.recordsToDelete.set([]);
  }

  // ===== EXPORT METHODS =====

  async exportData(): Promise<void> {
    this.isExporting.set(true);
    try {
      const records = await this.storage.exportRecords('heating_consumption_records');
      await Promise.resolve(this.fileStorage.exportToFile(records, 'heating-consumption.json'));
    } finally {
      this.isExporting.set(false);
    }
  }

  async exportToExcel(): Promise<void> {
    this.isExporting.set(true);
    try {
      await Promise.resolve(
        this.excelService.exportHeatingToExcel(this.records(), 'heating-consumption.xlsx'),
      );
    } catch (error) {
      console.error('Excel export error:', error);
      this.showError(
        this.languageService.translate('HEATING.EXCEL_IMPORT_ERROR_TITLE'),
        this.languageService.translate('HEATING.EXCEL_IMPORT_ERROR'),
      );
    } finally {
      this.isExporting.set(false);
    }
  }

  async exportToPdf(): Promise<void> {
    this.isExporting.set(true);
    try {
      const rooms = this.roomsService.rooms();
      const roomNames = rooms.map((r) => r.name);
      const roomIds = rooms.map((r) => r.id);
      await this.pdfService.exportHeatingToPdf(
        this.records(),
        roomNames,
        'heating-consumption.pdf',
        roomIds,
      );
    } catch (error) {
      console.error('PDF export error:', error);
    } finally {
      this.isExporting.set(false);
    }
  }

  // ===== IMPORT METHODS =====

  importData(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.pendingImportFile.set(file);
      this.showImportConfirmModal.set(true);
      input.value = '';
    }
  }

  async confirmImport(): Promise<void> {
    const file = this.pendingImportFile();
    if (!file) {
      this.cancelImport();
      return;
    }

    this.isImporting.set(true);
    try {
      const data = await this.fileStorage.importFromFile(file);

      const arrayError = this.importValidationService.validateDataArray(data);
      if (arrayError) {
        throw new Error(arrayError);
      }

      const expectedRoomIds = this.roomsService.rooms().map((r) => r.id);
      const result = this.importValidationService.validateHeatingJsonImport(
        data as unknown[],
        expectedRoomIds,
      );
      if (result.errors.length > 0) {
        throw new Error(result.errors.join('\n'));
      }

      const validDynamicRecords = result.validRecords as unknown as DynamicHeatingRecord[];
      const { filtered, skippedCount } = filterZeroPlaceholders(
        validDynamicRecords,
        isDynamicHeatingRecordAllZero,
      );

      await this.storage.importRecords('heating_consumption_records', filtered);
      await this.loadData();
      this.notificationService.resetMotivationDismissal?.('heating');

      if (skippedCount > 0) {
        const key =
          skippedCount === 1
            ? 'HEATING.IMPORT_PLACEHOLDER_SKIPPED_SINGULAR'
            : 'HEATING.IMPORT_PLACEHOLDER_SKIPPED_PLURAL';
        this.showWarning(
          this.languageService.translate('HOME.IMPORT_WARNING_TITLE'),
          this.languageService.translate(key).replace('{{count}}', skippedCount.toString()),
        );
      } else {
        this.showSuccess('IMPORT.SUCCESS_TITLE', 'IMPORT.JSON_SUCCESS');
      }
    } catch (error) {
      console.error('Error importing data:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      this.showError(
        this.languageService.translate('HEATING.JSON_IMPORT_ERROR_TITLE'),
        this.languageService.translate('HEATING.JSON_IMPORT_ERROR'),
        errorMsg,
        this.importValidationService.getJsonErrorInstructions(errorMsg),
      );
    } finally {
      this.isImporting.set(false);
      this.cancelImport();
    }
  }

  cancelImport(): void {
    this.showImportConfirmModal.set(false);
    this.pendingImportFile.set(null);
  }

  async importFromExcel(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.isImporting.set(true);
    try {
      const validExtensions = ['.xlsx', '.xls', '.csv'];
      const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
      if (!validExtensions.includes(fileExtension)) {
        const message = this.languageService
          .translate('ERROR.IMPORT_INVALID_EXCEL_FILE_TYPE')
          .replace('{{extension}}', fileExtension);
        throw new Error(message);
      }

      const { records, missingColumns } = await this.excelService.importHeatingFromExcel(file);
      const { filtered, skippedCount } = filterZeroPlaceholders(
        records,
        isDynamicHeatingRecordAllZero,
      );

      this.records.update((existing) => {
        const uniqueMap = new Map<number, DynamicHeatingRecord>();
        for (const r of existing) {
          uniqueMap.set(r.date.getTime(), r);
        }
        for (const r of filtered) {
          uniqueMap.set(r.date.getTime(), r);
        }
        return Array.from(uniqueMap.values()).sort((a, b) => a.date.getTime() - b.date.getTime());
      });

      await this.storage.save('heating_consumption_records', this.records());
      this.notificationService.setHeatingRecords(this.records());

      this.notificationService.resetMotivationDismissal?.('heating');
      const warnings: string[] = [];
      if (missingColumns.length > 0) {
        warnings.push(
          this.languageService.translate('HOME.MISSING_COLUMNS') + ': ' + missingColumns.join(', '),
        );
      }
      if (skippedCount > 0) {
        const key =
          skippedCount === 1
            ? 'HEATING.IMPORT_PLACEHOLDER_SKIPPED_SINGULAR'
            : 'HEATING.IMPORT_PLACEHOLDER_SKIPPED_PLURAL';
        warnings.push(
          this.languageService.translate(key).replace('{{count}}', skippedCount.toString()),
        );
      }

      if (warnings.length > 0) {
        this.showWarning(
          this.languageService.translate('HOME.IMPORT_WARNING_TITLE'),
          this.languageService.translate('HOME.IMPORT_WARNING_MESSAGE'),
          warnings.join('\n'),
        );
      } else {
        this.showSuccess('IMPORT.SUCCESS_TITLE', 'IMPORT.EXCEL_SUCCESS');
      }
    } catch (error) {
      console.error('Excel import error:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      this.showError(
        this.languageService.translate('HEATING.EXCEL_IMPORT_ERROR_TITLE'),
        this.languageService.translate('HEATING.EXCEL_IMPORT_ERROR'),
        errorMsg,
        this.importValidationService.getExcelErrorInstructions(errorMsg),
      );
    } finally {
      this.isImporting.set(false);
      input.value = '';
    }
  }

  // ===== MODAL HELPERS =====

  closeSuccessModal(): void {
    this.showSuccessModal.set(false);
  }

  closeErrorModal(): void {
    this.showErrorModal.set(false);
  }

  private showSuccess(titleKey: string, messageKey: string): void {
    this.successTitle.set(titleKey);
    this.successMessage.set(messageKey);
    this.showSuccessModal.set(true);
  }

  private showWarning(title: string, message: string, details = ''): void {
    this.errorType.set('warning');
    this.errorTitle.set(title);
    this.errorMessage.set(message);
    this.errorDetails.set(details);
    this.errorInstructions.set([]);
    this.showErrorModal.set(true);
  }

  private showError(
    title: string,
    message: string,
    details = '',
    instructions: string[] = [],
  ): void {
    this.errorType.set('error');
    this.errorTitle.set(title);
    this.errorMessage.set(message);
    this.errorDetails.set(details);
    this.errorInstructions.set(instructions);
    this.showErrorModal.set(true);
  }
}
