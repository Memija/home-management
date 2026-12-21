import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SeasonSwitcherComponent } from './season-switcher.component';
import { SeasonService, Season } from '../../services/season.service';
import { signal, WritableSignal, Pipe, PipeTransform } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TranslatePipe } from '../../pipes/translate.pipe';

@Pipe({
  name: 'translate',
  standalone: true,
})
class MockTranslatePipe implements PipeTransform {
  transform(key: string): string {
    return `${key}_TRANSLATED`;
  }
}

describe('SeasonSwitcherComponent', () => {
  let component: SeasonSwitcherComponent;
  let fixture: ComponentFixture<SeasonSwitcherComponent>;
  let mockSeasonService: {
    currentSeason: WritableSignal<Season>;
    disabled: WritableSignal<boolean>;
    isNatureTreeVisible: WritableSignal<boolean>;
    seasonToastVisible: WritableSignal<boolean>;
    seasonToastRevision: WritableSignal<number>;
    previousSeason: ReturnType<typeof vi.fn>;
    nextSeason: ReturnType<typeof vi.fn>;
    dismissSeasonToast: ReturnType<typeof vi.fn>;
  };
  let currentSeasonSignal: WritableSignal<Season>;
  let disabledSignal: WritableSignal<boolean>;
  let isNatureTreeVisibleSignal: WritableSignal<boolean>;
  let seasonToastVisibleSignal: WritableSignal<boolean>;
  let seasonToastRevisionSignal: WritableSignal<number>;

  beforeEach(async () => {
    vi.useFakeTimers();
    currentSeasonSignal = signal<Season>('summer');
    disabledSignal = signal<boolean>(false);
    isNatureTreeVisibleSignal = signal<boolean>(true);
    seasonToastVisibleSignal = signal<boolean>(true);
    seasonToastRevisionSignal = signal<number>(1);

    mockSeasonService = {
      currentSeason: currentSeasonSignal,
      disabled: disabledSignal,
      isNatureTreeVisible: isNatureTreeVisibleSignal,
      seasonToastVisible: seasonToastVisibleSignal,
      seasonToastRevision: seasonToastRevisionSignal,
      nextSeason: vi.fn(),
      previousSeason: vi.fn(),
      dismissSeasonToast: vi.fn(() => seasonToastVisibleSignal.set(false)),
    };

    await TestBed.configureTestingModule({
      imports: [SeasonSwitcherComponent, MockTranslatePipe],
      providers: [{ provide: SeasonService, useValue: mockSeasonService }],
    })
      .overrideComponent(SeasonSwitcherComponent, {
        remove: { imports: [TranslatePipe] },
        add: { imports: [MockTranslatePipe] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(SeasonSwitcherComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display the seasonal toast when tree is active and toast is triggered', () => {
    const toast = fixture.debugElement.query(By.css('.season-toast'));
    expect(toast).toBeTruthy();
  });

  it('should hide the toast when dismissed or when tree is inactive', () => {
    seasonToastVisibleSignal.set(false);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('.season-toast'))).toBeFalsy();

    seasonToastVisibleSignal.set(true);
    isNatureTreeVisibleSignal.set(false);
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('.season-toast'))).toBeFalsy();
  });

  it('should auto-dismiss after 6 seconds and reset the timer on revision updates', () => {
    vi.advanceTimersByTime(4000);
    expect(mockSeasonService.dismissSeasonToast).not.toHaveBeenCalled();

    // Consecutive season change resets timer
    seasonToastRevisionSignal.set(2);
    fixture.detectChanges();

    vi.advanceTimersByTime(4000);
    expect(mockSeasonService.dismissSeasonToast).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2000);
    expect(mockSeasonService.dismissSeasonToast).toHaveBeenCalledTimes(1);
  });

  it('should call previousSeason, nextSeason, and dismissSeasonToast on button clicks', () => {
    fixture.debugElement.query(By.css('.season-nav-btn.prev')).triggerEventHandler('click', null);
    expect(mockSeasonService.previousSeason).toHaveBeenCalledTimes(1);

    fixture.debugElement.query(By.css('.season-nav-btn.next')).triggerEventHandler('click', null);
    expect(mockSeasonService.nextSeason).toHaveBeenCalledTimes(1);

    fixture.debugElement.query(By.css('.season-close-btn')).triggerEventHandler('click', null);
    expect(mockSeasonService.dismissSeasonToast).toHaveBeenCalledTimes(1);
  });

  it('should display a single bespoke SVG icon for summer and winter', () => {
    currentSeasonSignal.set('summer');
    fixture.detectChanges();

    const summerIcons = fixture.debugElement.queryAll(By.css('.season-icon'));
    expect(summerIcons).toHaveLength(1);
    expect(summerIcons[0].nativeElement.classList.contains('season-icon--summer')).toBe(true);
    expect(summerIcons[0].nativeElement.querySelector('svg.brand-svg')).toBeTruthy();

    currentSeasonSignal.set('winter');
    fixture.detectChanges();

    const winterIcons = fixture.debugElement.queryAll(By.css('.season-icon'));
    expect(winterIcons).toHaveLength(1);
    expect(winterIcons[0].nativeElement.classList.contains('season-icon--winter')).toBe(true);
    expect(
      fixture.debugElement.query(By.css('.season-name')).nativeElement.textContent.trim(),
    ).toBe('SEASONS.WINTER.NAME_TRANSLATED');
  });

  it('should dynamically update the name and tagline when the season changes', () => {
    currentSeasonSignal.set('autumn');
    fixture.detectChanges();

    const nameEl = fixture.debugElement.query(By.css('.season-name'));
    const taglineEl = fixture.debugElement.query(By.css('.season-tagline'));

    expect(nameEl.nativeElement.textContent.trim()).toBe('SEASONS.AUTUMN.NAME_TRANSLATED');
    expect(taglineEl.nativeElement.textContent.trim()).toBe('SEASONS.AUTUMN.TAGLINE_TRANSLATED');

    currentSeasonSignal.set('spring');
    fixture.detectChanges();

    expect(nameEl.nativeElement.textContent.trim()).toBe('SEASONS.SPRING.NAME_TRANSLATED');
    expect(taglineEl.nativeElement.textContent.trim()).toBe('SEASONS.SPRING.TAGLINE_TRANSLATED');
  });

  it('should have localized aria-labels on navigation and dismiss buttons', () => {
    const prevButton = fixture.debugElement.query(By.css('.season-nav-btn.prev'));
    const nextButton = fixture.debugElement.query(By.css('.season-nav-btn.next'));
    const closeButton = fixture.debugElement.query(By.css('.season-close-btn'));

    expect(prevButton.nativeElement.getAttribute('aria-label')).toBe('SEASONS.PREVIOUS_TRANSLATED');
    expect(nextButton.nativeElement.getAttribute('aria-label')).toBe('SEASONS.NEXT_TRANSLATED');
    expect(closeButton.nativeElement.getAttribute('aria-label')).toBe(
      'NOTIFICATIONS.DISMISS_TRANSLATED',
    );
  });
});
