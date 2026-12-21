import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeSwitcherComponent } from './theme-switcher.component';
import { ResolvedTheme, Theme, ThemeService } from '../../services/theme.service';
import { LanguageService } from '../../services/language.service';

describe('ThemeSwitcherComponent', () => {
  let fixture: ComponentFixture<ThemeSwitcherComponent>;
  let currentThemeSignal: import('@angular/core').WritableSignal<Theme>;
  let resolvedThemeSignal: import('@angular/core').WritableSignal<ResolvedTheme>;
  let themeServiceMock: {
    currentTheme: import('@angular/core').WritableSignal<Theme>;
    resolvedTheme: import('@angular/core').WritableSignal<ResolvedTheme>;
    setTheme: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    currentThemeSignal = signal<Theme>('light');
    resolvedThemeSignal = signal<ResolvedTheme>('light');

    themeServiceMock = {
      currentTheme: currentThemeSignal,
      resolvedTheme: resolvedThemeSignal,
      setTheme: vi.fn((theme: Theme) => {
        currentThemeSignal.set(theme);
        if (theme !== 'system') {
          resolvedThemeSignal.set(theme);
        }
      }),
    };

    await TestBed.configureTestingModule({
      imports: [ThemeSwitcherComponent],
      providers: [
        { provide: ThemeService, useValue: themeServiceMock },
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ThemeSwitcherComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('should render a dropdown trigger with all four theme choices', () => {
    const trigger = fixture.nativeElement.querySelector('.dropdown-trigger') as HTMLButtonElement;
    expect(trigger).toBeTruthy();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    const items = fixture.nativeElement.querySelectorAll('.dropdown-item');
    expect(items).toHaveLength(4);
    expect(items[0].getAttribute('aria-checked')).toBe('true');
    expect(items[1].getAttribute('aria-checked')).toBe('false');
  });

  it('should open the menu on click, select sand directly, and close', () => {
    const trigger = fixture.nativeElement.querySelector('.dropdown-trigger') as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();

    const menu = fixture.nativeElement.querySelector('.dropdown-menu') as HTMLElement;
    expect(menu.classList.contains('show')).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const items = fixture.nativeElement.querySelectorAll(
      '.dropdown-item',
    ) as NodeListOf<HTMLButtonElement>;
    items[1].click();
    fixture.detectChanges();

    expect(themeServiceMock.setTheme).toHaveBeenCalledWith('sand');
    expect(menu.classList.contains('show')).toBe(false);
  });

  it('should close the menu on Escape key or clicking outside', () => {
    const trigger = fixture.nativeElement.querySelector('.dropdown-trigger') as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dropdown-menu')?.classList.contains('show')).toBe(
      false,
    );

    trigger.click();
    fixture.detectChanges();
    document.body.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dropdown-menu')?.classList.contains('show')).toBe(
      false,
    );

    trigger.click();
    fixture.detectChanges();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.dropdown-menu')?.classList.contains('show')).toBe(
      false,
    );
  });

  it('should include resolved system theme in the trigger title when system is active', () => {
    currentThemeSignal.set('system');
    resolvedThemeSignal.set('dark');
    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector('.dropdown-trigger') as HTMLButtonElement;
    expect(trigger.getAttribute('title')).toBe(
      'SETTINGS.THEME_LABEL: SETTINGS.THEME_SYSTEM (SETTINGS.THEME_DARK)',
    );
  });

  it('should apply host classes to option buttons and lucide-icon elements for alignment styling', () => {
    const items = Array.from(
      fixture.nativeElement.querySelectorAll('.dropdown-item'),
    ) as HTMLButtonElement[];

    expect(items.map((item) => item.classList.contains('theme-option--light'))).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect(items[1].classList.contains('theme-option--sand')).toBe(true);
    expect(items[2].classList.contains('theme-option--dark')).toBe(true);
    expect(items[3].classList.contains('theme-option--system')).toBe(true);

    const itemIcons = fixture.nativeElement.querySelectorAll(
      '.dropdown-item lucide-icon.theme-item-icon',
    );
    expect(itemIcons).toHaveLength(4);

    const checkIcon = fixture.nativeElement.querySelector(
      '.dropdown-item.active lucide-icon.check-icon',
    );
    expect(checkIcon).toBeTruthy();
  });
});
