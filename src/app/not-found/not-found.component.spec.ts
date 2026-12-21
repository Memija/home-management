import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PLATFORM_ID, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundComponent } from './not-found.component';
import { ResolvedTheme, Theme, ThemeService } from '../services/theme.service';
import { LanguageService } from '../services/language.service';

describe('NotFoundComponent', () => {
  let component: NotFoundComponent;
  let fixture: ComponentFixture<NotFoundComponent>;

  beforeEach(async () => {
    vi.useFakeTimers();

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    await TestBed.configureTestingModule({
      imports: [NotFoundComponent],
      providers: [
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: ThemeService,
          useValue: {
            setTheme: vi.fn(),
            currentTheme: signal<Theme>('light'),
            resolvedTheme: signal<ResolvedTheme>('light'),
          },
        },
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NotFoundComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should render the 404 cinema stage, home type switcher, 3 station chapters, and autoplay', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-not-found-scene')).toBeTruthy();
    expect(compiled.querySelector('app-home-type-switcher')).toBeTruthy();
    expect(compiled.querySelector('app-theme-switcher')).toBeTruthy();
    expect(compiled.querySelectorAll('.home-type-btn')).toHaveLength(3);
    expect(compiled.querySelectorAll('.stage-chapter-btn')).toHaveLength(3);
    expect(component.activeStation()).toBe('water');
    expect(component.activeHome()).toBe('house');
    expect(component.isPlaying()).toBe(true);
  });

  it('should auto-cycle all 3 meters in house, then apartment, then villa, and loop back to house', () => {
    const expectedSequence: readonly { home: string; station: string }[] = [
      { home: 'house', station: 'water' },
      { home: 'house', station: 'heating' },
      { home: 'house', station: 'electricity' },
      { home: 'apartment', station: 'water' },
      { home: 'apartment', station: 'heating' },
      { home: 'apartment', station: 'electricity' },
      { home: 'villa', station: 'water' },
      { home: 'villa', station: 'heating' },
      { home: 'villa', station: 'electricity' },
      { home: 'house', station: 'water' },
    ];

    expectedSequence.forEach((step, idx) => {
      if (idx > 0) {
        vi.advanceTimersByTime(4500);
      }
      expect(component.activeHome()).toBe(step.home);
      expect(component.activeStation()).toBe(step.station);
    });
  });

  it('should keep the current dwelling when switching stations and lock dwelling when manually selected', () => {
    component.selectStation('electricity');
    expect(component.activeHome()).toBe('house');

    const homeBtns = fixture.nativeElement.querySelectorAll(
      '.home-type-btn',
    ) as NodeListOf<HTMLButtonElement>;
    homeBtns[1].click();
    fixture.detectChanges();

    expect(component.activeHome()).toBe('apartment');
    expect(fixture.nativeElement.querySelector('.iso-dwelling--apartment')).toBeTruthy();

    vi.advanceTimersByTime(4500);
    expect(component.activeStation()).toBe('water');
    expect(component.activeHome()).toBe('apartment');
  });

  it('should pause and resume playback and resume the full dwelling loop on play', () => {
    component.togglePlayback();
    expect(component.isPlaying()).toBe(false);

    vi.advanceTimersByTime(9000);
    expect(component.activeStation()).toBe('water');
    expect(component.activeHome()).toBe('house');

    component.selectStation('electricity');
    expect(component.activeStation()).toBe('electricity');
    expect(component.activeHome()).toBe('house');

    component.togglePlayback();
    expect(component.isPlaying()).toBe(true);
    vi.advanceTimersByTime(4500);
    expect(component.activeStation()).toBe('water');
    expect(component.activeHome()).toBe('apartment');
  });

  it('should strip query strings and hash fragments from the requested route readout', () => {
    const router = TestBed.inject(Router);
    Object.defineProperty(router, 'url', {
      value: '/unknown/meter?tab=1#top',
      configurable: true,
    });

    const freshFixture = TestBed.createComponent(NotFoundComponent);
    expect(freshFixture.componentInstance.requestedPath()).toBe('/unknown/meter');
    freshFixture.destroy();
  });

  it('should stay paused initially when prefers-reduced-motion is enabled', async () => {
    fixture.destroy();
    TestBed.resetTestingModule();

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    await TestBed.configureTestingModule({
      imports: [NotFoundComponent],
      providers: [
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: ThemeService,
          useValue: {
            setTheme: vi.fn(),
            currentTheme: signal<Theme>('light'),
            resolvedTheme: signal<ResolvedTheme>('light'),
          },
        },
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    const reducedFixture = TestBed.createComponent(NotFoundComponent);
    reducedFixture.detectChanges();
    expect(reducedFixture.componentInstance.isPlaying()).toBe(false);
    reducedFixture.destroy();
  });
});
