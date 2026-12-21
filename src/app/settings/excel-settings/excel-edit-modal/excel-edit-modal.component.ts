import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { LucideAngularModule, RotateCcw } from 'lucide-angular';
import { TranslatePipe } from '../../../pipes/translate.pipe';
import { ExcelMappingCardComponent } from '../excel-mapping-card/excel-mapping-card.component';
import {
  ExcelColumnValidationState,
  ExcelConfiguredFieldState,
  HeatingRoomFieldState,
  WaterExtraFieldState,
} from '../excel-settings.utils';

@Component({
  selector: 'app-excel-edit-modal',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe, ExcelMappingCardComponent],
  templateUrl: './excel-edit-modal.component.html',
  styleUrl: './excel-edit-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExcelEditModalComponent {
  protected readonly RotateCcwIcon = RotateCcw;

  readonly show = input<boolean>(false);
  readonly showSaveSuccess = input<boolean>(false);
  readonly showImportSuccess = input<boolean>(false);
  readonly isFormValid = input<boolean>(true);
  readonly waterFieldStates = input<readonly ExcelConfiguredFieldState[]>([]);
  readonly waterExtraFieldStates = input<readonly WaterExtraFieldState[]>([]);
  readonly heatingDateFieldState = input.required<ExcelColumnValidationState>();
  readonly heatingRoomFieldStates = input<readonly HeatingRoomFieldState[]>([]);
  readonly electricityFieldStates = input<readonly ExcelConfiguredFieldState[]>([]);

  readonly waterExtraColChange = output<{ fieldKey: string; value: string }>();
  readonly heatingDateChange = output<string>();
  readonly heatingRoomColChange = output<{ roomId: string; value: string }>();
  readonly resetDefaults = output<void>();
  readonly closeModal = output<void>();
  readonly save = output<void>();
}
