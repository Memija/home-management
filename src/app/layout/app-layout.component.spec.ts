import { ComponentFixture, TestBed, DeferBlockState } from '@angular/core/testing';
import { AppLayoutComponent } from './app-layout.component';
import { ThemeService } from '../services/theme.service';
import { SeasonService } from '../services/season.service';
import { LanguageService } from '../services/language.service';
import { FragmentNavigationService } from '../services/fragment-navigation.service';
import { Component, signal, WritableSignal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { vi } from 'vitest';

import { HeaderComponent } from '../shared/header/header.component';
import { FooterComponent } from '../shared/footer/footer.component';
import { MenuBarComponent } from '../shared/menu-bar/menu-bar.component';
import { NatureTreeComponent } from '../shared/nature-tree/nature-tree.component';
import { SeasonSwitcherComponent } from '../shared/season-switcher/season-switcher.component';

@Component({
  selector: 'app-header',
  standalone: true,
  template: '<div class="mock-header"></div>',
})
class MockHeaderComponent {}

@Component({
  selector: 'app-footer',
  standalone: true,
  template: '<div class="mock-footer"></div>',
})
class MockFooterComponent {}

@Component({
  selector: 'app-menu-bar',
  standalone: true,
  template: '<div class="mock-menu-bar"></div>',
})
class MockMenuBarComponent {}

@Component({
  selector: 'app-nature-tree',
  standalone: true,
  template: '<div class="mock-nature-tree"></div>',
})
class MockNatureTreeComponent {}

@Component({
  selector: 'app-season-switcher',
  standalone: true,
  template: '<div class="mock-season-switcher"></div>',
})
class MockSeasonSwitcherComponent {}

@Component({
  selector: 'app-router-outlet, router-outlet',
  standalone: true,
  template: '<div class="mock-router-outlet"></div>',
})
class MockRouterOutletComponent {}

describe('AppLayoutComponent', () => {
  let component: AppLayoutComponent;
  let fixture: ComponentFixture<AppLayoutComponent>;
  let mockThemeService: unknown;
  let natureTreeVisibleSignal: WritableSignal<boolean>;
  let performanceNoticeVisibleSignal: WritableSignal<boolean>;
  let seasonToastVisibleSignal: WritableSignal<boolean>;
  let dismissPerformanceNoticeSpy: ReturnType<typeof vi.fn>;
  let navigateToFragmentSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    TestBed.resetTestingModule();

    mockThemeService = {};
    natureTreeVisibleSignal = signal(false);
    performanceNoticeVisibleSignal = signal(false);
    seasonToastVisibleSignal = signal(false);
    dismissPerformanceNoticeSpy = vi.fn(() => performanceNoticeVisibleSignal.set(false));
    navigateToFragmentSpy = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [AppLayoutComponent],
      providers: [
        { provide: ThemeService, useValue: mockThemeService },
        {
          provide: SeasonService,
          useValue: {
            isNatureTreeVisible: natureTreeVisibleSignal,
            performanceNoticeVisible: performanceNoticeVisibleSignal,
            seasonToastVisible: seasonToastVisibleSignal,
            dismissPerformanceNotice: dismissPerformanceNoticeSpy,
          },
        },
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
        {
          provide: FragmentNavigationService,
          useValue: {
            navigateToFragment: navigateToFragmentSpy,
          },
        },
      ],
    })
      .overrideComponent(AppLayoutComponent, {
        remove: {
          imports: [
            RouterOutlet,
            HeaderComponent,
            FooterComponent,
            MenuBarComponent,
            NatureTreeComponent,
            SeasonSwitcherComponent,
          ],
        },
        add: {
          imports: [
            MockRouterOutletComponent,
            MockHeaderComponent,
            MockFooterComponent,
            MockMenuBarComponent,
            MockNatureTreeComponent,
            MockSeasonSwitcherComponent,
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AppLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize ThemeService on component creation', () => {
    const injectedService = TestBed.inject(ThemeService);
    expect(injectedService).toBe(mockThemeService);
  });

  it('should render core static components and omit nature tree by default', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.mock-header')).toBeTruthy();
    expect(compiled.querySelector('.mock-menu-bar')).toBeTruthy();
    expect(compiled.querySelector('.mock-router-outlet')).toBeTruthy();
    expect(compiled.querySelector('.mock-nature-tree')).toBeNull();
    expect(compiled.querySelector('.mock-season-switcher')).toBeNull();
    expect(compiled.querySelector('.performance-toast')).toBeNull();
  });

  it('should render deferred footer component when block resolves', async () => {
    const deferBlocks = await fixture.getDeferBlocks();

    expect(deferBlocks).toHaveLength(1);

    await deferBlocks[0].render(DeferBlockState.Complete);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.mock-footer')).toBeTruthy();
  });

  it('should render deferred nature tree when opted-in via SeasonService', async () => {
    natureTreeVisibleSignal.set(true);
    fixture.detectChanges();

    const deferBlocks = await fixture.getDeferBlocks();
    expect(deferBlocks).toHaveLength(2);

    await deferBlocks[0].render(DeferBlockState.Complete);
    await deferBlocks[1].render(DeferBlockState.Complete);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.mock-nature-tree')).toBeTruthy();
    // One-time seasonal toast stays hidden unless triggered by activation or season change
    expect(compiled.querySelector('.mock-season-switcher')).toBeNull();
    expect(compiled.querySelector('.mock-footer')).toBeTruthy();

    seasonToastVisibleSignal.set(true);
    fixture.detectChanges();
    expect(compiled.querySelector('.mock-season-switcher')).toBeTruthy();

    // Performance toast takes precedence so the two never overlap
    performanceNoticeVisibleSignal.set(true);
    fixture.detectChanges();
    expect(compiled.querySelector('.mock-season-switcher')).toBeNull();
    expect(compiled.querySelector('.performance-toast')).toBeTruthy();
  });

  it('should show a live toast when Nature Tree pauses for performance and allow opening settings or dismissing', () => {
    performanceNoticeVisibleSignal.set(true);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const toast = compiled.querySelector('.performance-toast') as HTMLElement;
    expect(toast).toBeTruthy();
    expect(toast.textContent).toContain('SETTINGS.NATURE_TREE_PAUSED_TITLE');

    const settingsBtn = toast.querySelector('.performance-toast-settings-btn') as HTMLButtonElement;
    settingsBtn.click();
    expect(dismissPerformanceNoticeSpy).toHaveBeenCalledTimes(1);
    expect(navigateToFragmentSpy).toHaveBeenCalledWith('/dashboard/settings', 'appearance-section');

    performanceNoticeVisibleSignal.set(true);
    fixture.detectChanges();
    const closeBtn = compiled.querySelector('.performance-toast-close-btn') as HTMLButtonElement;
    closeBtn.click();
    expect(dismissPerformanceNoticeSpy).toHaveBeenCalledTimes(2);
  });
});
