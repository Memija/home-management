import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HeatingRoomItemComponent } from './heating-room-item.component';
import { HeatingRoomViewState } from '../heating-rooms-modal.utils';
import { LanguageService } from '../../../services/language.service';

describe('HeatingRoomItemComponent', () => {
  let component: HeatingRoomItemComponent;
  let fixture: ComponentFixture<HeatingRoomItemComponent>;

  const baseRoom: HeatingRoomViewState = {
    id: 'room_1',
    name: 'Living Room',
    hasData: false,
    isLocked: false,
    error: null,
    roomOptions: [{ id: 'HEATING.ROOM_KITCHEN', label: 'Kitchen' }],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeatingRoomItemComponent],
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

    fixture = TestBed.createComponent(HeatingRoomItemComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('room', baseRoom);
    fixture.detectChanges();
  });

  it('should emit remove when remove button is clicked', () => {
    const removeSpy = vi.fn();
    component.remove.subscribe(removeSpy);

    const removeBtn = fixture.nativeElement.querySelector('.remove-btn') as HTMLButtonElement;
    removeBtn.click();
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });

  it('should emit unlockRequest when locked and lock when unlocked on rooms with data', () => {
    const unlockSpy = vi.fn();
    const lockSpy = vi.fn();
    component.unlockRequest.subscribe(unlockSpy);
    component.lock.subscribe(lockSpy);

    fixture.componentRef.setInput('room', { ...baseRoom, hasData: true, isLocked: true });
    fixture.detectChanges();

    const lockBtn = fixture.nativeElement.querySelector('.lock-btn') as HTMLButtonElement;
    lockBtn.click();
    expect(unlockSpy).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('room', { ...baseRoom, hasData: true, isLocked: false });
    fixture.detectChanges();

    lockBtn.click();
    expect(lockSpy).toHaveBeenCalledTimes(1);
  });

  it('should render validation error when present', () => {
    fixture.componentRef.setInput('room', {
      ...baseRoom,
      error: 'HEATING.ERROR_ROOM_NAME_REQUIRED',
    });
    fixture.detectChanges();

    const errorEl = fixture.nativeElement.querySelector('.error-message') as HTMLElement;
    expect(errorEl?.textContent).toContain('HEATING.ERROR_ROOM_NAME_REQUIRED');
  });
});
