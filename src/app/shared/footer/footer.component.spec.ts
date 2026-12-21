import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { APP_VERSION } from '../../app.constants';
import { LanguageService } from '../../services/language.service';
import { FooterComponent } from './footer.component';

describe('FooterComponent', () => {
  let fixture: ComponentFixture<FooterComponent>;
  let component: FooterComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FooterComponent],
      providers: [
        provideRouter([]),
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FooterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render the compact workspace footer by default with brand, version, and navigation', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.footer-compact')).toBeTruthy();
    expect(compiled.querySelector('.footer-grid')).toBeNull();
    expect(compiled.querySelector('app-brand-icon')).toBeTruthy();
    expect(compiled.querySelector('.footer-version')).toBeTruthy();
    expect(compiled.querySelector('.benchmarks-link')).toBeTruthy();
    expect(compiled.querySelector('.changelog-link')).toBeTruthy();
    expect(compiled.querySelector('.release-plan-link')).toBeTruthy();
    expect(compiled.querySelector('.privacy-link')).toBeTruthy();
    expect(compiled.querySelector('.github-link')).toBeTruthy();
    expect(compiled.querySelector('.donate-link')).toBeTruthy();
  });

  it('should render the multi-column full footer when variant is full', () => {
    fixture.componentRef.setInput('variant', 'full');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.app-footer--full')).toBeTruthy();
    expect(compiled.querySelector('.footer-grid')).toBeTruthy();
    expect(compiled.querySelectorAll('.footer-col')).toHaveLength(3);
    expect(compiled.querySelector('.footer-tagline')).toBeTruthy();
    expect(compiled.querySelector('.footer-bottom')).toBeTruthy();
    expect(compiled.querySelector('.donate-link')).toBeTruthy();
  });

  it('should expose a valid semantic appVersion matching APP_VERSION', () => {
    expect(component.appVersion).toBe(APP_VERSION);
    expect(component.appVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect(component.versionParams).toEqual({ version: APP_VERSION });
  });

  it('should open and close the support modal state when triggered', () => {
    expect(component.showSupportModal()).toBe(false);

    const donateButton = fixture.nativeElement.querySelector('.donate-link') as HTMLButtonElement;
    donateButton.click();
    expect(component.showSupportModal()).toBe(true);

    component.closeSupportModal();
    expect(component.showSupportModal()).toBe(false);
  });
});
