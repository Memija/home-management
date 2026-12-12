import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ChartConfiguration, ChartType } from 'chart.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChartCanvasDirective } from './chart-canvas.directive';

const { chartCtorMock, chartUpdateMock, chartDestroyMock } = vi.hoisted(() => ({
  chartCtorMock: vi.fn(),
  chartUpdateMock: vi.fn(),
  chartDestroyMock: vi.fn(),
}));

vi.mock('chart.js', () => {
  class MockChart {
    data: unknown;
    options: unknown;
    update = chartUpdateMock;
    destroy = chartDestroyMock;

    constructor(canvas: HTMLCanvasElement, config: { data: unknown; options: unknown }) {
      this.data = config.data;
      this.options = config.options;
      chartCtorMock(canvas, config);
    }
  }
  return { Chart: MockChart };
});

@Component({
  standalone: true,
  imports: [ChartCanvasDirective],
  template: `<canvas appBaseChart [data]="data()" [options]="options()" [type]="type()"></canvas>`,
})
class TestHostComponent {
  readonly data = signal<ChartConfiguration['data'] | undefined>({
    labels: ['Jan', 'Feb'],
    datasets: [{ data: [1, 2] }],
  });
  readonly options = signal<ChartConfiguration['options']>({ responsive: true });
  readonly type = signal<ChartType>('line');
}

describe('ChartCanvasDirective', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      {} as CanvasRenderingContext2D,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create, update, recreate on type change, and destroy Chart instance', () => {
    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    expect(chartCtorMock).toHaveBeenCalledTimes(1);

    const directive = fixture.debugElement.children[0].injector.get(ChartCanvasDirective);
    expect(directive.chart).toBeDefined();

    // Update data reactively
    fixture.componentInstance.data.set({
      labels: ['Jan', 'Feb', 'Mar'],
      datasets: [{ data: [1, 2, 3] }],
    });
    fixture.detectChanges();
    expect(chartUpdateMock).toHaveBeenCalledTimes(1);

    // Explicit update call
    directive.update('none');
    expect(chartUpdateMock).toHaveBeenCalledWith('none');

    // Type change recreates chart
    fixture.componentInstance.type.set('bar');
    fixture.detectChanges();
    expect(chartDestroyMock).toHaveBeenCalledTimes(1);
    expect(chartCtorMock).toHaveBeenCalledTimes(2);

    // Destroy cleans up chart
    fixture.destroy();
    expect(chartDestroyMock).toHaveBeenCalledTimes(2);
    expect(directive.chart).toBeUndefined();
  });

  it('should skip chart creation on server platform', () => {
    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    expect(chartCtorMock).not.toHaveBeenCalled();
  });

  it('should skip chart creation when 2D context is unavailable', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    expect(chartCtorMock).not.toHaveBeenCalled();
  });
});
