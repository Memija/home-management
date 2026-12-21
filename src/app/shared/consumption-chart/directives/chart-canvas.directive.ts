import {
  DestroyRef,
  Directive,
  ElementRef,
  InjectionToken,
  PLATFORM_ID,
  effect,
  inject,
  input,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Chart, ChartConfiguration, ChartType, UpdateMode } from 'chart.js';

export type ChartFactory = (canvas: HTMLCanvasElement, config: ChartConfiguration) => Chart;

export const CHART_FACTORY = new InjectionToken<ChartFactory>('CHART_FACTORY', {
  providedIn: 'root',
  factory: () => (canvas, config) => new Chart(canvas, config),
});

/**
 * Lightweight standalone Angular directive wrapping a Chart.js canvas instance.
 * Replaces `ng2-charts` with zero external runtime dependencies.
 */
@Directive({
  selector: 'canvas[appBaseChart]',
  standalone: true,
})
export class ChartCanvasDirective {
  private readonly elementRef = inject<ElementRef<HTMLCanvasElement>>(ElementRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly chartFactory = inject(CHART_FACTORY);

  readonly data = input<ChartConfiguration['data']>();
  readonly options = input<ChartConfiguration['options']>();
  readonly type = input<ChartType>('line');

  chart?: Chart;
  private activeType: ChartType | null = null;

  constructor() {
    effect(() => {
      const data = this.data();
      const options = this.options();
      const type = this.type();

      if (!isPlatformBrowser(this.platformId) || !data) {
        return;
      }

      if (this.chart && this.activeType !== type) {
        this.destroyChart();
      }

      if (!this.chart) {
        this.createChart(type, data, options);
      } else {
        this.chart.data = data;
        if (options) {
          this.chart.options = options;
        }
        this.chart.update();
      }
    });

    this.destroyRef.onDestroy(() => {
      this.destroyChart();
    });
  }

  /**
   * Triggers a Chart.js redraw when the chart instance is active.
   */
  update(mode?: UpdateMode): void {
    this.chart?.update(mode);
  }

  private createChart(
    type: ChartType,
    data: ChartConfiguration['data'],
    options?: ChartConfiguration['options'],
  ): void {
    const canvas = this.elementRef.nativeElement;
    const context = canvas.getContext?.('2d');
    if (!context) {
      return;
    }

    this.activeType = type;
    this.chart = this.chartFactory(canvas, {
      type,
      data,
      options,
    });
  }

  private destroyChart(): void {
    this.chart?.destroy();
    this.chart = undefined;
    this.activeType = null;
  }
}
