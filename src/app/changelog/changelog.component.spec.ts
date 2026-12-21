import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangelogComponent } from './changelog.component';
import {
  LucideAngularModule,
  Camera,
  CircleCheck,
  History,
  Zap,
  ShieldCheck,
  TrendingUp,
  Gauge,
  MessageSquareHeart,
} from 'lucide-angular';
import { By } from '@angular/platform-browser';
import { LanguageService, Language } from '../services/language.service';
import { ChangeDetectorRef, signal } from '@angular/core';

describe('ChangelogComponent', () => {
  let component: ChangelogComponent;
  let fixture: ComponentFixture<ChangelogComponent>;
  let mockLanguageService: Partial<LanguageService>;

  beforeEach(async () => {
    mockLanguageService = {
      currentLang: signal<Language>('en'),
      translate: (key: string) => key,
    };

    await TestBed.configureTestingModule({
      imports: [
        ChangelogComponent,
        LucideAngularModule.pick({
          Camera,
          CircleCheck,
          History,
          Zap,
          ShieldCheck,
          TrendingUp,
          Gauge,
          MessageSquareHeart,
        }),
      ],
      providers: [{ provide: LanguageService, useValue: mockLanguageService }],
    }).compileComponents();

    fixture = TestBed.createComponent(ChangelogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render the hero section with correct title and subtitle', () => {
    const heroTitle = fixture.debugElement.query(By.css('.changelog-hero h1'));
    const heroSubtitle = fixture.debugElement.query(By.css('.changelog-hero p'));

    expect(heroTitle).toBeTruthy();
    expect(heroTitle.nativeElement.textContent.trim()).toBe('CHANGELOG.TITLE');

    expect(heroSubtitle).toBeTruthy();
    expect(heroSubtitle.nativeElement.textContent.trim()).toBe('CHANGELOG.SUBTITLE');
  });

  it('should render version blocks based on versions data', () => {
    const versionBlocks = fixture.debugElement.queryAll(By.css('.version-block'));
    expect(versionBlocks).toHaveLength(component.versions.length);

    const versionLabel = versionBlocks[0].query(By.css('.version-pill span'));
    expect(versionLabel.nativeElement.textContent.trim()).toBe(component.versions[0].labelKey);

    const entries = versionBlocks[0].queryAll(By.css('.entry-card'));
    expect(entries).toHaveLength(component.versions[0].entries.length);
  });

  it('should render entry cards correctly', () => {
    const firstEntryCard = fixture.debugElement.query(By.css('.entry-card'));
    expect(firstEntryCard).toBeTruthy();

    expect(firstEntryCard.classes['enhancement-feature']).toBeTruthy();

    const title = firstEntryCard.query(By.css('.entry-content h2'));
    const desc = firstEntryCard.query(By.css('.entry-content p'));

    expect(title.nativeElement.textContent.trim()).toBe('RELEASE_PLAN.FEATURE_5_TITLE');
    expect(desc.nativeElement.textContent.trim()).toBe('RELEASE_PLAN.FEATURE_5_DESC');
    expect(firstEntryCard.query(By.css('.user-request-badge'))).toBeNull();
  });

  it('should render the user request badge alongside shipped badge for user-requested entries', () => {
    const versionBlocks = fixture.debugElement.queryAll(By.css('.version-block'));
    const v120Cards = versionBlocks[0].queryAll(By.css('.entry-card'));
    const extraMetersCard = v120Cards.find(
      (card) =>
        card.query(By.css('.entry-content h2')).nativeElement.textContent.trim() ===
        'RELEASE_PLAN.FEATURE_15_TITLE',
    );

    expect(extraMetersCard).toBeTruthy();
    expect(extraMetersCard!.classes['new-feature']).toBeTruthy();

    const userRequestBadge = extraMetersCard!.query(By.css('.user-request-badge span'));
    const shippedBadge = extraMetersCard!.query(By.css('.shipped-badge span'));

    expect(userRequestBadge).toBeTruthy();
    expect(userRequestBadge.nativeElement.textContent.trim()).toBe('CHANGELOG.USER_REQUEST');
    expect(shippedBadge).toBeTruthy();
    expect(shippedBadge.nativeElement.textContent.trim()).toBe('CHANGELOG.SHIPPED');
  });

  describe('Edge cases', () => {
    it('should handle empty versions array', () => {
      // Empty the array to remove all versions
      component.versions.length = 0;
      fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();

      const versionBlocks = fixture.debugElement.queryAll(By.css('.version-block'));
      expect(versionBlocks).toHaveLength(0);
    });

    it('should handle version with empty entries', () => {
      // Empty the entries of the existing version to avoid creating new lucide-icon instances
      // which can trigger ExpressionChangedAfterItHasBeenCheckedError in tests
      if (component.versions.length === 0) {
        component.versions.push({
          version: '1.1.0',
          labelKey: 'CHANGELOG.V1_1_0_LABEL',
          entries: [],
        });
      } else {
        component.versions[0].entries = [];
      }

      // We wrap detectChanges in try/catch just in case the push above executes and triggers the known lucide-angular test error
      try {
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();
      } catch (e: unknown) {
        if (
          !(e instanceof Error) ||
          !e.message.includes('ExpressionChangedAfterItHasBeenCheckedError')
        ) {
          throw e;
        }
      }

      const versionBlocks = fixture.debugElement.queryAll(By.css('.version-block'));
      // Since we either kept the 1 version or added 1, length should be at least 1
      expect(versionBlocks.length).toBeGreaterThan(0);

      const entries = versionBlocks[0].queryAll(By.css('.entry-card'));
      expect(entries).toHaveLength(0);
    });
  });
});
