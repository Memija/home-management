import {
  Component,
  ChangeDetectionStrategy,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { LucideAngularModule, Minus, Plus } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';

const DISALLOWED_INTEGER_KEYS = new Set(['-', '+', 'e', 'E', '.', ',']);
const HOLD_DELAY_MS = 380;
const HOLD_INTERVAL_MS = 65;

/**
 * Reusable Apple-grade numeric input featuring tabular numerals, native spin-button
 * suppression, wheel-scroll protection, optional unit suffix, keyboard/Shift stepping,
 * and press-and-hold segmented minus/plus stepper controls.
 */
@Component({
  selector: 'app-number-input',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe],
  templateUrl: './number-input.component.html',
  styleUrl: './number-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NumberInputComponent {
  private readonly document = inject(DOCUMENT, { optional: true });
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('inputRef') private readonly inputRef?: ElementRef<HTMLInputElement>;

  protected readonly MinusIcon = Minus;
  protected readonly PlusIcon = Plus;

  readonly inputId = input<string>('');
  readonly inputName = input<string>('');
  readonly value = input<number | null>(null);
  readonly min = input<number>(0);
  readonly max = input<number | null>(null);
  readonly step = input<number>(1);
  readonly largeStep = input<number>(10);
  readonly placeholder = input<string>('0');
  readonly unit = input<string>('');
  readonly ariaLabel = input<string>('');
  readonly compact = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly integerOnly = input<boolean>(true);

  readonly valueChange = output<number | null>();

  private holdTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private holdIntervalId: ReturnType<typeof setInterval> | null = null;
  private didStepOnPointerDown = false;
  private removeWindowListeners: (() => void) | null = null;

  protected readonly displayValue = computed(() => {
    const val = this.value();
    return val === null || Number.isNaN(val) ? '' : String(val);
  });

  protected readonly isDecrementDisabled = computed(() => {
    if (this.disabled()) return true;
    const val = this.value();
    return val === null || val <= this.min();
  });

  protected readonly isIncrementDisabled = computed(() => {
    if (this.disabled()) return true;
    const maxVal = this.max();
    const val = this.value();
    return maxVal !== null && val !== null && val >= maxVal;
  });

  constructor() {
    effect(() => {
      if (this.disabled()) {
        this.stopRepeat();
      }
    });

    this.destroyRef.onDestroy(() => this.stopRepeat());
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (this.disabled()) return;

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      this.stepBy(event.key === 'ArrowUp' ? 1 : -1, event.shiftKey);
      return;
    }

    if (this.integerOnly() && DISALLOWED_INTEGER_KEYS.has(event.key)) {
      event.preventDefault();
    }
  }

  protected onInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    let raw = inputEl.value;

    if (this.integerOnly() && raw) {
      const cleaned = raw.replace(/\D/g, '');
      if (cleaned !== raw) {
        inputEl.value = cleaned;
        raw = cleaned;
      }
    }

    if (raw === '') {
      this.valueChange.emit(null);
      return;
    }

    const parsed = this.integerOnly() ? Number.parseInt(raw, 10) : Number.parseFloat(raw);
    if (Number.isNaN(parsed) || parsed < 0) {
      inputEl.value = '';
      this.valueChange.emit(null);
      return;
    }

    const maxVal = this.max();
    const clamped = maxVal !== null && parsed > maxVal ? maxVal : parsed;
    if (clamped !== parsed) {
      inputEl.value = String(clamped);
    }
    this.valueChange.emit(clamped);
  }

  protected onWheel(event: WheelEvent): void {
    const inputEl = event.target as HTMLInputElement | null;
    if (inputEl && this.document?.activeElement === inputEl) {
      inputEl.blur();
    }
  }

  protected onStepperPointerDown(event: PointerEvent, direction: 1 | -1): void {
    if (event.button !== 0 || this.isDirectionDisabled(direction)) return;

    event.preventDefault();
    this.didStepOnPointerDown = true;
    const useLargeStep = event.shiftKey;
    this.stepBy(direction, useLargeStep);

    if (!isPlatformBrowser(this.platformId)) return;

    this.stopRepeat();
    const stop = () => this.stopRepeat();
    window.addEventListener('pointerup', stop, { once: true });
    window.addEventListener('pointercancel', stop, { once: true });
    this.removeWindowListeners = () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };

    this.holdTimeoutId = setTimeout(() => {
      this.holdIntervalId = setInterval(() => {
        if (this.isDirectionDisabled(direction)) {
          this.stopRepeat();
          return;
        }
        this.stepBy(direction, useLargeStep);
      }, HOLD_INTERVAL_MS);
    }, HOLD_DELAY_MS);
  }

  protected onStepperClick(event: MouseEvent, direction: 1 | -1): void {
    if (this.didStepOnPointerDown) {
      this.didStepOnPointerDown = false;
      return;
    }
    if (this.isDirectionDisabled(direction)) return;
    this.stepBy(direction, event.shiftKey);
  }

  protected stopRepeat(): void {
    if (this.holdTimeoutId !== null) {
      clearTimeout(this.holdTimeoutId);
      this.holdTimeoutId = null;
    }
    if (this.holdIntervalId !== null) {
      clearInterval(this.holdIntervalId);
      this.holdIntervalId = null;
    }
    if (this.removeWindowListeners) {
      this.removeWindowListeners();
      this.removeWindowListeners = null;
    }
  }

  private isDirectionDisabled(direction: 1 | -1): boolean {
    return direction < 0 ? this.isDecrementDisabled() : this.isIncrementDisabled();
  }

  private stepBy(direction: 1 | -1, useLargeStep: boolean): void {
    const minVal = this.min();
    const maxVal = this.max();
    const delta = (useLargeStep ? this.largeStep() : this.step()) * direction;
    const current = this.value();

    let next: number;
    if (current === null) {
      next = direction > 0 ? minVal + delta : minVal;
    } else {
      next = current + delta;
    }

    if (next < minVal) {
      next = minVal;
    }
    if (maxVal !== null && next > maxVal) {
      next = maxVal;
    }

    if (next !== current) {
      const inputEl = this.inputRef?.nativeElement;
      if (inputEl) {
        inputEl.value = String(next);
      }
      this.valueChange.emit(next);
    }
  }
}
