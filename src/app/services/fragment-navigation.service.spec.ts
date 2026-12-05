import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FragmentNavigationService } from './fragment-navigation.service';

describe('FragmentNavigationService', () => {
  let service: FragmentNavigationService;
  let routerNavigateSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    routerNavigateSpy = vi.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        FragmentNavigationService,
        { provide: Router, useValue: { navigate: routerNavigateSpy } },
      ],
    });

    service = TestBed.inject(FragmentNavigationService);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should navigate to route with fragment, invoke onNavigated, and scroll smoothly to target', async () => {
    vi.useFakeTimers();
    const onNavigated = vi.fn();
    const mockElement = document.createElement('section');
    mockElement.scrollIntoView = () => undefined;
    const scrollSpy = vi.spyOn(mockElement, 'scrollIntoView');
    vi.spyOn(document, 'getElementById').mockReturnValue(mockElement);

    const result = await service.navigateToFragment(
      '/dashboard/water',
      'predictions-section',
      onNavigated,
    );

    expect(result).toBe(true);
    expect(routerNavigateSpy).toHaveBeenCalledWith(['/dashboard/water'], {
      fragment: 'predictions-section',
    });
    expect(onNavigated).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(100);
    expect(document.getElementById).toHaveBeenCalledWith('predictions-section');
    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
  });

  it('should not invoke onNavigated or scroll when navigation is cancelled by a guard', async () => {
    vi.useFakeTimers();
    routerNavigateSpy.mockResolvedValueOnce(false);
    const onNavigated = vi.fn();
    const getElementSpy = vi.spyOn(document, 'getElementById');
    getElementSpy.mockClear();

    const result = await service.navigateToFragment(
      '/dashboard/heating',
      'predictions-section',
      onNavigated,
    );

    vi.advanceTimersByTime(500);

    expect(result).toBe(false);
    expect(onNavigated).not.toHaveBeenCalled();
    expect(getElementSpy).not.toHaveBeenCalled();
  });

  it('should retry until a deferred fragment mounts and re-scroll once if layout shifts', async () => {
    vi.useFakeTimers();
    const mockElement = document.createElement('section');
    document.body.appendChild(mockElement);
    let currentOffsetTop = 100;
    Object.defineProperty(mockElement, 'offsetTop', {
      get: () => currentOffsetTop,
      configurable: true,
    });
    mockElement.scrollIntoView = () => undefined;
    const scrollSpy = vi.spyOn(mockElement, 'scrollIntoView');

    vi.spyOn(document, 'getElementById')
      .mockReturnValueOnce(null)
      .mockReturnValueOnce(null)
      .mockReturnValue(mockElement);

    try {
      await service.navigateToFragment('/dashboard/electricity', 'predictions-section');

      vi.advanceTimersByTime(200);
      expect(scrollSpy).not.toHaveBeenCalled();

      vi.advanceTimersByTime(100);
      expect(scrollSpy).toHaveBeenCalledTimes(1);

      currentOffsetTop = 640;
      vi.advanceTimersByTime(350);
      expect(scrollSpy).toHaveBeenCalledTimes(2);
    } finally {
      mockElement.remove();
    }
  });
});
