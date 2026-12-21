import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LucideAngularModule, RotateCcw, Settings, Trees, TriangleAlert, X } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';

export type NatureTreeNoticeVariant = 'inline' | 'toast';

@Component({
  selector: 'app-nature-tree-notice',
  standalone: true,
  imports: [TranslatePipe, LucideAngularModule],
  templateUrl: './nature-tree-notice.component.html',
  styleUrl: './nature-tree-notice.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NatureTreeNoticeComponent {
  readonly variant = input<NatureTreeNoticeVariant>('inline');

  readonly action = output<void>();
  readonly dismiss = output<void>();

  protected readonly WarningIcon = TriangleAlert;
  protected readonly TreesIcon = Trees;
  protected readonly ResetIcon = RotateCcw;
  protected readonly SettingsIcon = Settings;
  protected readonly CloseIcon = X;
}
