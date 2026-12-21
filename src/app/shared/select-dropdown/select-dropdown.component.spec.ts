import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Calendar } from 'lucide-angular';
import { SelectDropdownComponent, SelectDropdownOption } from './select-dropdown.component';

const OPTIONS: readonly SelectDropdownOption[] = [
  { value: '', label: 'Year' },
  { value: '2025', label: '2025' },
  { value: '2024', label: '2024', disabled: true },
  { value: '2023', label: '2023' },
];

describe('SelectDropdownComponent', () => {
  let component: SelectDropdownComponent;
  let fixture: ComponentFixture<SelectDropdownComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectDropdownComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectDropdownComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('value', '');
    fixture.componentRef.setInput('icon', Calendar);
    fixture.componentRef.setInput('triggerId', 'year-filter');
    fixture.componentRef.setInput('ariaLabel', 'Filter by year');
    fixture.detectChanges();
  });

  it('should display the selected option label and leading icon', () => {
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('#year-filter');
    expect(trigger).not.toBeNull();
    expect(trigger?.querySelector('.trigger-label')?.textContent?.trim()).toBe('Year');
    expect(trigger?.querySelector('.leading-icon')).not.toBeNull();
  });

  it('should open panel, skip disabled options on click, and emit selected value', () => {
    const root = fixture.nativeElement as HTMLElement;
    const changeSpy = vi.spyOn(component.valueChange, 'emit');

    root.querySelector<HTMLButtonElement>('#year-filter')?.click();
    fixture.detectChanges();

    const optionBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('.select-option'));
    expect(optionBtns).toHaveLength(4);
    expect(optionBtns[2].disabled).toBe(true);

    // Disabled option should not emit
    optionBtns[2].click();
    expect(changeSpy).not.toHaveBeenCalled();

    // Enabled option emits and closes
    optionBtns[1].click();
    fixture.detectChanges();
    expect(changeSpy).toHaveBeenCalledWith('2025');
    expect(root.querySelector('.select-panel')).toBeNull();
  });

  it('should support keyboard navigation skipping disabled options and Escape to close', () => {
    const root = fixture.nativeElement as HTMLElement;
    const changeSpy = vi.spyOn(component.valueChange, 'emit');
    const trigger = root.querySelector<HTMLButtonElement>('#year-filter')!;

    // ArrowDown opens at index 0 ('Year')
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    fixture.detectChanges();
    expect(root.querySelector('.select-panel')).not.toBeNull();

    // ArrowDown -> index 1 (2025), ArrowDown -> skips disabled index 2 -> index 3 (2023)
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(changeSpy).toHaveBeenCalledWith('2023');
    expect(root.querySelector('.select-panel')).toBeNull();

    // Open again and close with Escape
    trigger.click();
    fixture.detectChanges();
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(root.querySelector('.select-panel')).toBeNull();
  });

  it('should apply right alignment and upward placement classes', () => {
    fixture.componentRef.setInput('align', 'right');
    fixture.componentRef.setInput('placement', 'up');
    fixture.componentRef.setInput('isActiveFilter', true);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('#year-filter')!;
    expect(trigger.classList.contains('active-filter')).toBe(true);

    trigger.click();
    fixture.detectChanges();
    const panel = root.querySelector<HTMLElement>('.select-panel')!;
    expect(panel.classList.contains('align-right')).toBe(true);
    expect(panel.classList.contains('place-up')).toBe(true);
  });
});
