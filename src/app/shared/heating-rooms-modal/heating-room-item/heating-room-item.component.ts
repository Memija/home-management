import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { LucideAngularModule, Trash2, TriangleAlert, Lock, LockOpen } from 'lucide-angular';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import {
  AutocompleteInputComponent,
  AutocompleteOption,
} from '../../autocomplete-input/autocomplete-input.component';
import { HeatingRoomViewState, MAX_HEATING_ROOM_NAME_LENGTH } from '../heating-rooms-modal.utils';

@Component({
  selector: 'app-heating-room-item',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe, AutocompleteInputComponent],
  templateUrl: './heating-room-item.component.html',
  styleUrl: './heating-room-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeatingRoomItemComponent {
  protected readonly DeleteIcon = Trash2;
  protected readonly TriangleAlertIcon = TriangleAlert;
  protected readonly LockIcon = Lock;
  protected readonly LockOpenIcon = LockOpen;

  readonly room = input.required<HeatingRoomViewState>();
  readonly isDropdownOpen = input<boolean>(false);
  readonly canRemove = input<boolean>(true);
  readonly maxNameLength = input<number>(MAX_HEATING_ROOM_NAME_LENGTH);

  readonly nameChange = output<string>();
  readonly optionSelected = output<AutocompleteOption>();
  readonly dropdownOpenChange = output<boolean>();
  readonly remove = output<void>();
  readonly unlockRequest = output<void>();
  readonly lock = output<void>();
}
