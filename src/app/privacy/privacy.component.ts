import { Component, ChangeDetectionStrategy } from '@angular/core';
import { LucideAngularModule, Shield, Database, Lock, Cookie, Scale, Globe } from 'lucide-angular';
import { TranslatePipe } from '../pipes/translate.pipe';
import { BrandIconComponent } from '../shared/brand-icon/brand-icon.component';

@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe, BrandIconComponent],
  templateUrl: './privacy.component.html',
  styleUrl: './privacy.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyComponent {
  readonly ShieldIcon = Shield;
  readonly DatabaseIcon = Database;
  readonly LockIcon = Lock;
  readonly CookieIcon = Cookie;
  readonly ScaleIcon = Scale;
  readonly GlobeIcon = Globe;
}
