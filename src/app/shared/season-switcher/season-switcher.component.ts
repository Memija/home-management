import { Component, ChangeDetectionStrategy, computed, inject } from '@angular/core';
import { LucideAngularModule, ChevronLeft, ChevronRight } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { SeasonService, Season } from '../../services/season.service';
import { BrandIconComponent, type BrandIconName } from '../brand-icon/brand-icon.component';

@Component({
  selector: 'app-season-switcher',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe, BrandIconComponent],
  templateUrl: './season-switcher.component.html',
  styleUrl: './season-switcher.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeasonSwitcherComponent {
  protected readonly seasonService = inject(SeasonService);

  protected readonly ChevronLeftIcon = ChevronLeft;
  protected readonly ChevronRightIcon = ChevronRight;

  /** Maps each season to its bespoke BrandIcon vector emblem */
  protected readonly seasonIcons: Readonly<Record<Season, BrandIconName>> = {
    spring: 'spring',
    summer: 'summer',
    autumn: 'autumn',
    winter: 'winter',
  };

  protected readonly seasonIcon = computed<BrandIconName>(
    () => this.seasonIcons[this.seasonService.currentSeason()],
  );
  protected readonly seasonNameKey = computed(
    () => `SEASONS.${this.seasonService.currentSeason().toUpperCase()}.NAME`,
  );
  protected readonly seasonTaglineKey = computed(
    () => `SEASONS.${this.seasonService.currentSeason().toUpperCase()}.TAGLINE`,
  );

  protected previousSeason(): void {
    this.seasonService.previousSeason();
  }

  protected nextSeason(): void {
    this.seasonService.nextSeason();
  }
}
