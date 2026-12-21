import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { HomeArchitectureType } from '../../../models/home-architecture.model';
import type { LandingPreviewUtility } from '../../landing.constants';

export type HeroHomeType = HomeArchitectureType;

@Component({
  selector: 'app-hero-blueprint',
  standalone: true,
  templateUrl: './hero-blueprint.component.html',
  styleUrl: './hero-blueprint.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroBlueprintComponent {
  readonly homeType = input<HomeArchitectureType>('house');
  readonly activeUtility = input<LandingPreviewUtility>('water');
}
