import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { LucideAngularModule, Pause, Play, TrendingDown } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { BrandIconComponent } from '../../shared/brand-icon/brand-icon.component';
import { HomeTypeSwitcherComponent } from '../../shared/home-type-switcher/home-type-switcher.component';
import {
  STAGE_AUTOPLAY_INTERVAL_MS,
  UTILITY_DEFAULT_HOME,
  getHomeArchitectureLabelKey,
  type HomeArchitectureType,
} from '../../models/home-architecture.model';
import {
  HERO_PREVIEW_DATA,
  type HeroPreviewMetric,
  type LandingPreviewUtility,
} from '../landing.constants';
import { HeroBlueprintComponent } from './hero-blueprint/hero-blueprint.component';

@Component({
  selector: 'app-hero-stage',
  standalone: true,
  imports: [
    TranslatePipe,
    LucideAngularModule,
    BrandIconComponent,
    HomeTypeSwitcherComponent,
    HeroBlueprintComponent,
  ],
  templateUrl: './hero-stage.component.html',
  styleUrl: './hero-stage.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroStageComponent implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly PlayIcon = Play;
  protected readonly PauseIcon = Pause;
  protected readonly TrendingDownIcon = TrendingDown;

  protected readonly previewTabs = HERO_PREVIEW_DATA;
  protected readonly activeUtility = signal<LandingPreviewUtility>('water');
  protected readonly activeHome = signal<HomeArchitectureType>('house');
  protected readonly isPlaying = signal<boolean>(false);
  protected readonly cycleCount = signal<number>(0);
  protected readonly isAltCycle = computed<boolean>(() => this.cycleCount() % 2 === 1);

  protected readonly activeData = computed<HeroPreviewMetric>(
    () => this.previewTabs.find((tab) => tab.id === this.activeUtility()) ?? this.previewTabs[0],
  );

  protected readonly activeHomeLabelKey = computed<string>(() =>
    getHomeArchitectureLabelKey(this.activeHome()),
  );

  private isHomeLocked = false;
  private autoplayTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    afterNextRender(() => {
      this.initAutoplay();
    });
  }

  private initAutoplay(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReducedMotion) {
      this.isPlaying.set(true);
      this.startAutoplay();
    }
  }

  ngOnDestroy(): void {
    this.stopAutoplay();
  }

  protected selectUtility(utility: LandingPreviewUtility): void {
    this.activeUtility.set(utility);
    if (!this.isHomeLocked) {
      this.activeHome.set(UTILITY_DEFAULT_HOME[utility]);
    }
    this.cycleCount.update((c) => c + 1);
    if (this.isPlaying()) {
      this.restartAutoplay();
    }
  }

  protected selectHome(home: HomeArchitectureType): void {
    this.activeHome.set(home);
    this.isHomeLocked = true;
    this.cycleCount.update((c) => c + 1);
    if (this.isPlaying()) {
      this.restartAutoplay();
    }
  }

  protected togglePlayback(): void {
    const next = !this.isPlaying();
    this.isPlaying.set(next);
    if (next) {
      this.isHomeLocked = false;
      this.cycleCount.update((c) => c + 1);
      this.restartAutoplay();
    } else {
      this.stopAutoplay();
    }
  }

  private advanceUtility(): void {
    const currentIndex = this.previewTabs.findIndex((t) => t.id === this.activeUtility());
    const nextIndex = (currentIndex + 1) % this.previewTabs.length;
    const nextUtility = this.previewTabs[nextIndex].id;
    this.activeUtility.set(nextUtility);

    if (!this.isHomeLocked) {
      this.activeHome.set(UTILITY_DEFAULT_HOME[nextUtility]);
    }

    this.cycleCount.update((c) => c + 1);
  }

  private startAutoplay(): void {
    this.stopAutoplay();
    this.autoplayTimer = setInterval(() => {
      this.advanceUtility();
    }, STAGE_AUTOPLAY_INTERVAL_MS);
  }

  private restartAutoplay(): void {
    this.startAutoplay();
  }

  private stopAutoplay(): void {
    if (this.autoplayTimer !== null) {
      clearInterval(this.autoplayTimer);
      this.autoplayTimer = null;
    }
  }
}
