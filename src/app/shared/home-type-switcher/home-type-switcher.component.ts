import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslatePipe } from '../../pipes/translate.pipe';
import {
  HOME_ARCHITECTURE_OPTIONS,
  type HomeArchitectureType,
} from '../../models/home-architecture.model';

/**
 * Segmented dwelling switcher (House / Apartment / Villa) shared by the
 * landing hero telemetry stage and the 404 metering station stage.
 */
@Component({
  selector: 'app-home-type-switcher',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './home-type-switcher.component.html',
  styleUrl: './home-type-switcher.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeTypeSwitcherComponent {
  readonly activeHome = input<HomeArchitectureType>('house');
  readonly homeSelected = output<HomeArchitectureType>();

  protected readonly homeTypes = HOME_ARCHITECTURE_OPTIONS;

  protected selectHome(home: HomeArchitectureType): void {
    this.homeSelected.emit(home);
  }
}
