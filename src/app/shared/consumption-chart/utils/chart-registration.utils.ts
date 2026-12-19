import {
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { ChartCanvasDirective } from '../directives/chart-canvas.directive';
import { registerChartPlugins } from '../plugins/chart-plugins';

let chartPluginsRegistered = false;

export function ensureChartPluginsRegistered(): void {
  if (chartPluginsRegistered) return;
  chartPluginsRegistered = true;
  Chart.register(
    LineController,
    LineElement,
    PointElement,
    CategoryScale,
    LinearScale,
    Tooltip,
    Legend,
    Filler,
  );
  registerChartPlugins();
}

export function clearChartActiveElements(chartDirective: ChartCanvasDirective | undefined): void {
  const chartInstance = chartDirective?.chart;
  if (chartInstance && typeof chartInstance.setActiveElements === 'function') {
    chartInstance.setActiveElements([]);
    chartInstance.tooltip?.setActiveElements?.([], { x: 0, y: 0 });
    chartInstance.update('none');
  }
}
