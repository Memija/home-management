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
import { Check, ChevronDown, LucideAngularModule, type LucideIconData } from 'lucide-angular';

export interface SelectDropdownOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

/**
 * Reusable Apple-grade custom select dropdown with optional leading icon,
 * active-filter tint, disabled option handling, keyboard navigation, and
 * configurable horizontal alignment & upward/downward placement.
 */
@Component({
  selector: 'app-select-dropdown',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './select-dropdown.component.html',
  styleUrl: './select-dropdown.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectDropdownComponent {
  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly document = inject(DOCUMENT, { optional: true });
  private readonly platformId = inject(PLATFORM_ID);

  @ViewChild('triggerButton') private readonly triggerButtonRef?: ElementRef<HTMLButtonElement>;

  protected readonly ChevronDownIcon = ChevronDown;
  protected readonly CheckIcon = Check;

  readonly options = input.required<readonly SelectDropdownOption[]>();
  readonly value = input<string>('');
  readonly icon = input<LucideIconData | null>(null);
  readonly ariaLabel = input<string>('');
  readonly triggerId = input<string>('');
  readonly align = input<'left' | 'right'>('left');
  readonly placement = input<'down' | 'up'>('down');
  readonly compact = input<boolean>(false);
  readonly isActiveFilter = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly valueChange = output<string>();

  protected readonly isOpen = signal(false);
  protected readonly highlightedIndex = signal(-1);

  protected readonly listboxId = computed(() =>
    this.triggerId() ? `${this.triggerId()}-listbox` : 'select-dropdown-listbox',
  );

  protected readonly selectedOption = computed<SelectDropdownOption | null>(() => {
    const currentVal = this.value();
    const list = this.options();
    return list.find((opt) => opt.value === currentVal) ?? list[0] ?? null;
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
    this.isOpen.set(true);

    const list = this.options();
    const activeIdx = list.findIndex((opt) => opt.value === this.value() && !opt.disabled);
    const firstEnabledIdx = list.findIndex((opt) => !opt.disabled);
    this.highlightedIndex.set(activeIdx >= 0 ? activeIdx : firstEnabledIdx);

    if (isPlatformBrowser(this.platformId)) {
      requestAnimationFrame(() => this.scrollHighlightedIntoView('center'));
    }
  }

  protected closeDropdown(restoreFocus: boolean): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.highlightedIndex.set(-1);

    if (restoreFocus && isPlatformBrowser(this.platformId)) {
      this.triggerButtonRef?.nativeElement.focus({ preventScroll: true });
    }
  }

  protected selectOption(option: SelectDropdownOption): void {
    if (option.disabled) return;
    if (option.value !== this.value()) {
      this.valueChange.emit(option.value);
    }
    this.closeDropdown(true);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) return;

    if (event.key === 'Escape') {
      if (this.isOpen()) {
        event.preventDefault();
        this.closeDropdown(true);
      }
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.isOpen()) {
        this.openDropdown();
      } else {
        this.moveHighlight(event.key === 'ArrowDown' ? 1 : -1);
      }
      return;
    }

    if (event.key === 'Home' && this.isOpen()) {
      event.preventDefault();
      const first = this.options().findIndex((opt) => !opt.disabled);
      if (first >= 0) {
        this.highlightedIndex.set(first);
        this.scrollHighlightedIntoView();
      }
      return;
    }

    if (event.key === 'End' && this.isOpen()) {
      event.preventDefault();
      const list = this.options();
      for (let i = list.length - 1; i >= 0; i--) {
        if (!list[i].disabled) {
          this.highlightedIndex.set(i);
          this.scrollHighlightedIntoView();
          break;
        }
      }
      return;
    }

    if ((event.key === 'Enter' || event.key === ' ') && this.isOpen()) {
      const idx = this.highlightedIndex();
      const list = this.options();
      if (idx >= 0 && idx < list.length && !list[idx].disabled) {
        event.preventDefault();
        this.selectOption(list[idx]);
      }
    }
  }

  private moveHighlight(delta: number): void {
    const list = this.options();
    const count = list.length;
    if (count === 0) return;

    let idx = this.highlightedIndex();
    for (let step = 0; step < count; step++) {
      idx = idx < 0 ? (delta > 0 ? 0 : count - 1) : (idx + delta + count) % count;
      if (!list[idx].disabled) {
        this.highlightedIndex.set(idx);
        this.scrollHighlightedIntoView();
        return;
      }
    }
  }

  private scrollHighlightedIntoView(block: ScrollLogicalPosition = 'nearest'): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const idx = this.highlightedIndex();
    if (idx < 0) return;
    const listEl = this.hostRef.nativeElement.querySelector<HTMLElement>('.select-panel');
    const optionEl = listEl?.querySelector<HTMLElement>(`.select-option[data-index="${idx}"]`);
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
