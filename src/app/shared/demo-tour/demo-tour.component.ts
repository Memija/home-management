import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  signal,
  computed,
  effect,
  OnDestroy,
  inject,
  PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { LucideAngularModule, ChevronLeft, ChevronRight, X, Sparkles } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';

export interface DemoTourStep {
  /** CSS selector to highlight on the page */
  selector: string;
  /** i18n key for step title */
  titleKey: string;
  /** i18n key for step description */
  descriptionKey: string;
}

export type DemoTourTheme = 'water' | 'heating' | 'electricity' | 'settings';

@Component({
  selector: 'app-demo-tour',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe],
  templateUrl: './demo-tour.component.html',
  styleUrl: './demo-tour.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoTourComponent implements OnDestroy {
  readonly show = input<boolean>(false);

  readonly steps = input<DemoTourStep[], DemoTourStep[] | null | undefined>([], {
    transform: (val) => val || [],
  });

  readonly theme = input<DemoTourTheme>('water');

  readonly closeModal = output<void>();

  private readonly platformId = inject(PLATFORM_ID);

  // Icons
  protected readonly PrevIcon = ChevronLeft;
  protected readonly NextIcon = ChevronRight;
  protected readonly CloseIcon = X;
  protected readonly SparklesIcon = Sparkles;

  // State
  protected readonly currentStep = signal(0);
  protected readonly isActive = signal(false);
  protected readonly isTransitioning = signal(false);

  // Spotlight position
  protected readonly spotTop = signal(0);
  protected readonly spotLeft = signal(0);
  protected readonly spotWidth = signal(0);
  protected readonly spotHeight = signal(0);

  // Tooltip position
  protected readonly tipTop = signal(0);
  protected readonly tipLeft = signal(0);
  protected readonly tipPosition = signal<'top' | 'bottom'>('bottom');

  // Computeds
  protected readonly totalSteps = computed(() => this.steps().length);
  protected readonly currentStepData = computed(() => {
    const s = this.steps();
    const i = this.currentStep();
    return s[i] ?? null;
  });
  protected readonly isFirstStep = computed(() => this.currentStep() === 0);
  protected readonly isLastStep = computed(
    () => this.totalSteps() === 0 || this.currentStep() === this.totalSteps() - 1,
  );
  protected readonly progress = computed(() => {
    const total = this.totalSteps();
    if (total <= 1) return 100;
    return ((this.currentStep() + 1) / total) * 100;
  });

  private targetElement: Element | null = null;
  private rafId: number | null = null;
  private pendingTrailingRecalc = false;
  private readonly scrollHandler = () => this.scheduleRecalcPositions();
  private readonly resizeHandler = () => this.scheduleRecalcPositions();
  private startTimer: ReturnType<typeof setTimeout> | null = null;
  private transitionTimer: ReturnType<typeof setTimeout> | null = null;
  private positionTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      if (this.show()) {
        this.startTour();
      } else {
        this.cleanup();
      }
    });
  }

  ngOnDestroy(): void {
    this.cleanup();
  }

  // ===== Public navigation =====

  protected nextStep(): void {
    const next = this.currentStep() + 1;
    if (next < this.totalSteps()) {
      this.transitionToStep(next);
    } else {
      this.onClose();
    }
  }

  protected previousStep(): void {
    const prev = this.currentStep() - 1;
    if (prev >= 0) {
      this.transitionToStep(prev);
    }
  }

  protected onOverlayClick(): void {
    this.nextStep();
  }

  protected onClose(): void {
    this.cleanup();
    this.currentStep.set(0);
    this.closeModal.emit();
  }

  // ===== Private =====

  private startTour(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.clearTimers();
    this.currentStep.set(0);
    window.addEventListener('scroll', this.scrollHandler, true);
    window.addEventListener('resize', this.resizeHandler);

    // Small delay to ensure DOM is rendered
    this.startTimer = setTimeout(() => {
      this.startTimer = null;
      this.gotoStep(0);
    }, 200);
  }

  private cleanup(): void {
    this.isActive.set(false);
    this.isTransitioning.set(false);
    this.targetElement = null;
    this.pendingTrailingRecalc = false;
    if (this.rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearTimers();
    if (isPlatformBrowser(this.platformId)) {
      window.removeEventListener('scroll', this.scrollHandler, true);
      window.removeEventListener('resize', this.resizeHandler);
    }
  }

  private clearTimers(): void {
    if (this.startTimer) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
    if (this.transitionTimer) {
      clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }
    if (this.positionTimer) {
      clearTimeout(this.positionTimer);
      this.positionTimer = null;
    }
  }

  private scheduleRecalcPositions(): void {
    if (this.rafId !== null) {
      this.pendingTrailingRecalc = true;
      return;
    }

    this.recalcPositions();

    if (typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        if (this.pendingTrailingRecalc) {
          this.pendingTrailingRecalc = false;
          this.recalcPositions();
        }
      });
    }
  }

  private transitionToStep(index: number): void {
    this.isTransitioning.set(true);
    const direction = index > this.currentStep() ? 1 : -1;

    if (this.transitionTimer) {
      clearTimeout(this.transitionTimer);
    }

    // Fade tooltip out, then move spotlight
    this.transitionTimer = setTimeout(() => {
      this.transitionTimer = null;
      this.currentStep.set(index);
      this.gotoStep(index, direction);
    }, 200);
  }

  private gotoStep(index: number, direction: 1 | -1 = 1): void {
    const stepsArr = this.steps();
    if (index < 0 || index >= stepsArr.length) {
      this.onClose();
      return;
    }

    const step = stepsArr[index];
    const matchedEl = document.querySelector(step.selector);

    if (!matchedEl) {
      // Skip missing elements in the current direction
      this.currentStep.set(index + direction);
      this.gotoStep(index + direction, direction);
      return;
    }

    const el = this.resolveTargetElement(matchedEl);
    this.targetElement = el;

    // Scroll element into view
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // Wait for scroll to finish, then calculate positions
    if (this.positionTimer) clearTimeout(this.positionTimer);
    this.positionTimer = setTimeout(() => {
      this.positionTimer = null;
      this.recalcPositions();
      this.isActive.set(true);
      this.isTransitioning.set(false);
    }, 450);
  }

  /**
   * Falls back to the first rendered child when a matched Angular component host
   * has inline display and reports a collapsed 0x0 bounding box.
   */
  private resolveTargetElement(el: Element): Element {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0 && el.firstElementChild) {
      return el.firstElementChild;
    }
    return el;
  }

  private recalcPositions(): void {
    if (!this.targetElement) return;

    const rect = this.targetElement.getBoundingClientRect();
    const padding = 10;
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;

    // Spotlight
    this.spotTop.set(rect.top - padding);
    this.spotLeft.set(rect.left - padding);
    this.spotWidth.set(rect.width + padding * 2);
    this.spotHeight.set(rect.height + padding * 2);

    // Determine tooltip position (above or below)
    const spaceBelow = viewportH - (rect.bottom + padding);
    // Be more realistic with height on mobile where text might wrap more
    const tooltipEstimatedH = viewportW < 480 ? 240 : 190;
    const position: 'top' | 'bottom' = spaceBelow > tooltipEstimatedH + 20 ? 'bottom' : 'top';
    this.tipPosition.set(position);

    // Tooltip horizontal centering
    const tooltipW = Math.min(360, viewportW - 24);
    const centerX = rect.left + rect.width / 2;
    let left = centerX - tooltipW / 2;

    // Keep in view horizontally with buffer
    left = Math.max(12, Math.min(left, viewportW - tooltipW - 12));
    this.tipLeft.set(left);

    // Tooltip vertical - keep in view
    let top: number;
    if (position === 'bottom') {
      top = rect.bottom + padding + 14;
    } else {
      top = rect.top - padding - tooltipEstimatedH - 14;
    }

    // Vertical safety buffer to prevent cutting off on mobile
    // Ensure it doesn't go above top (12px) or below bottom (viewportH - height - 12px)
    top = Math.max(12, Math.min(top, viewportH - tooltipEstimatedH - 12));
    this.tipTop.set(top);
  }
}
