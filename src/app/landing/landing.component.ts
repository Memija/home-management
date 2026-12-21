import {
  Component,
  ChangeDetectionStrategy,
  computed,
  inject,
  signal,
  OnInit,
  OnDestroy,
  PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LanguageSwitcherComponent } from '../components/language-switcher/language-switcher.component';
import { ThemeSwitcherComponent } from '../components/theme-switcher/theme-switcher.component';
import { TranslatePipe } from '../pipes/translate.pipe';
import { BrandIconComponent } from '../shared/brand-icon/brand-icon.component';
import { FooterComponent } from '../shared/footer/footer.component';
import { LucideAngularModule, ArrowRight, ArrowDown } from 'lucide-angular';

import { FEATURE_KEYS, HIGHLIGHT_KEYS, HOW_STEPS, STAT_KEYS } from './landing.constants';
import { HeroStageComponent } from './hero-stage/hero-stage.component';
import { LandingFaqComponent } from './landing-faq/landing-faq.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [
    RouterLink,
    LanguageSwitcherComponent,
    ThemeSwitcherComponent,
    HeroStageComponent,
    LandingFaqComponent,
    FooterComponent,
    TranslatePipe,
    LucideAngularModule,
    BrandIconComponent,
  ],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingComponent implements OnInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);

  // Utility UI Icons
  readonly ArrowRightIcon = ArrowRight;
  readonly ArrowDownIcon = ArrowDown;

  protected readonly scrollY = signal(0);
  protected readonly isScrolled = computed(() => this.scrollY() > 24);
  protected readonly isVisible = signal<Record<string, boolean>>({});

  protected readonly highlightKeys = HIGHLIGHT_KEYS;
  protected readonly featureKeys = FEATURE_KEYS;
  protected readonly statKeys = STAT_KEYS;
  protected readonly howSteps = HOW_STEPS;

  private observer: IntersectionObserver | null = null;
  private scrollRafId: number | null = null;
  private readonly onWindowScrollBound = this.onWindowScroll.bind(this);

  onWindowScroll(): void {
    if (this.scrollRafId !== null) return;
    this.scrollRafId = requestAnimationFrame(() => {
      this.scrollRafId = null;
      this.onScroll();
    });
  }

  onScroll(): void {
    this.scrollY.set(window.scrollY);
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      window.addEventListener('scroll', this.onWindowScrollBound, { passive: true });
      this.setupIntersectionObserver();
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    if (this.scrollRafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
    if (isPlatformBrowser(this.platformId)) {
      window.removeEventListener('scroll', this.onWindowScrollBound);
    }
  }

  private setupIntersectionObserver(): void {
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        const currentVisible = this.isVisible();
        let newlyVisible: Record<string, boolean> | null = null;
        for (const entry of entries) {
          const target = entry.target as HTMLElement;
          const id = target.dataset['animate'];
          if (id && entry.isIntersecting) {
            if (!currentVisible[id]) {
              newlyVisible ??= {};
              newlyVisible[id] = true;
            }
            this.observer?.unobserve(target);
          }
        }
        if (newlyVisible) {
          const batch = newlyVisible;
          this.isVisible.update((prev) => ({ ...prev, ...batch }));
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
    );

    setTimeout(() => {
      document.querySelectorAll('[data-animate]').forEach((el) => {
        this.observer?.observe(el);
      });
    }, 60);
  }
}
