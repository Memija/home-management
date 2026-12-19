import { Chart, ChartType, Plugin } from 'chart.js';
import {
  ChartZoomPluginOptions,
  ZoomRange,
  clamp,
  getCurrentRange,
  getPointRatio,
  getZoomOptions,
  isZoomedIn,
  panFromStart,
  resetChartZoom,
  zoomAroundAnchor,
} from './chart-zoom-pan.utils';

export type { ChartZoomPluginOptions } from './chart-zoom-pan.utils';

declare module 'chart.js' {
  interface Chart {
    resetZoom?: () => void;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface PluginOptionsByType<TType extends ChartType> {
    zoom?: ChartZoomPluginOptions;
  }
}

interface ActiveDragState {
  startX: number;
  range: ZoomRange;
  moved: boolean;
}

interface ActivePinchState {
  initialDistance: number;
  anchorRatio: number;
  range: ZoomRange;
}

interface GestureState {
  mouseDrag: ActiveDragState | null;
  touchDrag: ActiveDragState | null;
  pinch: ActivePinchState | null;
}

const WHEEL_ZOOM_IN_FACTOR = 0.85;
const WHEEL_ZOOM_OUT_FACTOR = 1.15;
const MOUSE_PAN_THRESHOLD_PX = 3;
const TOUCH_PAN_THRESHOLD_PX = 8;

const cleanupHandlers = new WeakMap<Chart, () => void>();

function getTouchDistance(t1: Touch, t2: Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

function startDragPan(chart: Chart, clientX: number): ActiveDragState | null {
  const range = getCurrentRange(chart);
  if (!range || !isZoomedIn(chart, range)) return null;
  return { startX: clientX, range, moved: false };
}

function applyDragPan(
  chart: Chart,
  drag: ActiveDragState,
  clientX: number,
  thresholdPx: number,
): boolean {
  const deltaPx = clientX - drag.startX;
  if (!drag.moved && Math.abs(deltaPx) < thresholdPx) return false;
  drag.moved = true;
  panFromStart(chart, drag.range, deltaPx);
  return true;
}

function createPinchState(
  chart: Chart,
  canvas: HTMLCanvasElement,
  t1: Touch,
  t2: Touch,
): ActivePinchState | null {
  const range = getCurrentRange(chart);
  const initialDistance = getTouchDistance(t1, t2);
  if (!range || initialDistance <= 0) return null;

  const midX = (t1.clientX + t2.clientX) / 2;
  const rect = canvas.getBoundingClientRect();
  const area = chart.chartArea;
  const width = area ? area.right - area.left : rect.width;
  const anchorRatio = width > 0 ? clamp((midX - rect.left - (area?.left ?? 0)) / width, 0, 1) : 0.5;
  return { initialDistance, anchorRatio, range };
}

function handleWheelEvent(chart: Chart, event: WheelEvent): void {
  if (!getZoomOptions(chart)?.zoom?.wheel?.enabled) return;
  const ratio = getPointRatio(chart, event.clientX, event.clientY);
  const range = ratio !== null ? getCurrentRange(chart) : null;
  if (ratio === null || !range) return;

  event.preventDefault();
  const factor = event.deltaY > 0 ? WHEEL_ZOOM_OUT_FACTOR : WHEEL_ZOOM_IN_FACTOR;
  zoomAroundAnchor(chart, range, factor, ratio);
}

function handleMouseDown(chart: Chart, state: GestureState, event: MouseEvent): void {
  if (event.button !== 0 || !getZoomOptions(chart)?.pan?.enabled) return;
  if (getPointRatio(chart, event.clientX, event.clientY) === null) return;
  state.mouseDrag = startDragPan(chart, event.clientX);
}

function handleTouchStart(
  chart: Chart,
  canvas: HTMLCanvasElement,
  state: GestureState,
  event: TouchEvent,
): void {
  const opts = getZoomOptions(chart);
  if (event.touches.length === 2 && opts?.zoom?.pinch?.enabled) {
    state.pinch = createPinchState(chart, canvas, event.touches[0], event.touches[1]);
    state.touchDrag = null;
  } else if (event.touches.length === 1 && opts?.pan?.enabled) {
    state.touchDrag = startDragPan(chart, event.touches[0].clientX);
  }
}

function handleTouchMove(chart: Chart, state: GestureState, event: TouchEvent): void {
  if (state.pinch && event.touches.length === 2) {
    const dist = getTouchDistance(event.touches[0], event.touches[1]);
    if (dist <= 0) return;
    event.preventDefault();
    zoomAroundAnchor(
      chart,
      state.pinch.range,
      state.pinch.initialDistance / dist,
      state.pinch.anchorRatio,
    );
  } else if (state.touchDrag && event.touches.length === 1) {
    if (applyDragPan(chart, state.touchDrag, event.touches[0].clientX, TOUCH_PAN_THRESHOLD_PX)) {
      event.preventDefault();
    }
  }
}

function bindPointerListeners(
  chart: Chart,
  canvas: HTMLCanvasElement,
  state: GestureState,
): () => void {
  const onWheel = (e: WheelEvent): void => handleWheelEvent(chart, e);
  const onMouseDown = (e: MouseEvent): void => handleMouseDown(chart, state, e);
  const onMouseMove = (e: MouseEvent): void => {
    if (state.mouseDrag) applyDragPan(chart, state.mouseDrag, e.clientX, MOUSE_PAN_THRESHOLD_PX);
  };
  const onMouseUp = (): void => {
    state.mouseDrag = null;
  };

  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  return () => {
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
  };
}

function bindTouchListeners(
  chart: Chart,
  canvas: HTMLCanvasElement,
  state: GestureState,
): () => void {
  const onTouchStart = (e: TouchEvent): void => handleTouchStart(chart, canvas, state, e);
  const onTouchMove = (e: TouchEvent): void => handleTouchMove(chart, state, e);
  const onTouchEnd = (): void => {
    state.pinch = null;
    state.touchDrag = null;
  };

  canvas.addEventListener('touchstart', onTouchStart, { passive: true });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd);
  canvas.addEventListener('touchcancel', onTouchEnd);

  return () => {
    canvas.removeEventListener('touchstart', onTouchStart);
    canvas.removeEventListener('touchmove', onTouchMove);
    canvas.removeEventListener('touchend', onTouchEnd);
    canvas.removeEventListener('touchcancel', onTouchEnd);
  };
}

/**
 * Zero-dependency Chart.js X-axis zoom, pan, and touch pinch plugin.
 * Replaces both `chartjs-plugin-zoom` and `hammerjs` using standard Wheel, Mouse, and Touch events.
 */
export const chartZoomPanPlugin: Plugin = {
  id: 'zoom',

  afterInit(chart: Chart): void {
    chart.resetZoom = () => resetChartZoom(chart);
    if (!chart.canvas || typeof window === 'undefined') return;

    const state: GestureState = { mouseDrag: null, touchDrag: null, pinch: null };
    const unbindPointer = bindPointerListeners(chart, chart.canvas, state);
    const unbindTouch = bindTouchListeners(chart, chart.canvas, state);
    cleanupHandlers.set(chart, () => {
      unbindPointer();
      unbindTouch();
    });
  },

  afterDestroy(chart: Chart): void {
    cleanupHandlers.get(chart)?.();
    cleanupHandlers.delete(chart);
  },
};
