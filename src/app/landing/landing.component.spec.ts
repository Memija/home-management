import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LandingComponent } from './landing.component';
import { ThemeService, Theme } from '../services/theme.service';
import { LanguageService } from '../services/language.service';
import { PLATFORM_ID, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { vi, afterEach, describe, it, expect, beforeEach } from 'vitest';

describe('LandingComponent', () => {
  let component: LandingComponent;
  let fixture: ComponentFixture<LandingComponent>;
  let themeServiceMock: {
    setTheme: ReturnType<typeof vi.fn>;
    currentTheme: import('@angular/core').WritableSignal<Theme>;
    resolvedTheme: import('@angular/core').WritableSignal<Theme>;
  };
  let languageServiceMock: {
    translate: ReturnType<typeof vi.fn>;
    currentLang: import('@angular/core').WritableSignal<string>;
  };
  let intersectionObserverMock: {
    observe: (target: Element) => void;
    unobserve: (target: Element) => void;
    disconnect: () => void;
  };

  let observerCallback: IntersectionObserverCallback;

  beforeEach(async () => {
    themeServiceMock = {
      setTheme: vi.fn(),
      currentTheme: signal<Theme>('light'),
      resolvedTheme: signal<Theme>('light'),
    };

    languageServiceMock = {
      translate: vi.fn().mockImplementation((key: string) => `translated_${key}`),
      currentLang: signal('en'),
    };

    intersectionObserverMock = {
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn(),
    };

    class MockIntersectionObserver implements IntersectionObserver {
      readonly root: Element | Document | null = null;
      readonly rootMargin: string = '';
      readonly scrollMargin: string = '';
      readonly thresholds: readonly number[] = [];
      observe = (target: Element): void => {
        intersectionObserverMock.observe(target);
      };
      unobserve = (target: Element): void => {
        intersectionObserverMock.unobserve(target);
      };
      disconnect = (): void => {
        intersectionObserverMock.disconnect();
      };
      takeRecords = (): IntersectionObserverEntry[] => [];
      constructor(callback: IntersectionObserverCallback) {
        observerCallback = callback;
      }
    }
    window.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;

    await TestBed.configureTestingModule({
      imports: [LandingComponent],
      providers: [
        provideRouter([]),
        { provide: ThemeService, useValue: themeServiceMock },
        { provide: LanguageService, useValue: languageServiceMock },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LandingComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    fixture?.destroy();
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Theme Switcher', () => {
    it('should render the theme switcher dropdown in the landing toolbar', () => {
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('app-theme-switcher')).toBeTruthy();
    });
  });

  describe('Hero Interactive Stage', () => {
    it('should render the isometric hero stage with three utility chapters', () => {
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('app-hero-stage')).toBeTruthy();
      const tabs = compiled.querySelectorAll('.stage-chapter-btn');
      expect(tabs).toHaveLength(3);
    });
  });

  describe('Landing Footer', () => {
    it('should render the shared full multi-column footer', () => {
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('app-footer .app-footer--full')).toBeTruthy();
      expect(compiled.querySelectorAll('app-footer .footer-col')).toHaveLength(3);
    });
  });

  describe('Hero Highlights Grid', () => {
    it('should have 4 highlight cards configured', () => {
      expect(component['highlightKeys']).toHaveLength(4);
      expect(component['highlightKeys'][0].titleKey).toBe('LANDING.HIGHLIGHTS.LOCAL_TITLE');
      expect(component['highlightKeys'][1].titleKey).toBe('LANDING.HIGHLIGHTS.PREDICT_TITLE');
      expect(component['highlightKeys'][2].titleKey).toBe('LANDING.HIGHLIGHTS.UNIFIED_TITLE');
      expect(component['highlightKeys'][3].titleKey).toBe('LANDING.HIGHLIGHTS.PRIVACY_TITLE');
    });

    it('should render highlight cards with titles and tags', () => {
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      const cards = compiled.querySelectorAll('.highlight-card');
      expect(cards).toHaveLength(4);
    });
  });

  describe('Scroll and Viewport', () => {
    it('should set element as visible when intersected', async () => {
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 100));

      const observerDiv = document.createElement('div');
      observerDiv.setAttribute('data-animate', 'test-id');

      const mockEntry = {
        isIntersecting: true,
        target: observerDiv,
      } as unknown as IntersectionObserverEntry;

      observerCallback([mockEntry], {} as IntersectionObserver);

      expect(component['isVisible']()['test-id']).toBe(true);
    });

    it('should not update visibility if element is not intersecting', async () => {
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 100));

      const observerDiv = document.createElement('div');
      observerDiv.setAttribute('data-animate', 'test-id');

      const mockEntry = {
        isIntersecting: false,
        target: observerDiv,
      } as unknown as IntersectionObserverEntry;

      observerCallback([mockEntry], {} as IntersectionObserver);

      expect(component['isVisible']()['test-id']).toBeUndefined();
    });

    it('should handle missing data-animate attribute gracefully', async () => {
      fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 100));

      const observerDiv = document.createElement('div');

      const mockEntry = {
        isIntersecting: true,
        target: observerDiv,
      } as unknown as IntersectionObserverEntry;

      observerCallback([mockEntry], {} as IntersectionObserver);

      expect(Object.keys(component['isVisible']())).toHaveLength(0);
    });

    it('should update scrollY and isScrolled on window scroll', () => {
      fixture.detectChanges();
      Object.defineProperty(window, 'scrollY', { value: 100, writable: true, configurable: true });
      component.onScroll();

      expect(component['scrollY']()).toBe(100);
      expect(component['isScrolled']()).toBe(true);
    });
  });

  describe('Server-side Rendering', () => {
    it('should not initialize IntersectionObserver if not in browser environment', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [LandingComponent],
        providers: [
          provideRouter([]),
          { provide: ThemeService, useValue: themeServiceMock },
          { provide: LanguageService, useValue: languageServiceMock },
          { provide: PLATFORM_ID, useValue: 'server' },
        ],
      }).compileComponents();

      const fixtureServer = TestBed.createComponent(LandingComponent);
      const componentServer = fixtureServer.componentInstance;

      vi.spyOn(
        componentServer as unknown as { setupIntersectionObserver: () => void },
        'setupIntersectionObserver',
      ).mockImplementation(() => {
        /* noop */
      });

      fixtureServer.detectChanges();

      expect(componentServer['setupIntersectionObserver']).not.toHaveBeenCalled();
    });
  });

  describe('Observables lifecycle', () => {
    it('should disconnect observer on destroy', () => {
      fixture.detectChanges();
      component.ngOnDestroy();
      expect(intersectionObserverMock.disconnect).toHaveBeenCalled();
    });
  });
});
