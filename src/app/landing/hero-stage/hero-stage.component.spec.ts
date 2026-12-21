import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PLATFORM_ID, signal } from '@angular/core';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { HeroStageComponent } from './hero-stage.component';
import { LanguageService } from '../../services/language.service';

describe('HeroStageComponent', () => {
  let component: HeroStageComponent;
  let fixture: ComponentFixture<HeroStageComponent>;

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
      imports: [HeroStageComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeroStageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should render isometric blueprint, 3 chapters, and start autoplaying on browser', () => {
    expect(component['activeUtility']()).toBe('water');
    expect(component['isPlaying']()).toBe(true);

    const chapters = fixture.nativeElement.querySelectorAll('.stage-chapter-btn');
    expect(chapters).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('.iso-home-svg')).toBeTruthy();
  });

  it('should cycle water, heating, electricity for house, then apartment, then villa, and loop back', () => {
    const expectedSequence: readonly { home: string; utility: string }[] = [
      { home: 'house', utility: 'water' },
      { home: 'house', utility: 'heating' },
      { home: 'house', utility: 'electricity' },
      { home: 'apartment', utility: 'water' },
      { home: 'apartment', utility: 'heating' },
      { home: 'apartment', utility: 'electricity' },
      { home: 'villa', utility: 'water' },
      { home: 'villa', utility: 'heating' },
      { home: 'villa', utility: 'electricity' },
      { home: 'house', utility: 'water' },
    ];

    expectedSequence.forEach((step, idx) => {
      if (idx > 0) {
        vi.advanceTimersByTime(4500);
      }
      expect(component['activeHome']()).toBe(step.home);
      expect(component['activeUtility']()).toBe(step.utility);
    });
  });

  it('should keep the current dwelling when clicking utility chapters', () => {
    component['selectUtility']('heating');
    expect(component['activeHome']()).toBe('house');

    component['selectUtility']('electricity');
    expect(component['activeHome']()).toBe('house');
  });

  it('should allow manual home type selection and keep that dwelling active during cycling', () => {
    const homeBtns = fixture.nativeElement.querySelectorAll(
      '.home-type-btn',
    ) as NodeListOf<HTMLButtonElement>;
    expect(homeBtns).toHaveLength(3);

    homeBtns[1].click();
    fixture.detectChanges();

    expect(component['activeHome']()).toBe('apartment');
    expect(fixture.nativeElement.querySelector('.iso-dwelling--apartment')).toBeTruthy();

    vi.advanceTimersByTime(4500 * 3);
    expect(component['activeUtility']()).toBe('water');
    expect(component['activeHome']()).toBe('apartment');
  });

  it('should pause and resume playback and resume the full dwelling loop on play', () => {
    component['togglePlayback']();
    expect(component['isPlaying']()).toBe(false);

    vi.advanceTimersByTime(9000);
    expect(component['activeUtility']()).toBe('water');
    expect(component['activeHome']()).toBe('house');

    component['selectUtility']('electricity');
    expect(component['activeUtility']()).toBe('electricity');
    expect(component['activeHome']()).toBe('house');

    component['togglePlayback']();
    expect(component['isPlaying']()).toBe(true);

    vi.advanceTimersByTime(4500);
    expect(component['activeUtility']()).toBe('water');
    expect(component['activeHome']()).toBe('apartment');
  });

  it('should allow manual chapter selection and update the active circuit', () => {
    component['selectUtility']('electricity');
    fixture.detectChanges();

    expect(component['activeUtility']()).toBe('electricity');
    const activeCircuit = fixture.nativeElement.querySelector('.circuit--electricity');
    expect(activeCircuit?.classList.contains('circuit-active')).toBe(true);
  });

  it('should respect prefers-reduced-motion by staying paused initially', async () => {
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
      imports: [HeroStageComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    const reducedFixture = TestBed.createComponent(HeroStageComponent);
    reducedFixture.detectChanges();
    expect(reducedFixture.componentInstance['isPlaying']()).toBe(false);
    reducedFixture.destroy();
  });

  it('should not start autoplay timer during SSR', async () => {
    fixture.destroy();
    TestBed.resetTestingModule();

    await TestBed.configureTestingModule({
      imports: [HeroStageComponent],
      providers: [
        { provide: PLATFORM_ID, useValue: 'server' },
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    const ssrFixture = TestBed.createComponent(HeroStageComponent);
    ssrFixture.detectChanges();
    expect(ssrFixture.componentInstance['isPlaying']()).toBe(false);
    ssrFixture.destroy();
  });
});
