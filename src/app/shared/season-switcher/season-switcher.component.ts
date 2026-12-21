import { Component, ChangeDetectionStrategy, computed, effect, inject } from '@angular/core';
import { LucideAngularModule, ChevronLeft, ChevronRight, X } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import {
  SeasonService,
  Season,
  getSeasonNameKey,
  getSeasonTaglineKey,
} from '../../services/season.service';
import { BrandIconComponent, type BrandIconName } from '../brand-icon/brand-icon.component';

const SEASON_TOAST_AUTO_DISMISS_MS = 6_000;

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
  protected readonly CloseIcon = X;

  protected readonly isVisible = computed<boolean>(() => {
    const toastVisible = this.seasonService.seasonToastVisible?.() ?? true;
    const treeActive = this.seasonService.isNatureTreeVisible?.() ?? !this.seasonService.disabled();
    return toastVisible && treeActive;
  });

  protected readonly seasonIcon = computed<BrandIconName>(
    () => this.seasonService.currentSeason() as Season,
  );
  protected readonly seasonNameKey = computed(() =>
    getSeasonNameKey(this.seasonService.currentSeason()),
  );
  protected readonly seasonTaglineKey = computed(() =>
    getSeasonTaglineKey(this.seasonService.currentSeason()),
  );

  constructor() {
    effect((onCleanup) => {
      if (!this.isVisible()) {
        return;
      }
      // Track revision so clicking previous/next or changing season resets the auto-dismiss timer.
      this.seasonService.seasonToastRevision?.();
      const timerId = setTimeout(() => {
        this.seasonService.dismissSeasonToast?.();
      }, SEASON_TOAST_AUTO_DISMISS_MS);
      onCleanup(() => clearTimeout(timerId));
    });
  }

  protected previousSeason(): void {
    this.seasonService.previousSeason();
  }

  protected nextSeason(): void {
    this.seasonService.nextSeason();
  }

  protected dismiss(): void {
    this.seasonService.dismissSeasonToast?.();
  }
}
