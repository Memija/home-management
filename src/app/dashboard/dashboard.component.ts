import { Component, ChangeDetectionStrategy, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../pipes/translate.pipe';
import { BrandIconComponent, type BrandIconName } from '../shared/brand-icon/brand-icon.component';
import {
  LucideAngularModule,
  LucideIconData,
  Droplets,
  Flame,
  Play,
  X,
  Zap,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-angular';
import { DemoService } from '../services/demo.service';
import { NotificationService, getMotivationNotificationId } from '../services/notification.service';
import { ConsumptionMotivationService } from '../services/consumption-motivation.service';
import { FragmentNavigationService } from '../services/fragment-navigation.service';
import {
  MotivationInsight,
  MotivationTrackerType,
  MotivationTrendState,
  PREDICTIONS_SECTION_FRAGMENT,
} from '../models/motivation.model';
import {
  getMotivationBadgeKey,
  getMotivationTrackerRoute,
  getMotivationTrendIcon,
} from '../utils/motivation-ui.utils';

export interface DashboardTrackerCard {
  readonly type: MotivationTrackerType;
  readonly route: string;
  readonly insightHref: string;
  readonly cardClass: string;
  readonly brandIcon: BrandIconName;
  readonly icon: LucideIconData;
  readonly titleKey: string;
  readonly descKey: string;
  readonly motivation: MotivationInsight | null;
  readonly motivationIcon: LucideIconData | null;
  readonly motivationBadgeKey: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, TranslatePipe, LucideAngularModule, BrandIconComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  protected readonly demoService = inject(DemoService);
  protected readonly notificationService = inject(NotificationService);
  protected readonly motivationService = inject(ConsumptionMotivationService);
  private readonly fragmentNavigation = inject(FragmentNavigationService);

  protected readonly DropletsIcon = Droplets;
  protected readonly FlameIcon = Flame;
  protected readonly PlayIcon = Play;
  protected readonly XIcon = X;
  protected readonly ZapIcon = Zap;
  protected readonly RefreshCwIcon = RefreshCw;
  protected readonly ArrowUpRightIcon = ArrowUpRight;

  protected readonly trackerCards = computed<DashboardTrackerCard[]>(() => {
    const waterMotivation = this.notificationService.waterMotivation();
    const heatingMotivation = this.notificationService.heatingMotivation();
    const electricityMotivation = this.notificationService.electricityMotivation();
    return [
      {
        type: 'water',
        route: getMotivationTrackerRoute('water'),
        insightHref: `${getMotivationTrackerRoute('water')}#${PREDICTIONS_SECTION_FRAGMENT}`,
        cardClass: 'water-card',
        brandIcon: 'water',
        icon: this.DropletsIcon,
        titleKey: 'DASHBOARD.WATER_TRACKER',
        descKey: 'DASHBOARD.WATER_DESC',
        motivation: waterMotivation,
        motivationIcon: waterMotivation ? getMotivationTrendIcon(waterMotivation.state) : null,
        motivationBadgeKey: waterMotivation ? getMotivationBadgeKey(waterMotivation.state) : '',
      },
      {
        type: 'heating',
        route: getMotivationTrackerRoute('heating'),
        insightHref: `${getMotivationTrackerRoute('heating')}#${PREDICTIONS_SECTION_FRAGMENT}`,
        cardClass: 'heating-card',
        brandIcon: 'heating',
        icon: this.FlameIcon,
        titleKey: 'DASHBOARD.HEATING_TRACKER',
        descKey: 'DASHBOARD.HEATING_DESC',
        motivation: heatingMotivation,
        motivationIcon: heatingMotivation ? getMotivationTrendIcon(heatingMotivation.state) : null,
        motivationBadgeKey: heatingMotivation ? getMotivationBadgeKey(heatingMotivation.state) : '',
      },
      {
        type: 'electricity',
        route: getMotivationTrackerRoute('electricity'),
        insightHref: `${getMotivationTrackerRoute('electricity')}#${PREDICTIONS_SECTION_FRAGMENT}`,
        cardClass: 'electricity-card',
        brandIcon: 'electricity',
        icon: this.ZapIcon,
        titleKey: 'DASHBOARD.ELECTRICITY_TRACKER',
        descKey: 'DASHBOARD.ELECTRICITY_DESC',
        motivation: electricityMotivation,
        motivationIcon: electricityMotivation
          ? getMotivationTrendIcon(electricityMotivation.state)
          : null,
        motivationBadgeKey: electricityMotivation
          ? getMotivationBadgeKey(electricityMotivation.state)
          : '',
      },
    ];
  });

  protected async activateDemo(): Promise<void> {
    await this.demoService.activateDemo();
  }

  protected async deactivateDemo(): Promise<void> {
    await this.demoService.deactivateDemo();
  }

  protected openMotivationInsight(tracker: MotivationTrackerType, event: MouseEvent): void {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    void this.fragmentNavigation.navigateToFragment(
      getMotivationTrackerRoute(tracker),
      PREDICTIONS_SECTION_FRAGMENT,
      () => this.notificationService.dismissNotification?.(getMotivationNotificationId(tracker)),
    );
  }

  protected refreshMotivation(tracker: MotivationTrackerType, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.motivationService.nextTip(tracker);
  }

  protected getMotivationIcon(state: MotivationTrendState): LucideIconData {
    return getMotivationTrendIcon(state);
  }

  protected getMotivationBadgeKey(state: MotivationTrendState): string {
    return getMotivationBadgeKey(state);
  }
}
