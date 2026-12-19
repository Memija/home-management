import { Chart } from 'chart.js';

export interface ChartZoomPluginOptions {
  pan?: {
    enabled?: boolean;
    mode?: 'x' | 'y' | 'xy';
  };
  zoom?: {
    wheel?: { enabled?: boolean; speed?: number };
    pinch?: { enabled?: boolean };
    mode?: 'x' | 'y' | 'xy';
  };
}

export interface ZoomRange {
  min: number;
  max: number;
}

const MIN_VISIBLE_SPAN = 2;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getLabelCount(chart: Chart): number {
  return chart.data?.labels?.length ?? 0;
}

export function getXScaleOptions(chart: Chart): Record<string, unknown> | null {
  const scales = chart.options?.scales as Record<string, Record<string, unknown>> | undefined;
  if (!scales) return null;
  scales['x'] ??= {};
  return scales['x'];
}

export function getZoomOptions(chart: Chart): ChartZoomPluginOptions | undefined {
  return (chart.options?.plugins as { zoom?: ChartZoomPluginOptions } | undefined)?.zoom;
}

export function getCurrentRange(chart: Chart): ZoomRange | null {
  const total = getLabelCount(chart);
  if (total <= MIN_VISIBLE_SPAN) return null;

  const maxIndex = total - 1;
  const xOpts = getXScaleOptions(chart);
  const xScale = chart.scales?.['x'];
  const rawMin = typeof xOpts?.['min'] === 'number' ? xOpts['min'] : (xScale?.min ?? 0);
  const rawMax = typeof xOpts?.['max'] === 'number' ? xOpts['max'] : (xScale?.max ?? maxIndex);

  const min = clamp(Math.round(rawMin), 0, maxIndex - MIN_VISIBLE_SPAN);
  const max = clamp(Math.round(rawMax), min + MIN_VISIBLE_SPAN, maxIndex);
  return { min, max };
}

export function isZoomedIn(chart: Chart, range: ZoomRange): boolean {
  return range.max - range.min < getLabelCount(chart) - 1;
}

export function applyZoomRange(chart: Chart, nextMin: number, nextMax: number): void {
  const total = getLabelCount(chart);
  const xOpts = getXScaleOptions(chart);
  if (!xOpts || total <= MIN_VISIBLE_SPAN) return;

  const maxIndex = total - 1;
  const span = clamp(nextMax - nextMin, MIN_VISIBLE_SPAN, maxIndex);
  let min = clamp(Math.round(nextMin), 0, maxIndex - span);
  let max = Math.round(min + span);

  if (max > maxIndex) {
    max = maxIndex;
    min = Math.max(0, max - span);
  }

  if (min <= 0 && max >= maxIndex) {
    delete xOpts['min'];
    delete xOpts['max'];
  } else {
    xOpts['min'] = min;
    xOpts['max'] = max;
  }
  chart.update('none');
}

export function zoomAroundAnchor(
  chart: Chart,
  baseRange: ZoomRange,
  scaleFactor: number,
  anchorRatio: number,
): void {
  const total = getLabelCount(chart);
  if (total <= MIN_VISIBLE_SPAN) return;

  const clampedRatio = clamp(anchorRatio, 0, 1);
  const baseSpan = baseRange.max - baseRange.min;
  const targetSpan = clamp(baseSpan * scaleFactor, MIN_VISIBLE_SPAN, total - 1);
  const anchor = baseRange.min + baseSpan * clampedRatio;
  const nextMin = anchor - targetSpan * clampedRatio;
  applyZoomRange(chart, nextMin, nextMin + targetSpan);
}

export function panFromStart(chart: Chart, startRange: ZoomRange, deltaPx: number): void {
  const width = chart.chartArea ? chart.chartArea.right - chart.chartArea.left : 0;
  if (width <= 0) return;

  const indexShift = (-deltaPx / width) * (startRange.max - startRange.min);
  applyZoomRange(chart, startRange.min + indexShift, startRange.max + indexShift);
}

export function getPointRatio(chart: Chart, clientX: number, clientY: number): number | null {
  const { canvas, chartArea } = chart;
  if (!canvas || !chartArea) return null;

  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  if (x < chartArea.left || x > chartArea.right || y < chartArea.top || y > chartArea.bottom) {
    return null;
  }

  const width = chartArea.right - chartArea.left;
  return width > 0 ? clamp((x - chartArea.left) / width, 0, 1) : null;
}

export function resetChartZoom(chart: Chart): void {
  const xOpts = getXScaleOptions(chart);
  if (!xOpts) return;
  delete xOpts['min'];
  delete xOpts['max'];
  chart.update('none');
}
