import { Component, ChangeDetectionStrategy, computed, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from '../shared/header/header.component';
import { FooterComponent } from '../shared/footer/footer.component';
import { MenuBarComponent } from '../shared/menu-bar/menu-bar.component';
import { NatureTreeComponent } from '../shared/nature-tree/nature-tree.component';
import { NatureTreeNoticeComponent } from '../shared/nature-tree-notice/nature-tree-notice.component';
import { SeasonSwitcherComponent } from '../shared/season-switcher/season-switcher.component';
import { ThemeService } from '../services/theme.service';
import { SeasonService } from '../services/season.service';
import { FragmentNavigationService } from '../services/fragment-navigation.service';

const PERFORMANCE_TOAST_AUTO_DISMISS_MS = 12_000;

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    HeaderComponent,
    FooterComponent,
    MenuBarComponent,
    NatureTreeComponent,
    NatureTreeNoticeComponent,
    SeasonSwitcherComponent,
  ],
  templateUrl: './app-layout.component.html',
  styleUrl: './app-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLayoutComponent {
  // Inject ThemeService to ensure it initializes when entering the app
  private readonly themeService = inject(ThemeService);
  private readonly fragmentNavigation = inject(FragmentNavigationService);
  protected readonly seasonService = inject(SeasonService);

  protected readonly showPerformanceToast = computed<boolean>(
    () => this.seasonService.performanceNoticeVisible?.() ?? false,
  );

  protected readonly showSeasonToast = computed<boolean>(
    () =>
      !this.showPerformanceToast() &&
      (this.seasonService.seasonToastVisible?.() ?? false) &&
      this.seasonService.isNatureTreeVisible(),
  );

  constructor() {
    effect((onCleanup) => {
      if (!this.showPerformanceToast()) {
        return;
      }
      const timerId = setTimeout(() => {
        this.seasonService.dismissPerformanceNotice?.();
      }, PERFORMANCE_TOAST_AUTO_DISMISS_MS);
      onCleanup(() => clearTimeout(timerId));
    });
  }

  protected openAppearanceSettings(): void {
    this.seasonService.dismissPerformanceNotice?.();
    void this.fragmentNavigation.navigateToFragment('/dashboard/settings', 'appearance-section');
  }

  protected dismissPerformanceToast(): void {
    this.seasonService.dismissPerformanceNotice?.();
  }
}
