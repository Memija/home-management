import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type {
  HomeArchitectureType,
  UtilityStageChannel,
} from '../../models/home-architecture.model';

export type NotFoundStation = UtilityStageChannel;

@Component({
  selector: 'app-not-found-scene',
  standalone: true,
  templateUrl: './not-found-scene.component.html',
  styleUrl: './not-found-scene.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundSceneComponent {
  readonly homeType = input<HomeArchitectureType>('house');
  readonly activeStation = input<NotFoundStation>('water');
}
