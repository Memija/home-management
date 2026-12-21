import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { HomeTypeSwitcherComponent } from './home-type-switcher.component';
import { LanguageService } from '../../services/language.service';

describe('HomeTypeSwitcherComponent', () => {
  let fixture: ComponentFixture<HomeTypeSwitcherComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeTypeSwitcherComponent],
      providers: [
        {
          provide: LanguageService,
          useValue: {
            currentLang: signal('en'),
            translate: (key: string) => key,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(HomeTypeSwitcherComponent);
    fixture.detectChanges();
  });

  it('should render all three home architecture options and mark active selection', () => {
    const buttons = fixture.nativeElement.querySelectorAll(
      '.home-type-btn',
    ) as NodeListOf<HTMLButtonElement>;
    expect(buttons).toHaveLength(3);
    expect(buttons[0].classList.contains('active')).toBe(true);
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');

    fixture.componentRef.setInput('activeHome', 'villa');
    fixture.detectChanges();

    expect(buttons[2].classList.contains('active')).toBe(true);
    expect(buttons[2].getAttribute('aria-pressed')).toBe('true');
  });

  it('should emit homeSelected when an option is clicked', () => {
    const emitSpy = vi.fn();
    fixture.componentInstance.homeSelected.subscribe(emitSpy);

    const buttons = fixture.nativeElement.querySelectorAll(
      '.home-type-btn',
    ) as NodeListOf<HTMLButtonElement>;
    buttons[1].click();

    expect(emitSpy).toHaveBeenCalledWith('apartment');
  });
});
