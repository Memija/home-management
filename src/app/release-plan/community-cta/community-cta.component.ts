import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { ArrowUpRight, Heart, LucideAngularModule } from 'lucide-angular';
import { GITHUB_REPO_URL } from '../../app.constants';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { SupportModalComponent } from '../../shared/support-modal/support-modal.component';

/**
 * Community support and contribution call-to-action card.
 * Lazily renders `SupportModalComponent` when the user triggers support.
 */
@Component({
  selector: 'app-community-cta',
  standalone: true,
  imports: [TranslatePipe, LucideAngularModule, SupportModalComponent],
  templateUrl: './community-cta.component.html',
  styleUrl: './community-cta.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommunityCtaComponent {
  readonly titleKey = input<string>('RELEASE_PLAN.CTA_TITLE');
  readonly textKey = input<string>('RELEASE_PLAN.CTA_TEXT');

  readonly HeartIcon = Heart;
  readonly ArrowUpRightIcon = ArrowUpRight;
  readonly githubUrl = GITHUB_REPO_URL;
  readonly showSupportModal = signal<boolean>(false);

  openSupportModal(): void {
    this.showSupportModal.set(true);
  }

  closeSupportModal(): void {
    this.showSupportModal.set(false);
  }
}
