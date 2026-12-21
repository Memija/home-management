import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '../pipes/translate.pipe';
import {
  LucideAngularModule,
  Camera,
  CircleCheck,
  History,
  Droplets,
  Maximize2,
  Brain,
  Zap,
  ShieldCheck,
  TrendingUp,
  Gauge,
  MessageSquareHeart,
  LucideIconData,
} from 'lucide-angular';

interface ChangelogEntry {
  id: number;
  titleKey: string;
  descKey: string;
  icon: LucideIconData;
  colorClass: string;
  isUserRequest?: boolean;
}

@Component({
  selector: 'app-changelog',
  standalone: true,
  imports: [TranslatePipe, LucideAngularModule],
  templateUrl: './changelog.component.html',
  styleUrl: './changelog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangelogComponent {
  readonly HistoryIcon = History;
  readonly CheckCircleIcon = CircleCheck;
  readonly UserRequestIcon = MessageSquareHeart;

  readonly versions: { version: string; labelKey: string; entries: ChangelogEntry[] }[] = [
    {
      version: '1.2.0',
      labelKey: 'CHANGELOG.V1_2_0_LABEL',
      entries: [
        {
          id: 5,
          titleKey: 'RELEASE_PLAN.FEATURE_5_TITLE',
          descKey: 'RELEASE_PLAN.FEATURE_5_DESC',
          icon: Zap,
          colorClass: 'enhancement-feature',
        },
        {
          id: 6,
          titleKey: 'RELEASE_PLAN.FEATURE_6_TITLE',
          descKey: 'RELEASE_PLAN.FEATURE_6_DESC',
          icon: ShieldCheck,
          colorClass: 'enhancement-feature',
        },
        {
          id: 7,
          titleKey: 'RELEASE_PLAN.FEATURE_7_TITLE',
          descKey: 'RELEASE_PLAN.FEATURE_7_DESC',
          icon: TrendingUp,
          colorClass: 'prediction-feature',
        },
        {
          id: 8,
          titleKey: 'RELEASE_PLAN.FEATURE_15_TITLE',
          descKey: 'RELEASE_PLAN.FEATURE_15_DESC',
          icon: Gauge,
          colorClass: 'new-feature',
          isUserRequest: true,
        },
      ],
    },
    {
      version: '1.1.0',
      labelKey: 'CHANGELOG.V1_1_0_LABEL',
      entries: [
        {
          id: 1,
          titleKey: 'RELEASE_PLAN.FEATURE_4_TITLE',
          descKey: 'RELEASE_PLAN.FEATURE_4_DESC',
          icon: Camera,
          colorClass: 'new-feature',
        },
        {
          id: 2,
          titleKey: 'RELEASE_PLAN.FEATURE_1_TITLE',
          descKey: 'RELEASE_PLAN.FEATURE_1_DESC',
          icon: Droplets,
          colorClass: 'enhancement-feature',
        },
        {
          id: 3,
          titleKey: 'RELEASE_PLAN.FEATURE_2_TITLE',
          descKey: 'RELEASE_PLAN.FEATURE_2_DESC',
          icon: Maximize2,
          colorClass: 'enhancement-feature',
        },
        {
          id: 4,
          titleKey: 'RELEASE_PLAN.FEATURE_3_TITLE',
          descKey: 'RELEASE_PLAN.FEATURE_3_DESC',
          icon: Brain,
          colorClass: 'prediction-feature',
        },
      ],
    },
  ];
}
