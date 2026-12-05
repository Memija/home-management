import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, vi } from 'vitest';
import { HeaderComponent } from './header.component';
import { Router } from '@angular/router';
import { DemoService } from '../../services/demo.service';
import { NotificationService, Notification } from '../../services/notification.service';
import { ThemeService } from '../../services/theme.service';
import { LanguageService } from '../../services/language.service';
import { AuthService } from '../../services/auth.service';
import { HybridStorageService } from '../../services/hybrid-storage.service';
import { signal, computed, Component, NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { LanguageSwitcherComponent } from '../../components/language-switcher/language-switcher.component';
import { AuthButtonComponent } from '../../components/auth-button/auth-button.component';

@Component({
  selector: 'app-language-switcher',
  standalone: true,
  template: '',
})
class MockLanguageSwitcherComponent {}

@Component({
  selector: 'app-auth-button',
  standalone: true,
  template: '',
})
class MockAuthButtonComponent {}

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let router: import('@angular/router').Router;
  let themeService: import('../../services/theme.service').ThemeService;

  // Mock signals
  const currentThemeSignal = signal<'light' | 'dark' | 'system'>('system');
  const resolvedThemeSignal = signal<'light' | 'dark'>('light');
  const notificationsSignal = signal<Notification[]>([]);
  const currentLangSignal = signal<'en' | 'de'>('en');

  beforeEach(async () => {
    // Create spies for services
    const routerSpy = { navigate: vi.fn().mockResolvedValue(true) };
    const demoSpy = {
      deactivateDemo: vi.fn(),
      isDemoMode: vi.fn().mockReturnValue(false),
    };

    // NotificationService mock
    const notificationSpy = {
      dismissNotification: vi.fn(),
      notifications: computed(() => notificationsSignal()),
    };

    // ThemeService mock
    const themeSpy = {
      setTheme: vi.fn(),
      currentTheme: currentThemeSignal,
      resolvedTheme: resolvedThemeSignal,
    };

    // LanguageService mock
    const languageSpy = {
      translate: vi.fn().mockImplementation((key: string) => {
        if (key === 'SETTINGS.THEME_LIGHT') return 'Light';
        if (key === 'SETTINGS.THEME_DARK') return 'Dark';
        if (key === 'SETTINGS.THEME_SYSTEM') return 'System';
        return key;
      }),
      currentLang: currentLangSignal,
      setLanguage: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [HeaderComponent, NoopAnimationsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: DemoService, useValue: demoSpy },
        { provide: NotificationService, useValue: notificationSpy },
        { provide: ThemeService, useValue: themeSpy },
        { provide: LanguageService, useValue: languageSpy },
      ],
    })
      .overrideComponent(HeaderComponent, {
        remove: { imports: [LanguageSwitcherComponent, AuthButtonComponent] },
        add: { imports: [MockLanguageSwitcherComponent, MockAuthButtonComponent] },
      })
      .overrideTemplate(HeaderComponent, '')
      .compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;

    router = TestBed.inject(Router);
    themeService = TestBed.inject(ThemeService);

    // Reset signals before each test
    currentThemeSignal.set('system');
    resolvedThemeSignal.set('light');
    notificationsSignal.set([]);
    currentLangSignal.set('en');

    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Theme Logic', () => {
    it('should cycle themes correctly: system -> light -> dark -> system', () => {
      // Initial state is system (set in beforeEach)

      // 1. system -> light
      currentThemeSignal.set('system');
      component['cycleTheme']();
      expect(themeService.setTheme).toHaveBeenCalledWith('light');

      // 2. light -> dark
      currentThemeSignal.set('light');
      component['cycleTheme']();
      expect(themeService.setTheme).toHaveBeenCalledWith('dark');

      // 3. dark -> system
      currentThemeSignal.set('dark');
      component['cycleTheme']();
      expect(themeService.setTheme).toHaveBeenCalledWith('system');
    });

    it('should return correct theme title', () => {
      // Case 1: System (Light)
      currentThemeSignal.set('system');
      resolvedThemeSignal.set('light');
      expect(component['getThemeTitle']()).toBe('System (Light)');

      // Case 2: System (Dark)
      currentThemeSignal.set('system');
      resolvedThemeSignal.set('dark');
      expect(component['getThemeTitle']()).toBe('System (Dark)');

      // Case 3: Light
      currentThemeSignal.set('light');
      expect(component['getThemeTitle']()).toBe('Light');

      // Case 4: Dark
      currentThemeSignal.set('dark');
      expect(component['getThemeTitle']()).toBe('Dark');
    });
  });

  describe('Notifications', () => {
    it('should toggle notification panel', () => {
      expect(component['isNotificationPanelOpen']()).toBe(false);

      component['toggleNotificationPanel']();
      expect(component['isNotificationPanelOpen']()).toBe(true);

      component['toggleNotificationPanel']();
      expect(component['isNotificationPanelOpen']()).toBe(false);
    });

    it('should navigate to notification route and handle fragments', async () => {
      vi.useFakeTimers();
      const notification: Notification = {
        id: '1',
        type: 'info',
        titleKey: 'Title',
        messageKey: 'Message',
        priority: 'low',
        dismissible: true,
        route: '/target-route',
        fragment: 'target-fragment',
      };

      // Mock document.getElementById and scrollIntoView
      const mockElement = document.createElement('div');
      mockElement.scrollIntoView = () => undefined;
      vi.spyOn(mockElement, 'scrollIntoView');
      vi.spyOn(document, 'getElementById').mockReturnValue(mockElement);

      component['isNotificationPanelOpen'].set(true);

      component['navigateToNotification'](notification);

      // Should close panel
      expect(component['isNotificationPanelOpen']()).toBe(false);

      // Should navigate
      expect(router.navigate).toHaveBeenCalledWith(['/target-route'], {
        fragment: 'target-fragment',
      });

      // Run pending promises (router.navigate.then)
      await Promise.resolve();

      // Advance time to trigger setTimeout
      vi.advanceTimersByTime(200);

      expect(document.getElementById).toHaveBeenCalledWith('target-fragment');
      expect(mockElement.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
      expect(TestBed.inject(NotificationService).dismissNotification).not.toHaveBeenCalled();

      vi.useRealTimers();
    });

    it('should dismiss motivation notification upon navigation and scroll to predictions-section', async () => {
      vi.useFakeTimers();
      const notificationService = TestBed.inject(NotificationService);
      const notification: Notification = {
        id: 'water-motivation',
        type: 'motivation',
        category: 'water',
        accent: 'saving',
        titleKey: 'MOTIVATION.WATER.SAVING_TITLE',
        messageKey: 'MOTIVATION.WATER.SAVING_1',
        priority: 'low',
        dismissible: true,
        route: '/dashboard/water',
        fragment: 'predictions-section',
      };

      const mockElement = document.createElement('section');
      mockElement.scrollIntoView = () => undefined;
      vi.spyOn(mockElement, 'scrollIntoView');
      vi.spyOn(document, 'getElementById').mockReturnValue(mockElement);

      component['navigateToNotification'](notification);
      await Promise.resolve();

      expect(router.navigate).toHaveBeenCalledWith(['/dashboard/water'], {
        fragment: 'predictions-section',
      });
      expect(notificationService.dismissNotification).toHaveBeenCalledWith('water-motivation');

      vi.advanceTimersByTime(100);
      expect(document.getElementById).toHaveBeenCalledWith('predictions-section');
      expect(mockElement.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });

      vi.useRealTimers();
    });

    it('should NOT dismiss motivation notification or scroll when navigation is cancelled by a guard', async () => {
      vi.useFakeTimers();
      const notificationService = TestBed.inject(NotificationService);
      vi.mocked(router.navigate).mockResolvedValueOnce(false);
      const getElementSpy = vi.spyOn(document, 'getElementById');
      getElementSpy.mockClear();

      const notification: Notification = {
        id: 'heating-motivation',
        type: 'motivation',
        category: 'heating',
        accent: 'spike',
        titleKey: 'MOTIVATION.HEATING.SPIKE_TITLE',
        messageKey: 'MOTIVATION.HEATING.SPIKE_1',
        priority: 'medium',
        dismissible: true,
        route: '/dashboard/heating',
        fragment: 'predictions-section',
      };

      component['navigateToNotification'](notification);
      await Promise.resolve();
      vi.advanceTimersByTime(500);

      expect(notificationService.dismissNotification).not.toHaveBeenCalled();
      expect(getElementSpy).not.toHaveBeenCalled();

      vi.useRealTimers();
    });

    it('should retry scrolling until a deferred fragment element mounts and re-scroll if layout shifts', async () => {
      vi.useFakeTimers();
      const notification: Notification = {
        id: 'electricity-motivation',
        type: 'motivation',
        category: 'electricity',
        accent: 'saving',
        titleKey: 'MOTIVATION.ELECTRICITY.SAVING_TITLE',
        messageKey: 'MOTIVATION.ELECTRICITY.SAVING_1',
        priority: 'low',
        dismissible: true,
        route: '/dashboard/electricity',
        fragment: 'predictions-section',
      };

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
        component['navigateToNotification'](notification);
        await Promise.resolve();

        // First two checks: deferred element not mounted yet
        vi.advanceTimersByTime(200);
        expect(scrollSpy).not.toHaveBeenCalled();

        // Third check (300ms): element mounted -> scrolls immediately
        vi.advanceTimersByTime(100);
        expect(scrollSpy).toHaveBeenCalledTimes(1);

        // Simulate deferred chart above the panel expanding and shifting offsetTop
        currentOffsetTop = 620;
        vi.advanceTimersByTime(350);
        expect(scrollSpy).toHaveBeenCalledTimes(2);
      } finally {
        mockElement.remove();
        vi.useRealTimers();
      }
    });

    it('should not navigate if no route is provided', () => {
      const notification: Notification = {
        id: '1',
        type: 'info',
        titleKey: 'Title',
        messageKey: 'Message',
        priority: 'low',
        dismissible: true,
      };

      component['navigateToNotification'](notification);

      expect(router.navigate).not.toHaveBeenCalled();
      expect(component['isNotificationPanelOpen']()).toBe(false); // Should still close panel
    });

    it('should close notification panel when clicking outside', () => {
      component['isNotificationPanelOpen'].set(true);
      fixture.detectChanges();

      // Create a click event on document body
      const event = new MouseEvent('click', { bubbles: true });
      document.dispatchEvent(event);
      fixture.detectChanges();

      expect(component['isNotificationPanelOpen']()).toBe(false);
    });

    it('should NOT close notification panel when clicking inside', () => {
      component['isNotificationPanelOpen'].set(true);
      fixture.detectChanges();

      // Click on the component's element
      const element = fixture.nativeElement;
      const event = new MouseEvent('click', { bubbles: true });
      element.dispatchEvent(event);
      fixture.detectChanges();

      expect(component['isNotificationPanelOpen']()).toBe(true);
    });

    it('should render category icons, status icons, and semantic color classes in header dropdown', async () => {
      TestBed.resetTestingModule();

      const dismissSpy = vi.fn();
      const navigateSpy = vi.fn().mockResolvedValue(true);
      const templateNotifications = signal<Notification[]>([
        {
          id: 'water-motivation',
          type: 'motivation',
          category: 'water',
          accent: 'saving',
          titleKey: 'MOTIVATION.WATER.SAVING_TITLE',
          messageKey: 'MOTIVATION.WATER.SAVING_1',
          priority: 'low',
          dismissible: true,
          route: '/dashboard/water',
          fragment: 'predictions-section',
        },
        {
          id: 'electricity-motivation',
          type: 'motivation',
          category: 'electricity',
          accent: 'spike',
          titleKey: 'MOTIVATION.ELECTRICITY.SPIKE_TITLE',
          messageKey: 'MOTIVATION.ELECTRICITY.SPIKE_1',
          priority: 'medium',
          dismissible: true,
          route: '/dashboard/electricity',
          fragment: 'predictions-section',
        },
        {
          id: 'address-missing',
          type: 'initial',
          category: 'address',
          accent: 'address',
          titleKey: 'NOTIFICATIONS.ADDRESS_MISSING_TITLE',
          messageKey: 'NOTIFICATIONS.ADDRESS_MISSING_MESSAGE',
          priority: 'medium',
          dismissible: true,
          route: '/dashboard/settings',
          fragment: 'address-section',
        },
      ]);

      await TestBed.configureTestingModule({
        imports: [HeaderComponent, NoopAnimationsModule],
        providers: [
          { provide: Router, useValue: { url: '/dashboard', navigate: navigateSpy } },
          {
            provide: DemoService,
            useValue: {
              isDemoMode: signal(false),
              isLoading: signal(false),
              activateDemo: vi.fn(),
              deactivateDemo: vi.fn(),
            },
          },
          {
            provide: NotificationService,
            useValue: {
              dismissNotification: dismissSpy,
              notifications: computed(() => templateNotifications()),
            },
          },
          {
            provide: ThemeService,
            useValue: {
              setTheme: vi.fn(),
              currentTheme: signal<'light' | 'dark' | 'system'>('light'),
              resolvedTheme: signal<'light' | 'dark'>('light'),
            },
          },
          {
            provide: LanguageService,
            useValue: {
              translate: (key: string) => key,
              currentLang: signal<'en' | 'de'>('en'),
            },
          },
          { provide: AuthService, useValue: { isAuthenticated: signal(false) } },
          { provide: HybridStorageService, useValue: { hasUserContent: signal(true) } },
        ],
      })
        .overrideComponent(HeaderComponent, {
          remove: { imports: [LanguageSwitcherComponent, AuthButtonComponent] },
          add: { imports: [MockLanguageSwitcherComponent, MockAuthButtonComponent] },
        })
        .compileComponents();

      const templateFixture = TestBed.createComponent(HeaderComponent);
      templateFixture.detectChanges();

      const badge = templateFixture.nativeElement.querySelector('.notification-badge');
      expect(badge?.textContent?.trim()).toBe('3');

      const bellBtn = templateFixture.nativeElement.querySelector(
        '.notification-bell',
      ) as HTMLButtonElement;
      bellBtn.click();
      templateFixture.detectChanges();

      const panelCount = templateFixture.nativeElement.querySelector('.notification-panel-count');
      expect(panelCount?.textContent?.trim()).toBe('3');

      const items = templateFixture.nativeElement.querySelectorAll('.notification-item');
      expect(items).toHaveLength(3);

      expect(items[0].classList.contains('notification-category--water')).toBe(true);
      expect(items[0].classList.contains('notification-accent--saving')).toBe(true);
      expect(items[0].querySelector('.notification-item-icon')).toBeTruthy();
      expect(items[0].querySelector('.notification-status-icon')).toBeTruthy();
      expect(items[0].querySelector('strong')?.textContent).toBe('MOTIVATION.WATER.SAVING_TITLE');

      expect(items[1].classList.contains('notification-category--electricity')).toBe(true);
      expect(items[1].classList.contains('notification-accent--spike')).toBe(true);
      expect(items[1].querySelector('.notification-status-icon')).toBeTruthy();

      expect(items[2].classList.contains('notification-category--address')).toBe(true);
      expect(items[2].classList.contains('notification-accent--address')).toBe(true);
      expect(items[2].querySelector('.notification-status-icon')).toBeNull();
      const settingsActionBtn = items[2].querySelector('.action-link') as HTMLButtonElement;
      expect(settingsActionBtn.getAttribute('aria-label')).toBe('NOTIFICATIONS.GO_TO_SETTINGS');

      const dismissBtn = items[0].querySelector('.dismiss-btn') as HTMLButtonElement;
      dismissBtn.click();
      expect(dismissSpy).toHaveBeenCalledWith('water-motivation');

      const actionBtn = items[1].querySelector('.action-link') as HTMLButtonElement;
      actionBtn.click();
      await Promise.resolve();
      expect(navigateSpy).toHaveBeenCalledWith(['/dashboard/electricity'], {
        fragment: 'predictions-section',
      });
      expect(dismissSpy).toHaveBeenCalledWith('electricity-motivation');
    });
  });
});
