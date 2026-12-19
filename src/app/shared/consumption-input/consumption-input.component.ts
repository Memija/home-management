import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  signal,
  computed,
  inject,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LanguageService } from '../../services/language.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import {
  LucideAngularModule,
  TriangleAlert,
  CircleQuestionMark,
  House,
  Camera,
  type LucideIconData,
} from 'lucide-angular';
import { DatePickerComponent } from '../date-picker/date-picker.component';
import { HelpModalComponent, HelpStep } from '../help-modal/help-modal.component';
import {
  MeterReaderModalComponent,
  type MeterField,
  type MeterReadingOutput,
} from '../meter-reader-modal/meter-reader-modal.component';

export interface ConsumptionField {
  key: string;
  label: string;
  value: number | null;
  icon?: LucideIconData;
}

export interface ConsumptionGroup {
  id?: string;
  title: string;
  fields: ConsumptionField[];
}

export interface ConsumptionData {
  date: string;
  fields: Record<string, number>;
}

const DISALLOWED_NUMBER_KEYS = new Set(['-', '+', 'e', 'E', '.', ',']);

interface GroupsEvaluation {
  fields: Record<string, number>;
  hasPartialGroups: boolean;
  hasCompleteGroups: boolean;
  hasAnyValues: boolean;
  hasAnyNonZeroValues: boolean;
}

function hasAnyNonNullField(groups: ConsumptionGroup[]): boolean {
  return groups.some((group) => group.fields.some((field) => field.value !== null));
}

function countNullFields(fields: ConsumptionField[]): number {
  let count = 0;
  for (const field of fields) {
    if (field.value === null) {
      count++;
    }
  }
  return count;
}

function hasValidCompleteGroups(groups: ConsumptionGroup[]): boolean {
  let atLeastOneComplete = false;
  for (const group of groups) {
    const nullCount = countNullFields(group.fields);
    if (nullCount > 0 && nullCount < group.fields.length) {
      return false;
    }
    if (nullCount === 0) {
      atLeastOneComplete = true;
    }
  }
  return atLeastOneComplete;
}

function evaluateSingleGroup(group: ConsumptionGroup, state: GroupsEvaluation): void {
  let nullCount = 0;
  for (const field of group.fields) {
    if (field.value === null) {
      nullCount++;
      continue;
    }
    state.hasAnyValues = true;
    if (field.value > 0) {
      state.hasAnyNonZeroValues = true;
    }
    state.fields[field.key] = field.value;
  }

  if (nullCount === 0) {
    state.hasCompleteGroups = true;
  } else if (nullCount < group.fields.length) {
    state.hasPartialGroups = true;
  }
}

function evaluateGroups(groups: ConsumptionGroup[]): GroupsEvaluation {
  const state: GroupsEvaluation = {
    fields: {},
    hasPartialGroups: false,
    hasCompleteGroups: false,
    hasAnyValues: false,
    hasAnyNonZeroValues: false,
  };
  for (const group of groups) {
    evaluateSingleGroup(group, state);
  }
  return state;
}

@Component({
  selector: 'app-consumption-input',
  standalone: true,
  imports: [
    FormsModule,
    TranslatePipe,
    LucideAngularModule,
    DatePickerComponent,
    HelpModalComponent,
    MeterReaderModalComponent,
  ],
  templateUrl: './consumption-input.component.html',
  styleUrl: './consumption-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsumptionInputComponent {
  private readonly languageService = inject(LanguageService);

  protected readonly TriangleAlertIcon = TriangleAlert;
  protected readonly HelpIcon = CircleQuestionMark;
  protected readonly HomeIcon = House;
  protected readonly CameraIcon = Camera;

  // Inputs
  readonly groups = input<ConsumptionGroup[], ConsumptionGroup[] | null | undefined>([], {
    transform: (val) => val || [],
  });
  readonly selectedDate = input<string, string | null | undefined>('', {
    transform: (val) => val || '',
  });
  readonly maxDate = input<string, string | null | undefined>('', {
    transform: (val) => val || '',
  });
  readonly editingMode = input<boolean>(false);
  readonly dateExists = input<boolean>(false);
  readonly titleKey = input<string, string | null | undefined>('HOME.RECORD_CONSUMPTION', {
    transform: (val) => val || 'HOME.RECORD_CONSUMPTION',
  });
  readonly editTitleKey = input<string, string | null | undefined>('HOME.EDIT_RECORD', {
    transform: (val) => val || 'HOME.EDIT_RECORD',
  });
  readonly dateWarningKey = input<string, string | null | undefined>('HOME.DATE_EXISTS_WARNING', {
    transform: (val) => val || 'HOME.DATE_EXISTS_WARNING',
  });
  readonly readingsForKey = input<string, string | null | undefined>('HOME.READINGS_FOR', {
    transform: (val) => val || 'HOME.READINGS_FOR',
  });
  readonly saveKey = input<string, string | null | undefined>('HOME.SAVE', {
    transform: (val) => val || 'HOME.SAVE',
  });
  readonly updateKey = input<string, string | null | undefined>('HOME.UPDATE_RECORD', {
    transform: (val) => val || 'HOME.UPDATE_RECORD',
  });
  readonly cancelKey = input<string, string | null | undefined>('HOME.CANCEL', {
    transform: (val) => val || 'HOME.CANCEL',
  });
  readonly helpTitleKey = input<string, string | null | undefined>('HOME.RECORD_HELP_TITLE', {
    transform: (val) => val || 'HOME.RECORD_HELP_TITLE',
  });
  readonly helpSteps = input<HelpStep[], HelpStep[] | null | undefined>([], {
    transform: (val) => val || [],
  });
  readonly allowPartialGroups = input<boolean>(false);
  readonly layoutMode = input<'grouped' | 'flat', 'grouped' | 'flat' | null | undefined>(
    'grouped',
    {
      transform: (val) => val || 'grouped',
    },
  );
  readonly noValuesErrorKey = input<string, string | null | undefined>('HOME.PARTIAL_INPUT_ERROR', {
    transform: (val) => val || 'HOME.PARTIAL_INPUT_ERROR',
  });
  readonly incompleteRoomErrorKey = input<string, string | null | undefined>(
    'HOME.INCOMPLETE_ROOM_ERROR',
    {
      transform: (val) => val || 'HOME.INCOMPLETE_ROOM_ERROR',
    },
  );

  // State
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly showHelpModal = signal(false);
  protected readonly showMeterReader = signal(false);

  // Outputs
  readonly dateChange = output<string>();
  readonly fieldChange = output<{ key: string; value: number | null }>();
  readonly save = output<ConsumptionData>();
  readonly cancelModal = output<void>();

  protected currentLang = computed(() => this.languageService.currentLang());

  protected hasValidInput = computed(() => {
    const grps = this.groups();
    return this.allowPartialGroups() ? hasAnyNonNullField(grps) : hasValidCompleteGroups(grps);
  });

  protected onDateChange(newDate: string) {
    this.errorMessage.set(null);
    this.dateChange.emit(newDate);
  }

  protected onFieldChange(key: string, value: number | null) {
    this.errorMessage.set(null);
    // Ensure negative values are not accepted
    if (value !== null && value < 0) {
      value = null;
    }
    this.fieldChange.emit({ key, value });
  }

  protected onKeyDown(event: KeyboardEvent) {
    // Prevent typing minus, plus, 'e', decimal point and comma
    if (DISALLOWED_NUMBER_KEYS.has(event.key)) {
      event.preventDefault();
    }
  }

  protected onInput(event: Event) {
    // Handle all input methods (typing, pasting, etc.)
    const inputEl = event.target as HTMLInputElement;

    // Remove any non-numeric characters (except keeping empty string)
    // This catches pastings with disallowed chars
    if (inputEl.value) {
      inputEl.value = inputEl.value.replace(/\D/g, '');
    }

    const value = Number.parseFloat(inputEl.value);

    // If the value is negative, clear it immediately (double safety)
    if (value < 0) {
      inputEl.value = '';
    }
  }

  private getSaveValidationError(evaluation: GroupsEvaluation): string | null {
    if (!evaluation.hasAnyNonZeroValues) {
      return this.noValuesErrorKey();
    }
    if (this.allowPartialGroups()) {
      return evaluation.hasAnyValues ? null : this.noValuesErrorKey();
    }
    if (evaluation.hasPartialGroups) {
      return this.incompleteRoomErrorKey();
    }
    if (!evaluation.hasCompleteGroups) {
      return this.noValuesErrorKey();
    }
    return null;
  }

  protected onSave() {
    if (!this.selectedDate()) {
      this.errorMessage.set('HOME.SELECT_DATE_ERROR');
      return;
    }

    if (this.dateExists()) {
      this.errorMessage.set(this.dateWarningKey());
      return;
    }

    const evaluation = evaluateGroups(this.groups());
    const validationError = this.getSaveValidationError(evaluation);
    if (validationError) {
      this.errorMessage.set(validationError);
      return;
    }

    this.save.emit({
      date: this.selectedDate(),
      fields: evaluation.fields,
    });
  }

  protected onCancel() {
    this.cancelModal.emit();
  }

  protected showHelp() {
    this.showHelpModal.set(true);
  }

  protected closeHelp() {
    this.showHelpModal.set(false);
  }

  // Meter Reader
  protected meterReaderFields = computed<MeterField[]>(() => {
    const grps = this.groups();
    const fields: MeterField[] = [];
    grps.forEach((group) => {
      group.fields.forEach((field) => {
        fields.push({
          key: field.key,
          label: field.label,
          groupLabel: group.title,
          currentValue: field.value,
          icon: field.icon,
        });
      });
    });
    return fields;
  });

  protected openMeterReader() {
    this.showMeterReader.set(true);
  }

  protected closeMeterReader() {
    this.showMeterReader.set(false);
  }

  protected onMeterReading(event: MeterReadingOutput) {
    this.fieldChange.emit({ key: event.fieldKey, value: event.value });
  }
}
