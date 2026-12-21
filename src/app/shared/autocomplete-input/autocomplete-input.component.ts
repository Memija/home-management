import {
  Component,
  ChangeDetectionStrategy,
  ElementRef,
  input,
  output,
  signal,
  computed,
  effect,
  viewChild,
} from '@angular/core';
import {
  LucideAngularModule,
  ChevronDown,
  Check,
  Snowflake,
  Flame,
  Droplets,
} from 'lucide-angular';
import { normalizeSearchText } from '../../utils/search-text.utils';
import { AutocompleteOption, filterAutocompleteOptions } from './autocomplete-input.utils';

export type { AutocompleteBadgeVariant, AutocompleteOption } from './autocomplete-input.utils';

interface DisplayOption {
  readonly option: AutocompleteOption;
  readonly isCurrent: boolean;
  readonly optionId: string;
  readonly badgeClass: string;
}

@Component({
  selector: 'app-autocomplete-input',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './autocomplete-input.component.html',
  styleUrl: './autocomplete-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AutocompleteInputComponent {
  protected readonly ChevronDownIcon = ChevronDown;
  protected readonly CheckIcon = Check;
  protected readonly SnowflakeIcon = Snowflake;
  protected readonly FlameIcon = Flame;
  protected readonly DropletsIcon = Droplets;

  private readonly textInput = viewChild<ElementRef<HTMLInputElement>>('textInput');
  private readonly hostElement = viewChild<ElementRef<HTMLElement>>('container');

  readonly value = input<string>('');
  readonly options = input<readonly AutocompleteOption[]>([]);
  readonly inputId = input.required<string>();
  readonly inputName = input<string>('');
  readonly placeholder = input<string>('');
  readonly ariaLabel = input<string>('');
  readonly suggestionsLabel = input<string>('');
  readonly maxLength = input<number | null>(null);
  readonly disabled = input<boolean>(false);
  readonly hasError = input<boolean>(false);

  readonly valueChange = output<string>();
  readonly optionSelected = output<AutocompleteOption>();
  readonly dropdownOpenChange = output<boolean>();

  protected readonly isOpen = signal(false);
  private readonly showAllMode = signal(false);
  protected readonly highlightedIndex = signal(-1);

  protected readonly hasOptions = computed(() => this.options().length > 0);
  protected readonly listboxId = computed(() => `${this.inputId()}-suggestions`);
  private readonly normalizedCurrentValue = computed(() =>
    normalizeSearchText(this.value().trim()),
  );

  protected readonly filteredOptions = computed(() =>
    filterAutocompleteOptions(this.options(), this.value(), this.showAllMode()),
  );

  protected readonly isDropdownVisible = computed(
    () => !this.disabled() && this.isOpen() && this.filteredOptions().length > 0,
  );

  protected readonly displayOptions = computed<readonly DisplayOption[]>(() => {
    const currentNormalized = this.normalizedCurrentValue();
    const baseId = this.inputId();
    return this.filteredOptions().map((option, index) => ({
      option,
      isCurrent:
        currentNormalized !== '' && normalizeSearchText(option.label) === currentNormalized,
      optionId: `${baseId}-option-${index}`,
      badgeClass: `option-badge option-badge--${option.badgeVariant ?? 'neutral'}`,
    }));
  });

  protected readonly hasCurrentOption = computed(() =>
    this.displayOptions().some((item) => item.isCurrent),
  );

  protected readonly activeDescendantId = computed(() => {
    const idx = this.highlightedIndex();
    const opts = this.displayOptions();
    if (!this.isDropdownVisible() || idx < 0 || idx >= opts.length) {
      return null;
    }
    return opts[idx].optionId;
  });

  private lastEmittedOpen = false;

  constructor() {
    effect(() => {
      if (this.disabled() && this.isOpen()) {
        this.closeDropdown();
      }
    });

    effect(() => {
      const visible = this.isDropdownVisible();
      if (visible !== this.lastEmittedOpen) {
        this.lastEmittedOpen = visible;
        this.dropdownOpenChange.emit(visible);
      }
    });
  }

  protected onFocus(): void {
    if (this.disabled() || !this.hasOptions()) return;
    this.showAllMode.set(this.shouldShowAllOnOpen());
    this.highlightedIndex.set(-1);
    this.isOpen.set(true);
  }

  protected onBlur(): void {
    this.closeDropdown();
  }

  protected onInput(event: Event): void {
    const nextValue = (event.target as HTMLInputElement).value;
    this.showAllMode.set(false);
    this.highlightedIndex.set(-1);
    if (!this.disabled() && this.hasOptions()) {
      this.isOpen.set(true);
    }
    this.valueChange.emit(nextValue);
  }

  protected toggleDropdown(): void {
    if (this.disabled() || !this.hasOptions()) return;
    if (this.isDropdownVisible()) {
      this.closeDropdown();
      return;
    }
    this.showAllMode.set(true);
    this.highlightedIndex.set(-1);
    this.isOpen.set(true);
    this.textInput()?.nativeElement.focus();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.disabled() || !this.hasOptions()) return;

    switch (event.key) {
      case 'ArrowDown':
        this.handleArrowDownKey(event);
        break;
      case 'ArrowUp':
        this.handleArrowUpKey(event);
        break;
      case 'Enter':
        this.handleEnterKey(event);
        break;
      case 'Escape':
        this.handleEscapeKey(event);
        break;
    }
  }

  private handleArrowDownKey(event: KeyboardEvent): void {
    event.preventDefault();
    if (!this.isOpen()) {
      this.showAllMode.set(this.shouldShowAllOnOpen());
      this.isOpen.set(true);
    }
    const len = this.filteredOptions().length;
    if (len === 0) return;
    const next = (this.highlightedIndex() + 1) % len;
    this.highlightedIndex.set(next);
    this.scrollOptionIntoView(next);
  }

  private handleArrowUpKey(event: KeyboardEvent): void {
    if (!this.isDropdownVisible()) return;
    event.preventDefault();
    const len = this.filteredOptions().length;
    if (len === 0) return;
    const prev = this.highlightedIndex() <= 0 ? len - 1 : this.highlightedIndex() - 1;
    this.highlightedIndex.set(prev);
    this.scrollOptionIntoView(prev);
  }

  private handleEnterKey(event: KeyboardEvent): void {
    if (!this.isDropdownVisible()) return;
    const idx = this.highlightedIndex();
    const chosen = idx >= 0 ? this.filteredOptions()[idx] : undefined;
    if (!chosen) return;
    event.preventDefault();
    this.selectOption(chosen);
  }

  private handleEscapeKey(event: KeyboardEvent): void {
    if (!this.isDropdownVisible()) return;
    event.preventDefault();
    event.stopPropagation();
    this.closeDropdown();
  }

  protected selectOption(option: AutocompleteOption): void {
    this.closeDropdown();
    this.optionSelected.emit(option);
  }

  private shouldShowAllOnOpen(): boolean {
    const current = this.normalizedCurrentValue();
    if (!current) return true;
    return this.options().some((opt) => normalizeSearchText(opt.label) === current);
  }

  private closeDropdown(): void {
    this.isOpen.set(false);
    this.showAllMode.set(false);
    this.highlightedIndex.set(-1);
  }

  private scrollOptionIntoView(index: number): void {
    const container = this.hostElement()?.nativeElement;
    if (!container) return;
    const optionEl = container.querySelectorAll<HTMLElement>('[role="option"]')[index];
    if (optionEl && typeof optionEl.scrollIntoView === 'function') {
      optionEl.scrollIntoView({ block: 'nearest' });
    }
  }
}
