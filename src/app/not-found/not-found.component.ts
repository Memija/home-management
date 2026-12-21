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
import { Router, RouterLink } from '@angular/router';
import { ArrowRight, LucideAngularModule, Pause, Play } from 'lucide-angular';
import { LanguageSwitcherComponent } from '../components/language-switcher/language-switcher.component';
import { ThemeSwitcherComponent } from '../components/theme-switcher/theme-switcher.component';
import { TranslatePipe } from '../pipes/translate.pipe';
import { BrandIconComponent, BrandIconName } from '../shared/brand-icon/brand-icon.component';
import { HomeTypeSwitcherComponent } from '../shared/home-type-switcher/home-type-switcher.component';
import {
  HOME_ARCHITECTURE_OPTIONS,
  STAGE_AUTOPLAY_INTERVAL_MS,
  getHomeArchitectureLabelKey,
  type HomeArchitectureType,
} from '../models/home-architecture.model';
import {
  NotFoundSceneComponent,
  type NotFoundStation,
} from './not-found-scene/not-found-scene.component';

interface NotFoundStationChapter {
  readonly id: NotFoundStation;
  readonly icon: BrandIconName;
  readonly labelKey: string;
  readonly stationKey: string;
  readonly unit: string;
  readonly linePath: string;
  readonly areaPath: string;
  readonly bars: readonly number[];
}

const NOT_FOUND_STATIONS: readonly NotFoundStationChapter[] = [
  {
    id: 'water',
    icon: 'water',
    labelKey: 'MENU.WATER',
    stationKey: 'SEO.NOT_FOUND.STATION_WATER',
    unit: 'L',
    linePath: 'M 0 64 C 70 60, 140 54, 220 58 C 280 62, 310 124, 360 132 L 560 132',
    areaPath:
      'M 0 64 C 70 60, 140 54, 220 58 C 280 62, 310 124, 360 132 L 560 132 L 560 150 L 0 150 Z',
    bars: [68, 72, 66, 70, 34, 10, 10, 10],
  },
  {
    id: 'heating',
    icon: 'heating',
    labelKey: 'MENU.HEATING',
    stationKey: 'SEO.NOT_FOUND.STATION_HEATING',
    unit: 'kWh',
    linePath: 'M 0 46 C 90 52, 170 48, 250 62 C 310 74, 340 126, 390 132 L 560 132',
    areaPath:
      'M 0 46 C 90 52, 170 48, 250 62 C 310 74, 340 126, 390 132 L 560 132 L 560 150 L 0 150 Z',
    bars: [80, 76, 74, 62, 40, 12, 10, 10],
  },
  {
    id: 'electricity',
    icon: 'electricity',
    labelKey: 'MENU.ELECTRICITY',
    stationKey: 'SEO.NOT_FOUND.STATION_ELECTRICITY',
    unit: 'kWh',
    linePath: 'M 0 54 L 180 54 L 220 44 L 260 56 L 310 56 L 324 132 L 560 132',
    areaPath: 'M 0 54 L 180 54 L 220 44 L 260 56 L 310 56 L 324 132 L 560 132 L 560 150 L 0 150 Z',
    bars: [64, 64, 72, 62, 62, 10, 10, 10],
  },
];

const NOT_FOUND_HOMES: readonly HomeArchitectureType[] = HOME_ARCHITECTURE_OPTIONS.map(
  (option) => option.id,
);

/**
 * Self-playing cinematic 404 page where `404` cycles through all three
 * metering stations (Water, Heating, Electricity) inside House, then
 * Apartment, and finally Villa.
 */
@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [
    NotFoundSceneComponent,
    HomeTypeSwitcherComponent,
    BrandIconComponent,
    LanguageSwitcherComponent,
    ThemeSwitcherComponent,
    RouterLink,
    LucideAngularModule,
    TranslatePipe,
  ],
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);

  readonly ArrowRightIcon = ArrowRight;
  readonly PlayIcon = Play;
  readonly PauseIcon = Pause;

  readonly stations = NOT_FOUND_STATIONS;
  readonly activeStation = signal<NotFoundStation>('water');
  readonly activeHome = signal<HomeArchitectureType>('house');
  readonly isPlaying = signal<boolean>(false);
  readonly cycleCount = signal<number>(0);
  readonly isAltCycle = computed<boolean>(() => this.cycleCount() % 2 === 1);

  readonly activeData = computed<NotFoundStationChapter>(
    () => this.stations.find((s) => s.id === this.activeStation()) ?? this.stations[0],
  );

  readonly activeHomeLabelKey = computed<string>(() =>
    getHomeArchitectureLabelKey(this.activeHome()),
  );

  readonly requestedPath = computed<string>(() => {
    const rawUrl = this.router.url || '/404';
    const pathOnly = rawUrl.split('?')[0].split('#')[0];
    return pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
  });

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

  selectStation(station: NotFoundStation): void {
    this.activeStation.set(station);
    this.cycleCount.update((c) => c + 1);
    if (this.isPlaying()) {
      this.startAutoplay();
    }
  }

  selectHome(home: HomeArchitectureType): void {
    this.activeHome.set(home);
    this.isHomeLocked = true;
    this.cycleCount.update((c) => c + 1);
    if (this.isPlaying()) {
      this.startAutoplay();
    }
  }

  togglePlayback(): void {
    const next = !this.isPlaying();
    this.isPlaying.set(next);
    if (next) {
      this.isHomeLocked = false;
      this.cycleCount.update((c) => c + 1);
      this.startAutoplay();
    } else {
      this.stopAutoplay();
    }
  }

  private advanceStation(): void {
    const idx = this.stations.findIndex((s) => s.id === this.activeStation());
    const nextIdx = (idx + 1) % this.stations.length;
    this.activeStation.set(this.stations[nextIdx].id);

    if (nextIdx === 0 && !this.isHomeLocked) {
      const homeIdx = NOT_FOUND_HOMES.indexOf(this.activeHome());
      const nextHomeIdx = (homeIdx + 1) % NOT_FOUND_HOMES.length;
      this.activeHome.set(NOT_FOUND_HOMES[nextHomeIdx]);
    }
    this.cycleCount.update((c) => c + 1);
  }

  private startAutoplay(): void {
    this.stopAutoplay();
    this.autoplayTimer = setInterval(() => {
      this.advanceStation();
    }, STAGE_AUTOPLAY_INTERVAL_MS);
  }

  private stopAutoplay(): void {
    if (this.autoplayTimer !== null) {
      clearInterval(this.autoplayTimer);
      this.autoplayTimer = null;
    }
  }
}
