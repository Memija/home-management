import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Handles route + fragment navigation with deferred-element retry and layout-settle re-scrolling.
 * Provided in root so pending scroll timers survive source route component destruction.
 */
@Injectable({
  providedIn: 'root',
})
export class FragmentNavigationService {
  private static readonly SCROLL_RETRY_MS = 100;
  private static readonly SCROLL_MAX_ATTEMPTS = 20;
  private static readonly LAYOUT_SETTLE_MS = 350;
  private static readonly LAYOUT_SHIFT_THRESHOLD_PX = 20;

  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  private scrollTimer: ReturnType<typeof setTimeout> | null = null;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.clearScrollTimers());
  }

  /**
   * Navigates to `route` with an optional `fragment`, runs `onNavigated` when navigation is not
   * cancelled by a guard, and scrolls smoothly to the target fragment once it mounts.
   */
  navigateToFragment(
    route: string,
    fragment?: string,
    onNavigated?: () => void,
  ): Promise<boolean | null> {
    return this.router.navigate([route], { fragment }).then((navigated) => {
      if (navigated === false) {
        return false;
      }
      onNavigated?.();
      if (fragment) {
        this.scrollToFragment(fragment);
      }
      return navigated;
    });
  }

  private clearScrollTimers(): void {
    if (this.scrollTimer !== null) {
      clearTimeout(this.scrollTimer);
      this.scrollTimer = null;
    }
    if (this.settleTimer !== null) {
      clearTimeout(this.settleTimer);
      this.settleTimer = null;
    }
  }

  private scrollToFragment(fragment: string, attempt = 0): void {
    if (attempt === 0) {
      this.clearScrollTimers();
    }
    this.scrollTimer = setTimeout(() => {
      this.scrollTimer = null;
      const element = this.document.getElementById(fragment);
      if (element) {
        const initialTop = element.offsetTop;
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        this.scheduleLayoutSettleScroll(element, initialTop);
        return;
      }
      if (attempt + 1 < FragmentNavigationService.SCROLL_MAX_ATTEMPTS) {
        this.scrollToFragment(fragment, attempt + 1);
      }
    }, FragmentNavigationService.SCROLL_RETRY_MS);
  }

  private scheduleLayoutSettleScroll(element: HTMLElement, initialTop: number): void {
    this.settleTimer = setTimeout(() => {
      this.settleTimer = null;
      if (
        element.isConnected &&
        Math.abs(element.offsetTop - initialTop) >
          FragmentNavigationService.LAYOUT_SHIFT_THRESHOLD_PX
      ) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, FragmentNavigationService.LAYOUT_SETTLE_MS);
  }
}
