import {
  Component,
  ChangeDetectionStrategy,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { LucideAngularModule, Check, ChevronDown, Search, X } from 'lucide-angular';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { buildSearchableForms, normalizeSearchText } from '../../../utils/search-text.utils';

export interface ComparisonCountryOption {
  readonly code: string;
  readonly codeLower: string;
  readonly name: string;
  readonly average: number;
  readonly averageLabel: string;
  readonly flagUrl: string;
}

interface SearchableCountryOption {
  readonly option: ComparisonCountryOption;
  readonly searchForms: readonly string[];
}

/**
 * Premium searchable country dropdown with flag thumbnails, tabular benchmark values,
 * keyboard navigation, and click-outside dismissal.
 */
@Component({
  selector: 'app-comparison-country-dropdown',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe],
  templateUrl: './comparison-country-dropdown.component.html',
  styleUrl: './comparison-country-dropdown.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComparisonCountryDropdownComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT, { optional: true });
  private readonly platformId = inject(PLATFORM_ID);

  @ViewChild('searchInput') private readonly searchInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('triggerButton') private readonly triggerButtonRef?: ElementRef<HTMLButtonElement>;

  protected readonly ChevronDownIcon = ChevronDown;
  protected readonly CheckIcon = Check;
  protected readonly SearchIcon = Search;
  protected readonly ClearIcon = X;

  readonly options = input.required<readonly ComparisonCountryOption[]>();
  readonly selectedCode = input.required<string>();
  readonly disabled = input<boolean>(false);
  readonly flagAlt = input<string>('');
  readonly triggerId = input<string>('comparison-country');
  readonly labelId = input<string>('comparison-country-label');

  readonly countrySelect = output<string>();

  protected readonly isOpen = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly highlightedIndex = signal(-1);

  protected readonly listboxId = computed(() => `${this.triggerId()}-listbox`);
  protected readonly searchInputId = computed(() => `${this.triggerId()}-search`);

  protected readonly selectedCodeLower = computed(() => this.selectedCode().toLowerCase());

  protected readonly selectedOption = computed<ComparisonCountryOption | null>(() => {
    const code = this.selectedCodeLower();
    return this.options().find((opt) => opt.codeLower === code) ?? this.options()[0] ?? null;
  });

  private readonly searchableOptions = computed<readonly SearchableCountryOption[]>(() =>
    this.options().map((option) => ({
      option,
      searchForms: [...buildSearchableForms(option.name), option.codeLower],
    })),
  );

  protected readonly filteredOptions = computed<readonly ComparisonCountryOption[]>(() => {
    const normalizedQuery = normalizeSearchText(this.searchQuery().trim());
    const entries = this.searchableOptions();
    if (!normalizedQuery) {
      return entries.map((entry) => entry.option);
    }

    const matches: ComparisonCountryOption[] = [];
    for (const entry of entries) {
      if (entry.searchForms.some((form) => form.includes(normalizedQuery))) {
        matches.push(entry.option);
      }
    }
    return matches;
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.isOpen() || !this.document) return;
      const handleOutsideClick = (event: MouseEvent) => {
        const target = event.target as Node | null;
        if (target && !this.hostRef.nativeElement.contains(target)) {
          this.closeDropdown(false);
        }
      };
      this.document.addEventListener('click', handleOutsideClick);
      onCleanup(() => this.document?.removeEventListener('click', handleOutsideClick));
    });

    effect(() => {
      if (this.disabled() && this.isOpen()) {
        this.closeDropdown(false);
      }
    });
  }

  protected toggleDropdown(): void {
    if (this.disabled()) return;
    if (this.isOpen()) {
      this.closeDropdown(false);
    } else {
      this.openDropdown();
    }
  }

  protected openDropdown(): void {
    if (this.disabled() || this.isOpen()) return;
    this.searchQuery.set('');
    this.isOpen.set(true);

    const activeIdx = this.filteredOptions().findIndex(
      (opt) => opt.codeLower === this.selectedCodeLower(),
    );
    this.highlightedIndex.set(activeIdx >= 0 ? activeIdx : 0);

    if (isPlatformBrowser(this.platformId)) {
      requestAnimationFrame(() => {
        this.searchInputRef?.nativeElement.focus({ preventScroll: true });
        this.scrollHighlightedOptionIntoView('center');
      });
    }
  }

  protected closeDropdown(restoreFocus: boolean): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.searchQuery.set('');
    this.highlightedIndex.set(-1);

    if (restoreFocus && isPlatformBrowser(this.platformId)) {
      this.triggerButtonRef?.nativeElement.focus({ preventScroll: true });
    }
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    this.highlightedIndex.set(this.filteredOptions().length > 0 ? 0 : -1);
  }

  protected clearSearch(): void {
    this.searchQuery.set('');
    this.highlightedIndex.set(this.filteredOptions().length > 0 ? 0 : -1);
    if (isPlatformBrowser(this.platformId)) {
      this.searchInputRef?.nativeElement.focus({ preventScroll: true });
    }
  }

  protected selectOption(option: ComparisonCountryOption): void {
    this.countrySelect.emit(option.code);
    this.closeDropdown(true);
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (this.disabled()) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.openDropdown();
      } else {
        this.moveHighlight(event.key === 'ArrowDown' ? 1 : -1);
      }
    } else if (event.key === 'Escape' && this.isOpen()) {
      event.preventDefault();
      this.closeDropdown(true);
    }
  }

  protected onPanelKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeDropdown(true);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.moveHighlight(1);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.moveHighlight(-1);
      return;
    }

    if (event.key === 'Enter') {
      const list = this.filteredOptions();
      const idx = this.highlightedIndex();
      if (idx >= 0 && idx < list.length) {
        event.preventDefault();
        this.selectOption(list[idx]);
      }
    }
  }

  private moveHighlight(delta: number): void {
    const count = this.filteredOptions().length;
    if (count === 0) {
      this.highlightedIndex.set(-1);
      return;
    }
    const current = this.highlightedIndex();
    const next = current < 0 ? 0 : (current + delta + count) % count;
    this.highlightedIndex.set(next);
    this.scrollHighlightedOptionIntoView();
  }

  private scrollHighlightedOptionIntoView(block: ScrollLogicalPosition = 'nearest'): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const idx = this.highlightedIndex();
    if (idx < 0) return;
    const listEl = this.hostRef.nativeElement.querySelector<HTMLElement>('.options-list');
    const optionEl = listEl?.querySelector<HTMLElement>(`.country-option[data-index="${idx}"]`);
    if (!listEl || !optionEl) return;

    const optionTop = optionEl.offsetTop - listEl.offsetTop;
    const optionBottom = optionTop + optionEl.offsetHeight;

    if (block === 'center') {
      listEl.scrollTop = Math.max(
        0,
        optionTop - listEl.clientHeight / 2 + optionEl.offsetHeight / 2,
      );
      return;
    }

    if (optionTop < listEl.scrollTop) {
      listEl.scrollTop = optionTop;
    } else if (optionBottom > listEl.scrollTop + listEl.clientHeight) {
      listEl.scrollTop = optionBottom - listEl.clientHeight;
    }
  }
}
