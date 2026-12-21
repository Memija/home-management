import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BrandIconName =
  | 'mark'
  | 'home'
  | 'water'
  | 'heating'
  | 'electricity'
  | 'settings'
  | 'contact'
  | 'local'
  | 'forecast'
  | 'unified'
  | 'privacy'
  | 'family'
  | 'analytics'
  | 'benchmarks'
  | 'cloud'
  | 'export'
  | 'meter'
  | 'entry'
  | 'insights'
  | 'warning'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter';

@Component({
  selector: 'app-brand-icon',
  standalone: true,
  templateUrl: './brand-icon.component.html',
  styleUrl: './brand-icon.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandIconComponent {
  readonly name = input.required<BrandIconName>();
  readonly size = input<number>(20);
  readonly ariaLabel = input<string | null>(null);
}
