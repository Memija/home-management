import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { WaterMeterCardComponent } from './water-meter-card.component';
import { WaterMeterViewState } from '../water-meters-modal.utils';
import { LanguageService } from '../../../services/language.service';

describe('WaterMeterCardComponent', () => {
  let component: WaterMeterCardComponent;
  let fixture: ComponentFixture<WaterMeterCardComponent>;

  const baseMeter: WaterMeterViewState = {
    id: 'meter_1',
    name: 'Washing Machine',
    mode: 'cold',
    accentColor: '#7c3aed',
    hasData: false,
    isLocked: false,
    error: null,
    locationOptions: [{ id: 'WATER.METERS.PRESET_GARDEN', label: 'Garden' }],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WaterMeterCardComponent],
      providers: [
        {
          provide: LanguageService,
          useValue: {
            translate: vi.fn((key: string) => key),
            currentLang: signal('en'),
            translationVersion: signal(0),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WaterMeterCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('meter', baseMeter);
    fixture.detectChanges();
  });

  it('should emit modeChange and remove when controls are clicked', () => {
    const modeSpy = vi.fn();
    const removeSpy = vi.fn();
    component.modeChange.subscribe(modeSpy);
    component.remove.subscribe(removeSpy);

    const bothBtn = fixture.nativeElement.querySelector('.mode-pill--both') as HTMLButtonElement;
    bothBtn.click();
    expect(modeSpy).toHaveBeenCalledWith('both');

    const deleteBtn = fixture.nativeElement.querySelector(
      '.delete-action-btn',
    ) as HTMLButtonElement;
    deleteBtn.click();
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });

  it('should emit unlockRequest when locked and lock when unlocked on meters with data', () => {
    const unlockSpy = vi.fn();
    const lockSpy = vi.fn();
    component.unlockRequest.subscribe(unlockSpy);
    component.lock.subscribe(lockSpy);

    fixture.componentRef.setInput('meter', { ...baseMeter, hasData: true, isLocked: true });
    fixture.detectChanges();

    const lockBtn = fixture.nativeElement.querySelector('.lock-btn') as HTMLButtonElement;
    lockBtn.click();
    expect(unlockSpy).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('meter', { ...baseMeter, hasData: true, isLocked: false });
    fixture.detectChanges();

    lockBtn.click();
    expect(lockSpy).toHaveBeenCalledTimes(1);
  });

  it('should render inline error message when error is present', () => {
    fixture.componentRef.setInput('meter', {
      ...baseMeter,
      error: 'WATER.METERS.ERROR_NAME_REQUIRED',
    });
    fixture.detectChanges();

    const errorEl = fixture.nativeElement.querySelector('.inline-error') as HTMLElement;
    expect(errorEl?.textContent).toContain('WATER.METERS.ERROR_NAME_REQUIRED');
  });
});
