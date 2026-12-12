import { Chart } from 'chart.js';
import { describe, expect, it, vi } from 'vitest';
import {
  applyZoomRange,
  clamp,
  getCurrentRange,
  getPointRatio,
  isZoomedIn,
  panFromStart,
  resetChartZoom,
  zoomAroundAnchor,
} from './chart-zoom-pan.utils';

function createChartStub(labelCount = 10): {
  chart: Chart;
  xOpts: Record<string, unknown>;
  updateSpy: ReturnType<typeof vi.fn>;
} {
  const xOpts: Record<string, unknown> = {};
  const updateSpy = vi.fn();
  const canvas = {
    getBoundingClientRect: () => ({ left: 10, top: 20, right: 210, bottom: 120 }),
  };

  const chart = {
    canvas,
    chartArea: { left: 20, right: 180, top: 10, bottom: 90 },
    data: { labels: Array.from({ length: labelCount }, (_, i) => `P${i}`) },
    scales: { x: { min: 0, max: labelCount - 1 } },
    options: { scales: { x: xOpts }, plugins: {} },
    update: updateSpy,
  } as unknown as Chart;

  return { chart, xOpts, updateSpy };
}

describe('chart-zoom-pan.utils', () => {
  it('should clamp numbers and report zoomed-in state accurately', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
    expect(clamp(4, 0, 10)).toBe(4);

    const { chart } = createChartStub(10);
    expect(isZoomedIn(chart, { min: 0, max: 9 })).toBe(false);
    expect(isZoomedIn(chart, { min: 2, max: 7 })).toBe(true);
  });

  it('should return null range when label count is too small to zoom', () => {
    const { chart } = createChartStub(2);
    expect(getCurrentRange(chart)).toBeNull();
  });

  it('should clamp applied range bounds and clear options when zoomed fully out', () => {
    const { chart, xOpts, updateSpy } = createChartStub(10);

    applyZoomRange(chart, 2, 6);
    expect(xOpts['min']).toBe(2);
    expect(xOpts['max']).toBe(6);
    expect(updateSpy).toHaveBeenCalledWith('none');

    applyZoomRange(chart, -5, 20);
    expect(xOpts['min']).toBeUndefined();
    expect(xOpts['max']).toBeUndefined();
  });

  it('should zoom around anchor, pan from start range, and reset zoom cleanly', () => {
    const { chart, xOpts } = createChartStub(20);

    zoomAroundAnchor(chart, { min: 0, max: 19 }, 0.5, 0.5);
    expect((xOpts['max'] as number) - (xOpts['min'] as number)).toBeLessThan(19);

    panFromStart(chart, { min: 5, max: 13 }, -40);
    expect(xOpts['min']).toBeGreaterThan(5);

    resetChartZoom(chart);
    expect(xOpts['min']).toBeUndefined();
    expect(xOpts['max']).toBeUndefined();
  });

  it('should compute point ratio inside chartArea and return null outside', () => {
    const { chart } = createChartStub(10);
    // canvas.left = 10, chartArea.left = 20..180 (width 160), canvas.top = 20, chartArea.top = 10..90
    expect(getPointRatio(chart, 110, 60)).toBeCloseTo(0.5, 5);
    expect(getPointRatio(chart, 5, 60)).toBeNull();
    expect(getPointRatio(chart, 110, 200)).toBeNull();
  });
});
