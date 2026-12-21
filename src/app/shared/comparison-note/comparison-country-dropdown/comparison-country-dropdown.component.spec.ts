import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ComparisonCountryDropdownComponent,
  ComparisonCountryOption,
} from './comparison-country-dropdown.component';
import { LanguageService } from '../../../services/language.service';

const SAMPLE_OPTIONS: readonly ComparisonCountryOption[] = [
  {
    code: 'DE',
    codeLower: 'de',
    name: 'Germany',
    average: 121,
    averageLabel: '121 L',
    flagUrl: '/flags/de.png',
  },
  {
    code: 'AT',
    codeLower: 'at',
    name: 'Österreich',
    average: 130,
    averageLabel: '130 L',
    flagUrl: '/flags/at.png',
  },
  {
    code: 'US',
    codeLower: 'us',
    name: 'USA',
    average: 310,
    averageLabel: '310 L',
    flagUrl: '/flags/us.png',
  },
];

describe('ComparisonCountryDropdownComponent', () => {
  let component: ComparisonCountryDropdownComponent;
  let fixture: ComponentFixture<ComparisonCountryDropdownComponent>;

  beforeEach(async () => {
    const mockLanguageService = {
      currentLang: signal('en'),
      translate: vi.fn((key: string) => key),
    };

    await TestBed.configureTestingModule({
      imports: [ComparisonCountryDropdownComponent],
      providers: [{ provide: LanguageService, useValue: mockLanguageService }],
    }).compileComponents();

    fixture = TestBed.createComponent(ComparisonCountryDropdownComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('options', SAMPLE_OPTIONS);
    fixture.componentRef.setInput('selectedCode', 'DE');
    fixture.detectChanges();
  });

  it('should render selected country flag, name, and benchmark metric in trigger', () => {
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('#comparison-country');
    expect(trigger).not.toBeNull();
    expect(trigger?.querySelector('img')?.getAttribute('src')).toBe('/flags/de.png');
    expect(trigger?.querySelector('.trigger-name')?.textContent?.trim()).toBe('Germany');
    expect(trigger?.querySelector('.trigger-metric')?.textContent?.trim()).toBe('121 L');
  });

  it('should open panel with flag images for every country and emit selected code on click', () => {
    const root = fixture.nativeElement as HTMLElement;
    const selectSpy = vi.spyOn(component.countrySelect, 'emit');

    root.querySelector<HTMLButtonElement>('#comparison-country')?.click();
    fixture.detectChanges();

    const options = Array.from(root.querySelectorAll<HTMLButtonElement>('.country-option'));
    expect(options).toHaveLength(3);
    expect(options.map((el) => el.querySelector('img')?.getAttribute('src'))).toEqual([
      '/flags/de.png',
      '/flags/at.png',
      '/flags/us.png',
    ]);

    options[2].click();
    fixture.detectChanges();

    expect(selectSpy).toHaveBeenCalledWith('US');
    expect(root.querySelector('.country-dropdown-panel')).toBeNull();
  });

  it('should filter countries diacritic-insensitively and show empty state when unmatched', () => {
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#comparison-country')?.click();
    fixture.detectChanges();

    const searchInput = root.querySelector<HTMLInputElement>('.search-input')!;
    searchInput.value = 'oster';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const options = root.querySelectorAll('.country-option');
    expect(options).toHaveLength(1);
    expect(options[0].textContent).toContain('Österreich');

    searchInput.value = 'zzzz';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(root.querySelectorAll('.country-option')).toHaveLength(0);
    expect(root.querySelector('.empty-results')).not.toBeNull();
  });

  it('should support keyboard navigation with ArrowDown, Enter, and Escape', () => {
    const root = fixture.nativeElement as HTMLElement;
    const selectSpy = vi.spyOn(component.countrySelect, 'emit');

    const trigger = root.querySelector<HTMLButtonElement>('#comparison-country')!;
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();

    const panel = root.querySelector<HTMLElement>('.country-dropdown-panel')!;
    expect(panel).not.toBeNull();

    // Active starts at index 0 (Germany); ArrowDown moves to index 1 (Österreich)
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(selectSpy).toHaveBeenCalledWith('AT');
    expect(root.querySelector('.country-dropdown-panel')).toBeNull();

    // Open again and press Escape to close
    trigger.click();
    fixture.detectChanges();
    root
      .querySelector<HTMLElement>('.country-dropdown-panel')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(root.querySelector('.country-dropdown-panel')).toBeNull();
  });

  it('should not open when disabled', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('#comparison-country')?.click();
    fixture.detectChanges();

    expect(root.querySelector('.country-dropdown-panel')).toBeNull();
  });
});
