import { Chart } from 'chart.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chartZoomPanPlugin, ChartZoomPluginOptions } from './chart-zoom-pan.plugin';

function createMockChart(options?: { labelCount?: number; zoom?: ChartZoomPluginOptions }): {
  chart: Chart;
  canvas: HTMLCanvasElement;
  updateSpy: ReturnType<typeof vi.fn>;
  xScaleOptions: Record<string, unknown>;
} {
  const labelCount = options?.labelCount ?? 20;
  const canvas = document.createElement('canvas');
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 400,
    bottom: 200,
    width: 400,
    height: 200,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });

  const xScaleOptions: Record<string, unknown> = {};
  const updateSpy = vi.fn();

  const chart = {
    canvas,
    chartArea: { left: 40, right: 360, top: 20, bottom: 180 },
    data: {
      labels: Array.from({ length: labelCount }, (_, i) => `Day ${i + 1}`),
      datasets: [],
    },
    scales: {
      x: { min: 0, max: labelCount - 1 },
    },
    options: {
      scales: { x: xScaleOptions },
      plugins: {
        zoom: options?.zoom ?? {
          pan: { enabled: true, mode: 'x' },
          zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'x' },
        },
      },
    },
    update: updateSpy,
  } as unknown as Chart;

  return { chart, canvas, updateSpy, xScaleOptions };
}

describe('chartZoomPanPlugin', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should zoom in on wheel scroll up and reset via chart.resetZoom()', () => {
    const { chart, canvas, updateSpy, xScaleOptions } = createMockChart({ labelCount: 20 });
    chartZoomPanPlugin.afterInit!(chart, {}, {});

    const wheelEvent = new WheelEvent('wheel', {
      deltaY: -100,
      clientX: 200,
      clientY: 100,
      cancelable: true,
    });
    canvas.dispatchEvent(wheelEvent);

    expect(wheelEvent.defaultPrevented).toBe(true);
    expect(typeof xScaleOptions['min']).toBe('number');
    expect(typeof xScaleOptions['max']).toBe('number');
    expect((xScaleOptions['max'] as number) - (xScaleOptions['min'] as number)).toBeLessThan(19);
    expect(updateSpy).toHaveBeenCalledWith('none');

    chart.resetZoom?.();
    expect(xScaleOptions['min']).toBeUndefined();
    expect(xScaleOptions['max']).toBeUndefined();

    chartZoomPanPlugin.afterDestroy!(chart, {}, {});
  });

  it('should pan horizontally on mouse drag when zoomed in', () => {
    const { chart, canvas, xScaleOptions } = createMockChart({ labelCount: 20 });
    xScaleOptions['min'] = 5;
    xScaleOptions['max'] = 15;
    chartZoomPanPlugin.afterInit!(chart, {}, {});

    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 200, clientY: 100 }));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 136, clientY: 100 }));
    window.dispatchEvent(new MouseEvent('mouseup'));

    expect(xScaleOptions['min']).toBeGreaterThan(5);
    expect(xScaleOptions['max']).toBeGreaterThan(15);

    chartZoomPanPlugin.afterDestroy!(chart, {}, {});
  });

  it('should zoom on two-finger touch pinch gesture', () => {
    const { chart, canvas, xScaleOptions } = createMockChart({ labelCount: 20 });
    chartZoomPanPlugin.afterInit!(chart, {}, {});

    const startEvent = new Event('touchstart', { cancelable: true }) as TouchEvent;
    Object.defineProperty(startEvent, 'touches', {
      value: [
        { clientX: 160, clientY: 100 },
        { clientX: 240, clientY: 100 },
      ],
    });
    canvas.dispatchEvent(startEvent);

    const moveEvent = new Event('touchmove', { cancelable: true }) as TouchEvent;
    Object.defineProperty(moveEvent, 'touches', {
      value: [
        { clientX: 120, clientY: 100 },
        { clientX: 280, clientY: 100 },
      ],
    });
    canvas.dispatchEvent(moveEvent);

    expect(moveEvent.defaultPrevented).toBe(true);
    expect(typeof xScaleOptions['min']).toBe('number');
    expect((xScaleOptions['max'] as number) - (xScaleOptions['min'] as number)).toBeLessThan(19);

    canvas.dispatchEvent(new Event('touchend'));
    chartZoomPanPlugin.afterDestroy!(chart, {}, {});
  });

  it('should remove event listeners cleanly on destroy', () => {
    const { chart, canvas, updateSpy } = createMockChart({ labelCount: 20 });
    chartZoomPanPlugin.afterInit!(chart, {}, {});
    chartZoomPanPlugin.afterDestroy!(chart, {}, {});

    canvas.dispatchEvent(
      new WheelEvent('wheel', { deltaY: -100, clientX: 200, clientY: 100, cancelable: true }),
    );
    expect(updateSpy).not.toHaveBeenCalled();
  });
});
