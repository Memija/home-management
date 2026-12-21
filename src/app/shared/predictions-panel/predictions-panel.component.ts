import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ChangeDetectionStrategy,
  input,
  computed,
  output,
  signal,
  effect,
  inject,
} from '@angular/core';
import { TranslatePipe } from '../../pipes/translate.pipe';
import {
  LucideAngularModule,
  TrendingUp,
  TrendingDown,
  Minus,
  Brain,
  Calendar,
  Activity,
  ShieldCheck,
  Target,
  RefreshCcw,
  Info,
} from 'lucide-angular';
import { MultiPredictionResult } from '../../services/prediction.service';

export type PredictionPeriod = 30 | 90 | 180 | 365 | 3650;
export type PredictionConsumptionType = 'water' | 'electricity' | 'heating';

@Component({
  selector: 'app-predictions-panel',
  standalone: true,
  imports: [NgTemplateOutlet, TranslatePipe, LucideAngularModule],
  templateUrl: './predictions-panel.component.html',
  styleUrl: './predictions-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PredictionsPanelComponent {
  private readonly document = inject(DOCUMENT, { optional: true });

  /** Currently open info popover id (for touch/click toggling) */
  protected readonly activeTooltip = signal<string | null>(null);

  constructor() {
    effect((onCleanup) => {
      if (!this.activeTooltip() || !this.document) return;

      const onDocumentClick = (event: MouseEvent) => {
        const target = event.target;
        if (!(target instanceof Element) || !target.closest('.info-tooltip-container')) {
          this.activeTooltip.set(null);
        }
      };
      const onDocumentKeydown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          this.activeTooltip.set(null);
        }
      };

      this.document.addEventListener('click', onDocumentClick);
      this.document.addEventListener('keydown', onDocumentKeydown);
      onCleanup(() => {
        this.document?.removeEventListener('click', onDocumentClick);
        this.document?.removeEventListener('keydown', onDocumentKeydown);
      });
    });
  }

  protected toggleTooltip(id: string, event: Event): void {
    event.stopPropagation();
    const next = this.activeTooltip() === id ? null : id;
    this.activeTooltip.set(next);
    if (next === null && event.currentTarget instanceof HTMLElement) {
      event.currentTarget.blur();
    }
  }

  protected isTooltipOpen(id: string): boolean {
    return this.activeTooltip() === id;
  }
  /** The prediction result, or null if not enough data */
  prediction = input<MultiPredictionResult | null>(null);

  protected totalPrediction = computed(() => this.prediction()?.total || null);
  protected readonly correctionParams = computed(() => {
    const corr = this.totalPrediction()?.appliedCorrection;
    return corr ? { percent: ((corr - 1) * 100).toFixed(1) } : null;
  });
  /** Optional mapping of category keys to translation keys or display names */
  categoryNames = input<Record<string, string>>({});

  protected categoryPredictions = computed(() => {
    const cats = this.prediction()?.categories;
    if (!cats) return [];

    const names = this.categoryNames();
    return Object.entries(cats).map(([key, value]) => ({
      key: names[key] || key,
      value,
    }));
  });

  /** Currently selected prediction period (30, 90, 180, 365, 3650 days) */
  selectedPeriod = input<PredictionPeriod>(30);

  /** Emits when the user selects a different period */
  readonly periodChange = output<PredictionPeriod>();

  /** Select a prediction period */
  protected selectPeriod(period: PredictionPeriod): void {
    this.periodChange.emit(period);
  }

  /** The consumption type — determines accent color and unit labels */
  type = input<PredictionConsumptionType>('water');

  /** Minimum records needed (used for empty state message) */
  minRecords = input<number>(4);

  // Icons
  protected readonly TrendingUpIcon = TrendingUp;
  protected readonly TrendingDownIcon = TrendingDown;
  protected readonly MinusIcon = Minus;
  protected readonly BrainIcon = Brain;
  protected readonly CalendarIcon = Calendar;
  protected readonly ActivityIcon = Activity;
  protected readonly ShieldCheckIcon = ShieldCheck;
  protected readonly TargetIcon = Target;
  protected readonly RefreshCcwIcon = RefreshCcw;
  protected readonly InfoIcon = Info;

  /** Get the trend icon based on prediction trend */
  protected trendIcon = computed(() => {
    const pred = this.totalPrediction();
    if (!pred) return this.MinusIcon;
    switch (pred.trend) {
      case 'rising':
        return this.TrendingUpIcon;
      case 'falling':
        return this.TrendingDownIcon;
      default:
        return this.MinusIcon;
    }
  });

  /** CSS class for the trend indicator */
  protected trendClass = computed(() => {
    const pred = this.totalPrediction();
    if (!pred) return 'stable';
    return pred.trend;
  });

  /** CSS class for the confidence badge */
  protected confidenceClass = computed(() => {
    const pred = this.totalPrediction();
    if (!pred) return 'low';
    return pred.confidence;
  });

  /** Get CSS class based on accuracy level */
  protected accuracyClass = computed(() => {
    const acc = this.totalPrediction()?.accuracyPercentage;
    if (!acc) return '';
    if (acc >= 85) return 'accuracy-high';
    if (acc >= 70) return 'accuracy-medium';
    return 'accuracy-low';
  });

  /** Accent color CSS class based on tracker type */
  protected typeClass = computed(() => this.type());
}
