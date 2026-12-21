import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { Droplets, Flame, Lightbulb, LucideAngularModule, X, Zap } from 'lucide-angular';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { CountryFactsService } from '../../services/country-facts.service';
import { ElectricityCountryFactsService } from '../../services/electricity-country-facts.service';
import { HeatingFactsService } from '../../services/heating-facts.service';
import { LanguageService } from '../../services/language.service';
import type { CountryBenchmarkRow } from '../benchmarks.component';

export type FactCategory = 'water' | 'electricity' | 'heating';

interface DisplayedFactsState {
  readonly category: FactCategory;
  readonly facts: readonly string[];
}

interface DisplayedFactsSource {
  readonly countryCode: string;
  readonly lang: string;
  readonly category: FactCategory;
  readonly facts: readonly string[];
}

@Component({
  selector: 'app-country-facts-modal',
  standalone: true,
  imports: [LucideAngularModule, TranslatePipe],
  templateUrl: './country-facts-modal.component.html',
  styleUrl: './country-facts-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountryFactsModalComponent {
  private readonly countryFactsService = inject(CountryFactsService);
  private readonly electricityFactsService = inject(ElectricityCountryFactsService);
  private readonly heatingFactsService = inject(HeatingFactsService);
  private readonly languageService = inject(LanguageService);

  readonly country = input.required<CountryBenchmarkRow>();
  readonly initialCategory = input<FactCategory>('water');
  readonly closeModal = output<void>();

  readonly XIcon = X;
  readonly DropletsIcon = Droplets;
  readonly ZapIcon = Zap;
  readonly FlameIcon = Flame;
  readonly LightbulbIcon = Lightbulb;

  private readonly categoryResetKey = computed(
    () => `${this.country().code}:${this.initialCategory()}`,
  );

  // Memoized key via computed() ensures linkedSignal only resets when country code or
  // initialCategory actually changes — not when country() emits a new object reference
  // for the same country.
  readonly activeCategory = linkedSignal<string, FactCategory>({
    source: this.categoryResetKey,
    computation: (source, previous) =>
      previous?.source === source ? previous.value : this.initialCategory(),
  });

  readonly facts = computed<readonly string[]>(() => {
    this.languageService.currentLang?.();
    this.languageService.translationVersion?.();
    this.languageService.factsVersion?.();
    const code = this.country().code;
    const category = this.activeCategory();

    if (category === 'electricity') {
      return this.electricityFactsService.getFacts(code);
    }
    if (category === 'heating') {
      return this.heatingFactsService.getFacts(code);
    }
    return this.countryFactsService.getFacts(code);
  });

  // Keep displaying the previously loaded facts for the same country and language while a
  // newly selected category's lazy facts bundle is still loading, preventing a brief flash
  // of the loading placeholder and modal height collapse on first switch.
  private readonly displayedState = linkedSignal<DisplayedFactsSource, DisplayedFactsState>({
    source: () => ({
      countryCode: this.country().code,
      lang: this.languageService.currentLang?.() ?? '',
      category: this.activeCategory(),
      facts: this.facts(),
    }),
    computation: (source, previous) => {
      if (source.facts.length > 0) {
        return { category: source.category, facts: source.facts };
      }

      if (!previous) {
        return { category: source.category, facts: [] };
      }

      const sameContext =
        previous.source.countryCode === source.countryCode && previous.source.lang === source.lang;
      if (sameContext && previous.value.facts.length > 0) {
        return previous.value;
      }

      return { category: source.category, facts: [] };
    },
  });

  readonly displayedFacts = computed<readonly string[]>(() => this.displayedState().facts);
  readonly displayedCategory = computed<FactCategory>(() => this.displayedState().category);
  readonly isSwitchingCategory = computed<boolean>(
    () => this.facts().length === 0 && this.displayedFacts().length > 0,
  );

  selectCategory(category: FactCategory): void {
    this.activeCategory.set(category);
  }

  onClose(): void {
    this.closeModal.emit();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.onClose();
  }
}
