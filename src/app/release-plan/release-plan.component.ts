import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { TranslatePipe } from '../pipes/translate.pipe';
import { CommunityCtaComponent } from './community-cta/community-cta.component';
import {
  LucideAngularModule,
  Sparkles,
  CircleArrowUp,
  Brain,
  LucideIconData,
  CloudSun,
  Mic,
  Languages,
  StickyNote,
  Trophy,
  CalendarCheck,
  NotebookPen,
} from 'lucide-angular';

type FeatureTag = 'new' | 'enhancement' | 'smart';

interface Feature {
  id: number;
  titleKey: string;
  descKey: string;
  icon: LucideIconData;
  tag: FeatureTag;
  colorClass: string;
}

@Component({
  selector: 'app-release-plan',
  standalone: true,
  imports: [TranslatePipe, LucideAngularModule, CommunityCtaComponent],
  templateUrl: './release-plan.component.html',
  styleUrl: './release-plan.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReleasePlanComponent {
  // Icons
  readonly SparklesIcon = Sparkles;
  readonly EnhancementIcon = CircleArrowUp;
  readonly SmartIcon = Brain;

  // Upcoming features
  readonly features: Feature[] = [
    {
      id: 8,
      titleKey: 'RELEASE_PLAN.FEATURE_8_TITLE',
      descKey: 'RELEASE_PLAN.FEATURE_8_DESC',
      icon: CloudSun,
      tag: 'smart',
      colorClass: 'prediction-feature',
    },
    {
      id: 9,
      titleKey: 'RELEASE_PLAN.FEATURE_9_TITLE',
      descKey: 'RELEASE_PLAN.FEATURE_9_DESC',
      icon: Mic,
      tag: 'new',
      colorClass: 'new-feature',
    },
    {
      id: 10,
      titleKey: 'RELEASE_PLAN.FEATURE_10_TITLE',
      descKey: 'RELEASE_PLAN.FEATURE_10_DESC',
      icon: Languages,
      tag: 'new',
      colorClass: 'new-feature',
    },
    {
      id: 11,
      titleKey: 'RELEASE_PLAN.FEATURE_11_TITLE',
      descKey: 'RELEASE_PLAN.FEATURE_11_DESC',
      icon: StickyNote,
      tag: 'enhancement',
      colorClass: 'enhancement-feature',
    },
    {
      id: 12,
      titleKey: 'RELEASE_PLAN.FEATURE_12_TITLE',
      descKey: 'RELEASE_PLAN.FEATURE_12_DESC',
      icon: Trophy,
      tag: 'enhancement',
      colorClass: 'enhancement-feature',
    },
    {
      id: 13,
      titleKey: 'RELEASE_PLAN.FEATURE_13_TITLE',
      descKey: 'RELEASE_PLAN.FEATURE_13_DESC',
      icon: CalendarCheck,
      tag: 'new',
      colorClass: 'new-feature',
    },
    {
      id: 14,
      titleKey: 'RELEASE_PLAN.FEATURE_14_TITLE',
      descKey: 'RELEASE_PLAN.FEATURE_14_DESC',
      icon: NotebookPen,
      tag: 'new',
      colorClass: 'new-feature',
    },
  ];

  // Filter state
  readonly activeFilter = signal<FeatureTag | 'all'>('all');

  // Computed filtered features
  readonly filteredFeatures = computed(() => {
    const filter = this.activeFilter();
    if (filter === 'all') {
      return this.features;
    }
    return this.features.filter((f) => f.tag === filter);
  });

  // Tag translation keys
  readonly tagTranslationKeys: Record<FeatureTag, string> = {
    new: 'RELEASE_PLAN.NEW_FEATURE',
    enhancement: 'RELEASE_PLAN.ENHANCEMENT',
    smart: 'RELEASE_PLAN.SMART',
  };

  // Tag icons mapping
  readonly tagIcons: Record<FeatureTag, LucideIconData> = {
    new: this.SparklesIcon,
    enhancement: this.EnhancementIcon,
    smart: this.SmartIcon,
  };

  // Available filters with counts (precomputed once since features is static)
  private readonly filterCounts: Record<FeatureTag | 'all', number> = (() => {
    const counts: Record<FeatureTag | 'all', number> = {
      all: this.features.length,
      new: 0,
      enhancement: 0,
      smart: 0,
    };
    for (const f of this.features) {
      counts[f.tag]++;
    }
    return counts;
  })();

  readonly filterOptions = (): Record<FeatureTag | 'all', number> => this.filterCounts;

  setFilter(filter: FeatureTag | 'all'): void {
    this.activeFilter.set(filter);
  }

  getTagTranslationKey(tag: FeatureTag): string {
    return this.tagTranslationKeys[tag];
  }

  getTagIcon(tag: FeatureTag): LucideIconData {
    return this.tagIcons[tag];
  }
}
