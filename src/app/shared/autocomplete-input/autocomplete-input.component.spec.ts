import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AutocompleteInputComponent, AutocompleteOption } from './autocomplete-input.component';

describe('AutocompleteInputComponent', () => {
  let component: AutocompleteInputComponent;
  let fixture: ComponentFixture<AutocompleteInputComponent>;

  const sampleOptions: readonly AutocompleteOption[] = [
    {
      id: 'preset_washing',
      label: 'Waschmaschine (Keller)',
      badgeLabel: 'Kaltwasser',
      badgeVariant: 'cold',
    },
    {
      id: 'preset_garden',
      label: 'Garten / Außenbereich',
      badgeLabel: 'Kaltwasser',
      badgeVariant: 'cold',
    },
    { id: 'preset_guest_wc', label: 'Gäste-WC', badgeLabel: 'Kaltwasser', badgeVariant: 'cold' },
    {
      id: 'preset_second_bath',
      label: 'Zweites Badezimmer',
      badgeLabel: 'Beide',
      badgeVariant: 'both',
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AutocompleteInputComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AutocompleteInputComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('inputId', 'test-location');
    fixture.componentRef.setInput('options', sampleOptions);
    fixture.componentRef.setInput('suggestionsLabel', 'Vorgeschlagene Orte');
    fixture.detectChanges();
  });

  it('should open all suggestions on focus when value is empty or matches an option', () => {
    const inputEl = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    inputEl.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();

    const renderedOptions = fixture.nativeElement.querySelectorAll('[role="option"]');
    expect(renderedOptions).toHaveLength(sampleOptions.length);

    // Also show all options when value exact-matches a prefilled preset
    fixture.componentRef.setInput('value', 'Waschmaschine (Keller)');
    fixture.detectChanges();
    inputEl.dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    inputEl.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('[role="option"]')).toHaveLength(
      sampleOptions.length,
    );
  });

  it('should filter options as user types and emit valueChange', () => {
    const valueSpy = vi.fn();
    component.valueChange.subscribe(valueSpy);

    const inputEl = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    inputEl.value = 'gaste';
    inputEl.dispatchEvent(new Event('input'));
    fixture.componentRef.setInput('value', 'gaste');
    fixture.detectChanges();

    expect(valueSpy).toHaveBeenCalledWith('gaste');
    const renderedOptions = fixture.nativeElement.querySelectorAll('[role="option"]');
    expect(renderedOptions).toHaveLength(1);
    expect(renderedOptions[0].textContent).toContain('Gäste-WC');
  });

  it('should emit optionSelected and close dropdown when an option is clicked', () => {
    const selectedSpy = vi.fn();
    component.optionSelected.subscribe(selectedSpy);

    const inputEl = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    inputEl.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();

    const options = fixture.nativeElement.querySelectorAll('[role="option"]');
    (options[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(selectedSpy).toHaveBeenCalledWith(sampleOptions[1]);
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();
  });

  it('should support ArrowDown, ArrowUp, Enter, and Escape stopping propagation', () => {
    const selectedSpy = vi.fn();
    component.optionSelected.subscribe(selectedSpy);

    const inputEl = fixture.nativeElement.querySelector('input') as HTMLInputElement;

    // ArrowDown opens and highlights first option
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    fixture.detectChanges();
    expect(component['highlightedIndex']()).toBe(0);

    // ArrowDown again moves to index 1
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    fixture.detectChanges();
    expect(component['highlightedIndex']()).toBe(1);

    // ArrowUp moves back to index 0
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }));
    fixture.detectChanges();
    expect(component['highlightedIndex']()).toBe(0);

    // Escape closes dropdown and stops propagation so parent modal stays open
    const escapeEvent = new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    });
    const stopPropagationSpy = vi.spyOn(escapeEvent, 'stopPropagation');
    inputEl.dispatchEvent(escapeEvent);
    fixture.detectChanges();

    expect(stopPropagationSpy).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();

    // Re-open with ArrowDown and confirm with Enter
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    fixture.detectChanges();
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    fixture.detectChanges();

    expect(selectedSpy).toHaveBeenCalledWith(sampleOptions[0]);
  });

  it('should stay closed and hide toggle button when disabled', () => {
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.autocomplete-toggle-btn')).toBeNull();

    const inputEl = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    inputEl.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();
  });

  it('should emit dropdownOpenChange when opening and closing', () => {
    const openSpy = vi.fn();
    component.dropdownOpenChange.subscribe(openSpy);

    const toggleBtn = fixture.nativeElement.querySelector(
      '.autocomplete-toggle-btn',
    ) as HTMLButtonElement;
    toggleBtn.click();
    fixture.detectChanges();
    expect(openSpy).toHaveBeenLastCalledWith(true);

    toggleBtn.click();
    fixture.detectChanges();
    expect(openSpy).toHaveBeenLastCalledWith(false);
  });

  it('should bind required combobox ARIA attributes when options exist and omit them when empty', () => {
    const inputEl = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(inputEl.getAttribute('role')).toBe('combobox');
    expect(inputEl.getAttribute('aria-autocomplete')).toBe('list');
    expect(inputEl.getAttribute('aria-expanded')).toBe('false');
    expect(inputEl.getAttribute('aria-controls')).toBe('test-location-suggestions');

    inputEl.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(inputEl.getAttribute('aria-expanded')).toBe('true');

    fixture.componentRef.setInput('options', []);
    fixture.detectChanges();
    expect(inputEl.getAttribute('role')).toBeNull();
    expect(inputEl.getAttribute('aria-expanded')).toBeNull();
    expect(inputEl.getAttribute('aria-controls')).toBeNull();
  });
});
