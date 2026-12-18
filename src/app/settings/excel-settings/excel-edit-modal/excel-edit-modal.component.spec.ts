import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ExcelEditModalComponent } from './excel-edit-modal.component';
import { LanguageService } from '../../../services/language.service';

describe('ExcelEditModalComponent', () => {
  let component: ExcelEditModalComponent;
  let fixture: ComponentFixture<ExcelEditModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExcelEditModalComponent],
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

    fixture = TestBed.createComponent(ExcelEditModalComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('show', true);
    fixture.componentRef.setInput('heatingDateFieldState', {
      value: 'Date',
      validationError: '',
      isDuplicate: false,
    });
    fixture.detectChanges();
  });

  it('should emit closeModal, resetDefaults, and save when modal buttons are clicked', () => {
    const closeSpy = vi.fn();
    const resetSpy = vi.fn();
    const saveSpy = vi.fn();
    component.closeModal.subscribe(closeSpy);
    component.resetDefaults.subscribe(resetSpy);
    component.save.subscribe(saveSpy);

    (fixture.nativeElement.querySelector('.close-btn') as HTMLButtonElement).click();
    expect(closeSpy).toHaveBeenCalledTimes(1);

    (
      fixture.nativeElement.querySelector('.modal-footer .btn-secondary') as HTMLButtonElement
    ).click();
    expect(resetSpy).toHaveBeenCalledTimes(1);

    (
      fixture.nativeElement.querySelector('.modal-footer .btn-primary') as HTMLButtonElement
    ).click();
    expect(saveSpy).toHaveBeenCalledTimes(1);
  });

  it('should disable save button when form is invalid', () => {
    fixture.componentRef.setInput('isFormValid', false);
    fixture.detectChanges();

    const saveBtn = fixture.nativeElement.querySelector(
      '.modal-footer .btn-primary',
    ) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
  });
});
