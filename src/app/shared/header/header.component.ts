import {
  Component,
  ChangeDetectionStrategy,
  inject,
  signal,
  ElementRef,
  computed,
  effect,
  viewChild,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { LanguageSwitcherComponent } from '../../components/language-switcher/language-switcher.component';
import { ThemeSwitcherComponent } from '../../components/theme-switcher/theme-switcher.component';
import { AuthButtonComponent } from '../../components/auth-button/auth-button.component';
import { BrandIconComponent } from '../brand-icon/brand-icon.component';
import { LucideAngularModule, LucideIconData, Play, X, Bell, ArrowRight } from 'lucide-angular';
import { DemoService } from '../../services/demo.service';
import {
  NotificationService,
  Notification,
  NotificationAccent,
  NotificationCategory,
} from '../../services/notification.service';
import {
  getNotificationCategoryIcon,
  getNotificationStatusIcon,
  resolveNotificationAccent,
  resolveNotificationCategory,
} from '../../utils/notification-ui.utils';
import { FragmentNavigationService } from '../../services/fragment-navigation.service';

export interface DecoratedNotification {
  readonly notification: Notification;
  readonly category: NotificationCategory;
  readonly accent: NotificationAccent;
  readonly categoryIcon: LucideIconData;
  readonly statusIcon: LucideIconData | null;
  readonly actionTitleKey: string;
}

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    RouterLink,
    TranslatePipe,
    LanguageSwitcherComponent,
    ThemeSwitcherComponent,
    AuthButtonComponent,
    LucideAngularModule,
    BrandIconComponent,
  ],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderComponent {
  private readonly document = inject(DOCUMENT);
  private readonly elementRef = inject(ElementRef);
  private readonly notificationWrapper = viewChild<ElementRef<HTMLElement>>('notificationWrapper');
  private readonly fragmentNavigation = inject(FragmentNavigationService);
  protected readonly demoService = inject(DemoService);
  protected readonly notificationService = inject(NotificationService);

  protected readonly XIcon = X;
  protected readonly PlayIcon = Play;
  protected readonly BellIcon = Bell;
  protected readonly ArrowRightIcon = ArrowRight;

  protected readonly isNotificationPanelOpen = signal(false);

  protected readonly decoratedNotifications = computed<DecoratedNotification[]>(() =>
    this.notificationService.notifications().map((notification) => ({
      notification,
      category: resolveNotificationCategory(notification),
      accent: resolveNotificationAccent(notification),
      categoryIcon: getNotificationCategoryIcon(notification),
      statusIcon: getNotificationStatusIcon(notification),
      actionTitleKey: notification.route?.endsWith('/settings')
        ? 'NOTIFICATIONS.GO_TO_SETTINGS'
        : 'NOTIFICATIONS.GO_TO_TRACKER',
    })),
  );

  protected notificationCount = computed(() => this.notificationService.notifications().length);

  constructor() {
    effect((onCleanup) => {
      if (!this.isNotificationPanelOpen()) return;
      const onOutside = (event: Event) => this.onDocumentClick(event);
      const onKeydown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          this.isNotificationPanelOpen.set(false);
        }
      };
      this.document.addEventListener('pointerdown', onOutside);
      this.document.addEventListener('click', onOutside);
      this.document.addEventListener('keydown', onKeydown);
      onCleanup(() => {
        this.document.removeEventListener('pointerdown', onOutside);
        this.document.removeEventListener('click', onOutside);
        this.document.removeEventListener('keydown', onKeydown);
      });
    });
  }

  // Close dropdown when clicking or tapping outside the notification wrapper
  onDocumentClick(event: Event): void {
    if (!this.isNotificationPanelOpen()) return;
    const container = this.notificationWrapper()?.nativeElement ?? this.elementRef.nativeElement;
    if (!container.contains(event.target as Node)) {
      this.isNotificationPanelOpen.set(false);
    }
  }

  protected toggleNotificationPanel(): void {
    this.isNotificationPanelOpen.update((v) => !v);
  }

  protected dismissNotification(id: string, event: Event): void {
    event.stopPropagation();
    this.notificationService.dismissNotification(id);
  }

  protected navigateToNotification(notification: Notification): void {
    this.closePanel();
    if (!notification.route) {
      return;
    }

    void this.fragmentNavigation.navigateToFragment(
      notification.route,
      notification.fragment,
      notification.type === 'motivation'
        ? () => this.notificationService.dismissNotification(notification.id)
        : undefined,
    );
  }

  protected async exitDemo(): Promise<void> {
    await this.demoService.deactivateDemo();
  }

  protected closePanel(): void {
    this.isNotificationPanelOpen.set(false);
  }
}
