import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NumberInputComponent } from './number-input.component';
import { LanguageService } from '../../services/language.service';

describe('NumberInputComponent', () => {
  let fixture: ComponentFixture<NumberInputComponent>;
  let component: NumberInputComponent;

  beforeEach(async () => {
    const languageServiceMock = {
      currentLang: signal('en'),
      translate: vi.fn((key: string) => key),
    };

    await TestBed.configureTestingModule({
      imports: [NumberInputComponent],
      providers: [{ provide: LanguageService, useValue: languageServiceMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(NumberInputComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('inputId', 'kitchenWarm');
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('should render semantic number input, optional unit suffix, and stepper buttons', () => {
    fixture.componentRef.setInput('value', 1245);
    fixture.componentRef.setInput('unit', 'L');
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    const unit = fixture.nativeElement.querySelector('.number-unit') as HTMLElement;
    const decBtn = fixture.nativeElement.querySelector(
      '.stepper-btn--decrement',
    ) as HTMLButtonElement;
    const incBtn = fixture.nativeElement.querySelector(
      '.stepper-btn--increment',
    ) as HTMLButtonElement;

    expect(input.id).toBe('kitchenWarm');
    expect(input.value).toBe('1245');
    expect(unit.textContent?.trim()).toBe('L');
    expect(decBtn.disabled).toBe(false);
    expect(incBtn.disabled).toBe(false);
  });

  it('should disable decrement when empty or at minimum and increment from empty to step', () => {
    const spy = vi.fn();
    component.valueChange.subscribe(spy);

    const decBtn = fixture.nativeElement.querySelector(
      '.stepper-btn--decrement',
    ) as HTMLButtonElement;
    const incBtn = fixture.nativeElement.querySelector(
      '.stepper-btn--increment',
    ) as HTMLButtonElement;

    expect(decBtn.disabled).toBe(true);
    incBtn.click();
    expect(spy).toHaveBeenCalledWith(1);
  });

  it('should step by 1 on click and by largeStep (10) on Shift+ArrowUp/ArrowDown', () => {
    fixture.componentRef.setInput('value', 25);
    fixture.detectChanges();

    const spy = vi.fn();
    component.valueChange.subscribe(spy);

    const input = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, cancelable: true }),
    );
    expect(spy).toHaveBeenLastCalledWith(35);

    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true, cancelable: true }),
    );
    expect(spy).toHaveBeenLastCalledWith(15);

    const decBtn = fixture.nativeElement.querySelector(
      '.stepper-btn--decrement',
    ) as HTMLButtonElement;
    decBtn.click();
    expect(spy).toHaveBeenLastCalledWith(24);
  });

  it('should strip non-numeric characters on input and prevent disallowed integer keys', () => {
    const spy = vi.fn();
    component.valueChange.subscribe(spy);

    const input = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    for (const key of ['-', '+', 'e', 'E', '.', ',']) {
      const event = new KeyboardEvent('keydown', { key, cancelable: true });
      input.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }

    input.value = '42';
    input.dispatchEvent(new Event('input'));
    expect(spy).toHaveBeenCalledWith(42);

    input.value = '';
    input.dispatchEvent(new Event('input'));
    expect(spy).toHaveBeenLastCalledWith(null);
  });

  it('should clamp stepper values to min and max bounds', () => {
    fixture.componentRef.setInput('min', 0);
    fixture.componentRef.setInput('max', 50);
    fixture.componentRef.setInput('value', 48);
    fixture.detectChanges();

    const spy = vi.fn();
    component.valueChange.subscribe(spy);

    const input = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, cancelable: true }),
    );
    expect(spy).toHaveBeenCalledWith(50);

    fixture.componentRef.setInput('value', 50);
    fixture.detectChanges();
    const incBtn = fixture.nativeElement.querySelector(
      '.stepper-btn--increment',
    ) as HTMLButtonElement;
    expect(incBtn.disabled).toBe(true);
  });

  it('should blur focused input on wheel event to prevent accidental scroll edits', () => {
    const input = fixture.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    input.focus();
    const blurSpy = vi.spyOn(input, 'blur');

    input.dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    expect(blurSpy).toHaveBeenCalledTimes(1);
  });
});
