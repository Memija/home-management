import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import {
  LucideAngularModule,
  Trash2,
  TriangleAlert,
  Lock,
  LockOpen,
  Droplets,
  Flame,
  Snowflake,
} from 'lucide-angular';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import {
  AutocompleteInputComponent,
  AutocompleteOption,
} from '../../autocomplete-input/autocomplete-input.component';
import { WaterMeterMode } from '../../../services/water-meters.service';
import { MAX_WATER_METER_NAME_LENGTH } from '../../../utils/water-meters.utils';
import { WaterMeterViewState } from '../water-meters-modal.utils';

@Component({
  selector: 'app-water-meter-card',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe, AutocompleteInputComponent],
  templateUrl: './water-meter-card.component.html',
  styleUrl: './water-meter-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WaterMeterCardComponent {
  protected readonly DeleteIcon = Trash2;
  protected readonly TriangleAlertIcon = TriangleAlert;
  protected readonly LockIcon = Lock;
  protected readonly LockOpenIcon = LockOpen;
  protected readonly DropletsIcon = Droplets;
  protected readonly FlameIcon = Flame;
  protected readonly SnowflakeIcon = Snowflake;

  readonly meter = input.required<WaterMeterViewState>();
  readonly isDropdownOpen = input<boolean>(false);
  readonly maxNameLength = input<number>(MAX_WATER_METER_NAME_LENGTH);

  readonly nameChange = output<string>();
  readonly locationSelected = output<AutocompleteOption>();
  readonly dropdownOpenChange = output<boolean>();
  readonly modeChange = output<WaterMeterMode>();
  readonly unlockRequest = output<void>();
  readonly lock = output<void>();
  readonly remove = output<void>();
}
