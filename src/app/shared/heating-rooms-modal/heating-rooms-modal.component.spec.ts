import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeatingRoomsModalComponent } from './heating-rooms-modal.component';
import { HeatingRoomsService } from '../../services/heating-rooms.service';
import { LanguageService } from '../../services/language.service';
import { signal, WritableSignal } from '@angular/core';
import { vi, describe, it, expect, beforeEach } from 'vitest';

describe('HeatingRoomsModalComponent', () => {
  let component: HeatingRoomsModalComponent;
  let fixture: ComponentFixture<HeatingRoomsModalComponent>;
  let mockLanguageService: {
    translate: ReturnType<typeof vi.fn>;
    currentLang: WritableSignal<string>;
    translationVersion: WritableSignal<number>;
  };
  let mockRoomsService: {
    exportRooms: ReturnType<typeof vi.fn>;
    importRooms: ReturnType<typeof vi.fn>;
    rooms: WritableSignal<{ id: string; name: string; type?: string }[]>;
  };

  beforeEach(async () => {
    mockLanguageService = {
      translate: vi.fn((key: string) => key),
      currentLang: signal('en'),
      translationVersion: signal(0),
    };

    mockRoomsService = {
      exportRooms: vi.fn(),
      importRooms: vi.fn(),
      rooms: signal([]),
    };

    await TestBed.configureTestingModule({
      imports: [HeatingRoomsModalComponent],
      providers: [
        { provide: LanguageService, useValue: mockLanguageService },
        { provide: HeatingRoomsService, useValue: mockRoomsService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HeatingRoomsModalComponent);
    component = fixture.componentInstance;

    fixture.componentRef.setInput('show', false);
    fixture.componentRef.setInput('rooms', []);
    fixture.componentRef.setInput('maxRooms', 5);
    fixture.componentRef.setInput('roomsWithDataArray', []);

    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('Initialization and modal show', () => {
    it('should initialize editingRooms and cache roomsWithData on modal show', () => {
      const initialRooms = [{ id: '1', name: 'Living Room' }];
      fixture.componentRef.setInput('rooms', initialRooms);
      fixture.componentRef.setInput('roomsWithDataArray', ['1']);

      component['onModalShow']();

      expect(component['editingRooms']()).toEqual(initialRooms);
      expect(component['editingRooms']()).not.toBe(initialRooms);
      expect(component['cachedRoomsWithData']().has('1')).toBe(true);
      expect(component['hasChanges']()).toBe(false);
    });
  });

  describe('Room validation', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('rooms', [
        { id: '1', name: 'Room 1' },
        { id: '2', name: 'Room 2' },
      ]);
      component['onModalShow']();
    });

    it('should return error for empty room name', () => {
      expect(component['getRoomError']('   ')).toBe('HEATING.ERROR_ROOM_NAME_REQUIRED');
    });

    it('should return error for invalid chars', () => {
      expect(component['getRoomError']('!@#$')).toBe('HEATING.ERROR_ROOM_NAME_INVALID_CHARS');
    });

    it('should return error for name exceeding maximum length', () => {
      const longName = 'a'.repeat(component.MAX_ROOM_NAME_LENGTH + 1);
      expect(component['getRoomError'](longName)).toBe('HEATING.ERROR_ROOM_NAME_TOO_LONG');
    });

    it('should return null for valid room name including Unicode and Cyrillic scripts', () => {
      expect(component['getRoomError']('Valid Name')).toBeNull();
      expect(component['getRoomError']('Küche')).toBeNull();
      expect(component['getRoomError']('Дневни Боравак')).toBeNull();
      expect(component['getRoomError']('Łazienka')).toBeNull();
    });
  });

  describe('Adding and removing rooms', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('rooms', [{ id: '1', name: 'Room 1' }]);
      fixture.componentRef.setInput('maxRooms', 2);
      component['onModalShow']();
    });

    it('should add a new room if below maxRooms limit', () => {
      component['addRoom']();

      const rooms = component['editingRooms']();
      expect(rooms).toHaveLength(2);
      expect(component['hasChanges']()).toBe(true);
      expect(component['canAddRoom']()).toBe(false);
    });

    it('should not add a room if maxRooms limit is reached', () => {
      component['addRoom']();
      component['addRoom']();

      expect(component['editingRooms']()).toHaveLength(2);
    });

    it('should remove a room', () => {
      component['removeRoom']('1');

      expect(component['editingRooms']()).toHaveLength(0);
      expect(component['hasChanges']()).toBe(true);
    });
  });

  describe('Lock and unlock state', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('rooms', [{ id: '1', name: 'Room 1' }]);
      fixture.componentRef.setInput('roomsWithDataArray', ['1']);
      component['onModalShow']();
    });

    it('should correctly identify locked rooms from cached data', () => {
      expect(component['isLocked']('1')).toBe(true);
      expect(component['hasData']('1')).toBe(true);
    });

    it('should unlock room when confirmed', () => {
      component['requestUnlock']('1');
      expect(component['pendingUnlockRoomId']()).toBe('1');

      component['confirmUnlock']();
      expect(component['isLocked']('1')).toBe(false);
      expect(component['pendingUnlockRoomId']()).toBeNull();
    });

    it('should cancel unlock request', () => {
      component['requestUnlock']('1');
      component['cancelUnlock']();
      expect(component['isLocked']('1')).toBe(true);
      expect(component['pendingUnlockRoomId']()).toBeNull();
    });

    it('should lock an unlocked room again', () => {
      component['requestUnlock']('1');
      component['confirmUnlock']();
      expect(component['isLocked']('1')).toBe(false);

      component['lockRoom']('1');
      expect(component['isLocked']('1')).toBe(true);
    });
  });

  describe('Discard warning and saving', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('rooms', [{ id: '1', name: 'Room 1' }]);
      component['onModalShow']();
    });

    it('should emit cancel immediately when clicking the close (X) button without changes', () => {
      vi.spyOn(component.cancelModal, 'emit');
      fixture.componentRef.setInput('show', true);
      fixture.detectChanges();

      const closeBtn = fixture.nativeElement.querySelector('.close-btn') as HTMLButtonElement;
      expect(closeBtn).toBeTruthy();
      closeBtn.click();
      fixture.detectChanges();

      expect(component['showDiscardWarning']()).toBe(false);
      expect(component.cancelModal.emit).toHaveBeenCalledTimes(1);
    });

    it('should show discard warning overlay when clicking the close (X) button with unsaved changes', () => {
      vi.spyOn(component.cancelModal, 'emit');
      fixture.componentRef.setInput('show', true);
      fixture.detectChanges();

      component['updateRoomName']('1', 'Living Room');
      fixture.detectChanges();

      const closeBtn = fixture.nativeElement.querySelector('.close-btn') as HTMLButtonElement;
      closeBtn.click();
      fixture.detectChanges();

      expect(component['showDiscardWarning']()).toBe(true);
      const discardModal = fixture.nativeElement.querySelector('app-delete-confirmation-modal');
      expect(discardModal).toBeTruthy();
      expect(component.cancelModal.emit).not.toHaveBeenCalled();

      const discardBtn = discardModal.querySelector('.btn-danger') as HTMLButtonElement;
      discardBtn.click();
      fixture.detectChanges();

      expect(component['showDiscardWarning']()).toBe(false);
      expect(component.cancelModal.emit).toHaveBeenCalledTimes(1);
    });

    it('should emit cancel immediately if no changes', () => {
      vi.spyOn(component.cancelModal, 'emit');

      component['onCancel']();

      expect(component['showDiscardWarning']()).toBe(false);
      expect(component.cancelModal.emit).toHaveBeenCalled();
    });

    it('should show discard warning if changes exist', () => {
      vi.spyOn(component.cancelModal, 'emit');

      component['hasChanges'].set(true);
      component['onCancel']();

      expect(component['showDiscardWarning']()).toBe(true);
      expect(component.cancelModal.emit).not.toHaveBeenCalled();

      component['cancelDiscard']();
      expect(component['showDiscardWarning']()).toBe(false);
      expect(component.cancelModal.emit).not.toHaveBeenCalled();

      component['hasChanges'].set(true);
      component['onCancel']();
      component['confirmDiscard']();

      expect(component['showDiscardWarning']()).toBe(false);
      expect(component.cancelModal.emit).toHaveBeenCalled();
    });

    it('should emit save with trimmed names if no errors', () => {
      vi.spyOn(component.save, 'emit');

      component['editingRooms'].set([{ id: '1', name: '   Room 1   ' }]);
      component['onSave']();

      expect(component.save.emit).toHaveBeenCalledWith([{ id: '1', name: 'Room 1' }]);
    });

    it('should not emit save if there are errors', () => {
      vi.spyOn(component.save, 'emit');

      component['editingRooms'].set([{ id: '1', name: '' }]);
      component['onSave']();

      expect(component.save.emit).not.toHaveBeenCalled();
    });
  });

  describe('Import/Export', () => {
    it('should trigger exportRooms from service', () => {
      component['exportConfiguration']();
      expect(mockRoomsService.exportRooms).toHaveBeenCalled();
    });

    it('should handle file import', async () => {
      const file = new File([''], 'test.json');
      const mockEvent = {
        target: {
          files: [file],
          value: 'test.json',
        },
      } as unknown as Event;

      mockRoomsService.importRooms.mockResolvedValue({ success: true });
      mockRoomsService.rooms.set([{ id: 'imported_1', name: 'Imported Room' }]);

      await component['importConfiguration'](mockEvent);

      expect(mockRoomsService.importRooms).toHaveBeenCalledWith(file);
      expect(component['editingRooms']()[0].id).toBe('imported_1');
      expect(component['hasChanges']()).toBe(true);
      expect((mockEvent.target as HTMLInputElement).value).toBe('');
    });

    it('should alert on file import failure', async () => {
      const badFile = new File([''], 'bad.json');
      const mockEvent = {
        target: {
          files: [badFile],
          value: 'bad.json',
        },
      } as unknown as Event;

      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => undefined);

      mockRoomsService.importRooms.mockResolvedValue({ success: false, error: 'Bad file format' });

      await component['importConfiguration'](mockEvent);

      expect(alertSpy).toHaveBeenCalledWith('Bad file format');
      expect(component['hasChanges']()).toBe(false);
    });
  });

  describe('Help modal', () => {
    it('should toggle help modal', () => {
      expect(component['showHelpModal']()).toBe(false);

      component['showHelp']();
      expect(component['showHelpModal']()).toBe(true);

      component['closeHelp']();
      expect(component['showHelpModal']()).toBe(false);
    });
  });

  describe('Room autocomplete suggestions', () => {
    it('should update localized room suggestions when selected language changes', () => {
      const translations: Record<string, Record<string, string>> = {
        en: { 'HEATING.ROOM_LIVING_ROOM': 'Living Room' },
        de: { 'HEATING.ROOM_LIVING_ROOM': 'Wohnzimmer' },
        sr: { 'HEATING.ROOM_LIVING_ROOM': 'Дневни Боравак' },
      };
      mockLanguageService.translate.mockImplementation(
        (key: string) => translations[mockLanguageService.currentLang()]?.[key] ?? key,
      );

      mockLanguageService.currentLang.set('en');
      mockLanguageService.translationVersion.update((v) => v + 1);
      expect(component['localizedRoomOptions']()[0]).toEqual({
        id: 'HEATING.ROOM_LIVING_ROOM',
        label: 'Living Room',
      });

      mockLanguageService.currentLang.set('de');
      expect(component['localizedRoomOptions']()[0]).toEqual({
        id: 'HEATING.ROOM_LIVING_ROOM',
        label: 'Wohnzimmer',
      });

      mockLanguageService.currentLang.set('sr');
      expect(component['localizedRoomOptions']()[0]).toEqual({
        id: 'HEATING.ROOM_LIVING_ROOM',
        label: 'Дневни Боравак',
      });
    });

    it('should exclude room names already used by other rooms from autocomplete options', () => {
      mockLanguageService.translate.mockImplementation((key: string) => {
        if (key === 'HEATING.ROOM_LIVING_ROOM') return 'Wohnzimmer';
        if (key === 'HEATING.ROOM_KITCHEN') return 'Küche';
        return key;
      });
      mockLanguageService.translationVersion.update((v) => v + 1);

      fixture.componentRef.setInput('rooms', [
        { id: 'room_1', name: 'Wohnzimmer' },
        { id: 'room_2', name: 'Küche' },
      ]);
      component['onModalShow']();

      const states = component['roomStates']();
      const room1Labels = states[0].roomOptions.map((o) => o.label);
      const room2Labels = states[1].roomOptions.map((o) => o.label);

      expect(room1Labels).toContain('Wohnzimmer');
      expect(room1Labels).not.toContain('Küche');
      expect(room2Labels).toContain('Küche');
      expect(room2Labels).not.toContain('Wohnzimmer');
    });

    it('should set name and type when selecting a suggestion and clear type on manual rename', () => {
      fixture.componentRef.setInput('rooms', [{ id: 'room_1', name: 'Custom' }]);
      component['onModalShow']();

      component['onRoomOptionSelected']('room_1', {
        id: 'HEATING.ROOM_CONSERVATORY',
        label: 'Wintergarten',
      });

      expect(component['editingRooms']()[0]).toEqual({
        id: 'room_1',
        name: 'Wintergarten',
        type: 'HEATING.ROOM_CONSERVATORY',
      });
      expect(component['hasChanges']()).toBe(true);

      component['updateRoomName']('room_1', 'My Custom Room');
      expect(component['editingRooms']()[0]).toEqual({
        id: 'room_1',
        name: 'My Custom Room',
      });
    });

    it('should track open dropdown room ID and clear it when the room is removed', () => {
      fixture.componentRef.setInput('rooms', [{ id: 'room_1', name: 'Living Room' }]);
      component['onModalShow']();

      component['openRoomDropdown']('room_1');
      expect(component['openDropdownRoomId']()).toBe('room_1');

      component['closeRoomDropdown']('room_1');
      expect(component['openDropdownRoomId']()).toBeNull();

      component['openRoomDropdown']('room_1');
      expect(component['openDropdownRoomId']()).toBe('room_1');

      component['removeRoom']('room_1');
      expect(component['openDropdownRoomId']()).toBeNull();
    });
  });
});
