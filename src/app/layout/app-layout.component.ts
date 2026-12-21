import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from '../shared/header/header.component';
import { FooterComponent } from '../shared/footer/footer.component';
import { MenuBarComponent } from '../shared/menu-bar/menu-bar.component';
import { NatureTreeComponent } from '../shared/nature-tree/nature-tree.component';
import { ThemeService } from '../services/theme.service';
import { SeasonService } from '../services/season.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, MenuBarComponent, NatureTreeComponent],
  templateUrl: './app-layout.component.html',
  styleUrl: './app-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLayoutComponent {
  // Inject ThemeService to ensure it initializes when entering the app
  private readonly themeService = inject(ThemeService);
  protected readonly seasonService = inject(SeasonService);
}
