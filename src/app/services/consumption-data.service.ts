import { Injectable, signal, inject, computed, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ConsumptionRecord,
  mergeRecords,
  filterZeroPlaceholders,
  isWaterRecordAllZero,
  parseSafeDate,
  getDateKey,
} from '../models/records.model';
import { STORAGE_SERVICE } from './storage.service';
import { FileStorageService } from './file-storage.service';
import { ExcelService } from './excel.service';
import { PdfService } from './pdf.service';
import { ImportValidationService } from './import-validation.service';
import { LanguageService } from './language.service';
import { HouseholdService } from './household.service';
import { NotificationService } from './notification.service';
import { WaterMetersService } from './water-meters.service';

@Injectable({
  providedIn: 'root',
})
export class ConsumptionDataService {
  private readonly storage = inject(STORAGE_SERVICE);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fileStorage = inject(FileStorageService);
  private readonly excelService = inject(ExcelService);
  private readonly pdfService = inject(PdfService);
  private readonly importValidationService = inject(ImportValidationService);
  private readonly languageService = inject(LanguageService);
  private readonly householdService = inject(HouseholdService);
  private readonly notificationService = inject(NotificationService);
  private readonly waterMetersService = inject(WaterMetersService);

  // Main State
  private initialSyncLoaded = false;
  readonly records = signal<ConsumptionRecord[]>(this.getInitialRecords());

  // Filter State
  readonly filterState = signal<{
    year: number | null;
    month: number | null;
    startDate: string | null;
    endDate: string | null;
  }>({
    year: null,
    month: null,
    startDate: null,
    endDate: null,
  });

  readonly filteredRecords = computed(() => {
    const filter = this.filterState();
    const records = this.records();

    if (!filter.year && filter.month === null && !filter.startDate && !filter.endDate) {
      return records;
    }

    return records.filter((r) => !this.isRecordOutsideFilter(r, filter));
  });

  readonly isFilterActive = computed(() => {
    const { year, month, startDate, endDate } = this.filterState();
    return year !== null || month !== null || startDate !== null || endDate !== null;
  });

  // Import/Export Signals
  readonly isExporting = signal(false);
  readonly isImporting = signal(false);
  readonly showImportConfirmModal = signal(false);
  readonly pendingImportFile = signal<File | null>(null);
  readonly showFilterWarningModal = signal(false);

  // Unified Import State
  readonly pendingImportRecords = signal<ConsumptionRecord[]>([]);
  readonly pendingImportWarnings = signal<string[]>([]);
  readonly pendingImportSuccessKey = signal<string>('');

  // UI Signals
  readonly showSuccessModal = signal(false);
  readonly successTitle = signal('HOME.SUCCESS_TITLE');
  readonly successMessage = signal('HOME.RECORD_SAVED');
  readonly showErrorModal = signal(false);
  readonly errorTitle = signal('ERROR.TITLE');
  readonly errorMessage = signal('');
  readonly errorDetails = signal('');
  readonly errorInstructions = signal<string[]>([]);
  readonly errorType = signal<'error' | 'warning'>('error');

  readonly showDeleteModal = signal(false);
  readonly showDeleteAllModal = signal(false);
  readonly recordToDelete = signal<ConsumptionRecord | null>(null);
  readonly recordsToDelete = signal<ConsumptionRecord[]>([]);

  readonly maxDate = new Date().toISOString().split('T')[0];

  constructor() {
    if (this.initialSyncLoaded) {
      this.notificationService.setWaterRecords(this.records());
    } else {
      queueMicrotask(() => {
        void this.loadData();
      });
    }
    this.storage.dataRefreshed$
      ?.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.loadData());
  }

  private getInitialRecords(): ConsumptionRecord[] {
    if (!this.storage || typeof this.storage.loadSync !== 'function') {
      return [];
    }
    this.initialSyncLoaded = true;
    const data = this.storage.loadSync<ConsumptionRecord[]>('water_consumption_records');
    if (!data) return [];
    return data
      .map((r) => ({ ...r, date: parseSafeDate(r.date) }))
      .filter((r) => !Number.isNaN(r.date.getTime()));
  }

  async loadData() {
    // using load<T> instead of getRecords
    const data = await this.storage.load<ConsumptionRecord[]>('water_consumption_records');
    const parsedData = (data || [])
      .map((r) => ({ ...r, date: parseSafeDate(r.date) }))
      .filter((r) => !Number.isNaN(r.date.getTime()));
    this.records.set(parsedData);
    // Sync with notification service for due/overdue reminders
    this.notificationService.setWaterRecords(this.records());
  }

  // --- Filter Helpers ---
  updateFilterState(newState: {
    year: number | null;
    month: number | null;
    startDate: string | null;
    endDate: string | null;
  }) {
    this.filterState.set(newState);
  }

  private getFilterSuffix(): string {
    const { year, month, startDate, endDate } = this.filterState();
    let suffix = '';

    if (year) suffix += `_${year}`;
    if (month !== null) suffix += `_${month + 1}`;
    if (startDate) suffix += `_from_${startDate}`;
    if (endDate) suffix += `_to_${endDate}`;

    return suffix;
  }

  private isRecordOutsideFilter(
    record: ConsumptionRecord,
    filter: {
      year: number | null;
      month: number | null;
      startDate: string | null;
      endDate: string | null;
    },
  ): boolean {
    const { year, month, startDate, endDate } = filter;
    const rDate = parseSafeDate(record.date);

    if (year && rDate.getFullYear() !== year) return true;
    if (month !== null && rDate.getMonth() !== month) return true;

    if (startDate || endDate) {
      const recordDateStr = getDateKey(rDate);
      if (startDate && recordDateStr < startDate) return true;
      if (endDate && recordDateStr > endDate) return true;
    }

    return false;
  }

  private countRecordsOutsideFilter(records: ConsumptionRecord[]): number {
    const filter = this.filterState();
    return records.filter((r) => this.isRecordOutsideFilter(r, filter)).length;
  }

  // --- CRUD Operations ---
  async saveRecord(newRecord: ConsumptionRecord) {
    const newRecordDate = parseSafeDate(newRecord.date);
    if (Number.isNaN(newRecordDate.getTime())) return;

    const newRecordIso = getDateKey(newRecordDate);

    const existingRecordIndex = this.records().findIndex((r) => {
      const d = r.date instanceof Date ? r.date : parseSafeDate(r.date);
      return !Number.isNaN(d.getTime()) && getDateKey(d) === newRecordIso;
    });

    const normalizedRecord: ConsumptionRecord =
      newRecord.date instanceof Date ? newRecord : { ...newRecord, date: newRecordDate };

    this.records.update((records) => {
      const updated = [...records];
      if (existingRecordIndex !== -1) {
        updated[existingRecordIndex] = normalizedRecord;
      } else {
        updated.push(normalizedRecord);
      }
      return updated.sort(
        (a, b) =>
          (a.date instanceof Date ? a.date.getTime() : parseSafeDate(a.date).getTime()) -
          (b.date instanceof Date ? b.date.getTime() : parseSafeDate(b.date).getTime()),
      );
    });

    await this.storage.save('water_consumption_records', this.records());
    // Update notification service with new records
    // Update notification service with new records
    this.notificationService.setWaterRecords(this.records());

    this.notificationService.resetMotivationDismissal?.('water');

    this.successTitle.set('HOME.SUCCESS_TITLE');
    this.successMessage.set('HOME.RECORD_SAVED');
    this.showSuccessModal.set(true);
  }

  confirmDelete() {
    const record = this.recordToDelete();
    if (record) {
      const targetTime = parseSafeDate(record.date).getTime();
      this.records.update((records) =>
        records.filter((r) => parseSafeDate(r.date).getTime() !== targetTime),
      );
      void this.storage.save('water_consumption_records', this.records());
      // Update notification service
      this.notificationService.setWaterRecords(this.records());
    }
    this.showDeleteModal.set(false);
    this.recordToDelete.set(null);
  }

  confirmDeleteAll() {
    const recordsToDeleteSet = new Set(
      this.recordsToDelete().map((r) => parseSafeDate(r.date).getTime()),
    );
    this.records.update((records) =>
      records.filter((r) => !recordsToDeleteSet.has(parseSafeDate(r.date).getTime())),
    );
    void this.storage.save('water_consumption_records', this.records());
    // Update notification service
    this.notificationService.setWaterRecords(this.records());
    this.showDeleteAllModal.set(false);
    this.recordsToDelete.set([]);
  }

  // --- Export ---
  async exportData() {
    try {
      this.isExporting.set(true);
      const filename = 'water-consumption.json';
      await Promise.resolve(this.fileStorage.exportToFile(this.filteredRecords(), filename));
    } catch (error) {
      console.error('Error exporting data:', error);
    } finally {
      this.isExporting.set(false);
    }
  }

  async exportToExcel() {
    try {
      this.isExporting.set(true);
      const filename = 'water-consumption.xlsx';

      // Removed address usage or fixed usage
      // ExcelService doesn't use address in exportWaterToExcel signature view
      // So I just pass records and filename
      await this.excelService.exportWaterToExcel(this.filteredRecords(), filename);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
    } finally {
      this.isExporting.set(false);
    }
  }

  async exportToPdf() {
    try {
      this.isExporting.set(true);
      const filename = 'water-consumption.pdf';
      await this.pdfService.exportWaterToPdf(
        this.filteredRecords(),
        filename,
        this.waterMetersService.meters(),
      );
    } catch (error) {
      console.error('Error exporting to PDF:', error);
    } finally {
      this.isExporting.set(false);
    }
  }

  // --- Import Logic ---

  // JSON
  importData(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.pendingImportFile.set(file);
      this.showImportConfirmModal.set(true);
    }
    input.value = '';
  }

  async confirmImport() {
    const file = this.pendingImportFile();
    if (file) {
      this.isImporting.set(true);
      try {
        const data = await this.fileStorage.importFromFile(file);

        const arrayError = this.importValidationService.validateDataArray(data);
        if (arrayError) throw new Error(arrayError);

        const result = this.importValidationService.validateWaterJsonImport(data as unknown[]);
        if (result.errors.length > 0) throw new Error(result.errors.join('\n'));

        // Filter out zero-value placeholders on the freshest date
        const { filtered, skippedCount } = filterZeroPlaceholders(
          result.validRecords,
          isWaterRecordAllZero,
        );
        const warnings: string[] = [];
        if (skippedCount > 0) {
          const key =
            skippedCount === 1
              ? 'WATER.IMPORT_PLACEHOLDER_SKIPPED_SINGULAR'
              : 'WATER.IMPORT_PLACEHOLDER_SKIPPED_PLURAL';
          warnings.push(
            this.languageService.translate(key).replace('{{count}}', skippedCount.toString()),
          );
        }

        await this.processImport(filtered, warnings, 'IMPORT.JSON_SUCCESS');
      } catch (error) {
        this.handleImportError(
          error,
          'WATER.JSON_IMPORT_ERROR_TITLE',
          'WATER.JSON_IMPORT_ERROR',
          true,
        );
      }
    }
    this.showImportConfirmModal.set(false);
    this.pendingImportFile.set(null);
  }

  // Excel
  async importFromExcel(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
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

        const { records, missingColumns } = await this.excelService.importWaterFromExcel(file);

        // Filter out zero-value placeholders on the freshest date
        const { filtered, skippedCount } = filterZeroPlaceholders(records, isWaterRecordAllZero);
        const warnings = [...missingColumns];
        if (skippedCount > 0) {
          const key =
            skippedCount === 1
              ? 'WATER.IMPORT_PLACEHOLDER_SKIPPED_SINGULAR'
              : 'WATER.IMPORT_PLACEHOLDER_SKIPPED_PLURAL';
          warnings.push(
            this.languageService.translate(key).replace('{{count}}', skippedCount.toString()),
          );
        }

        await this.processImport(filtered, warnings, 'IMPORT.EXCEL_SUCCESS');
      } catch (error) {
        this.handleImportError(
          error,
          'WATER.EXCEL_IMPORT_ERROR_TITLE',
          'WATER.EXCEL_IMPORT_ERROR',
          false,
        );
      } finally {
        this.isImporting.set(false);
        input.value = '';
      }
    }
  }

  // Unified Processing
  async processImport(records: ConsumptionRecord[], warnings: string[], successKey: string) {
    if (this.isFilterActive()) {
      const recordsOutsideFilter = this.countRecordsOutsideFilter(records);
      if (recordsOutsideFilter > 0) {
        this.pendingImportRecords.set(records);
        this.pendingImportWarnings.set(warnings);
        this.pendingImportSuccessKey.set(successKey);
        this.showFilterWarningModal.set(true);
        this.showImportConfirmModal.set(false);
        this.pendingImportFile.set(null);
        return;
      }
    }
    await this.finishImport(records, warnings, successKey);
  }

  async finishImport(records: ConsumptionRecord[], warnings: string[], successKey: string) {
    try {
      this.records.update((existing) => mergeRecords(existing, records));
      await this.storage.save('water_consumption_records', this.records());
      // Update notification service
      this.notificationService.setWaterRecords(this.records());
      this.notificationService.resetMotivationDismissal?.('water');

      if (warnings.length > 0) {
        this.errorTitle.set(this.languageService.translate('HOME.IMPORT_WARNING_TITLE'));
        this.errorMessage.set(this.languageService.translate('HOME.IMPORT_WARNING_MESSAGE'));
        this.errorDetails.set(
          this.languageService.translate('HOME.MISSING_COLUMNS') + ': ' + warnings.join(', '),
        );
        this.errorInstructions.set([]);
        this.errorType.set('warning');
        this.showErrorModal.set(true);
      } else {
        this.successTitle.set('IMPORT.SUCCESS_TITLE');
        this.successMessage.set(successKey);
        this.showSuccessModal.set(true);
      }
    } catch (error) {
      this.handleImportError(
        error,
        'WATER.JSON_IMPORT_ERROR_TITLE',
        'WATER.JSON_IMPORT_ERROR',
        true,
      );
    } finally {
      this.isImporting.set(false);
      this.showFilterWarningModal.set(false);
      this.pendingImportRecords.set([]);
      this.pendingImportWarnings.set([]);
      this.pendingImportSuccessKey.set('');
    }
  }

  async confirmFilterWarningImport() {
    await this.finishImport(
      this.pendingImportRecords(),
      this.pendingImportWarnings(),
      this.pendingImportSuccessKey(),
    );
  }

  cancelFilterWarningImport() {
    this.showFilterWarningModal.set(false);
    this.pendingImportRecords.set([]);
    this.pendingImportWarnings.set([]);
    this.pendingImportSuccessKey.set('');
  }

  cancelImport() {
    this.showImportConfirmModal.set(false);
    this.pendingImportFile.set(null);
  }

  private handleImportError(error: unknown, titleKey: string, msgKey: string, isJson: boolean) {
    console.error('Import error:', error);
    this.errorType.set('error');
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    this.errorTitle.set(this.languageService.translate(titleKey));
    this.errorMessage.set(this.languageService.translate(msgKey));
    this.errorDetails.set(errorMsg);
    if (isJson) {
      this.errorInstructions.set(this.importValidationService.getJsonErrorInstructions(errorMsg));
    } else {
      this.errorInstructions.set(this.importValidationService.getExcelErrorInstructions(errorMsg));
    }
    this.showErrorModal.set(true);
    this.isImporting.set(false);
  }
}
