import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { NatureTreeNoticeComponent } from './nature-tree-notice.component';
import { LanguageService } from '../../services/language.service';

describe('NatureTreeNoticeComponent', () => {
  const createFixture = async (variant: 'inline' | 'toast') => {
    await TestBed.configureTestingModule({
      imports: [NatureTreeNoticeComponent],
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

    const fixture: ComponentFixture<NatureTreeNoticeComponent> =
      TestBed.createComponent(NatureTreeNoticeComponent);
    fixture.componentRef.setInput('variant', variant);
    fixture.detectChanges();
    return fixture;
  };

  it('should render inline variant and emit action and dismiss events', async () => {
    const fixture = await createFixture('inline');
    const actionSpy = vi.fn();
    const dismissSpy = vi.fn();
    fixture.componentInstance.action.subscribe(actionSpy);
    fixture.componentInstance.dismiss.subscribe(dismissSpy);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.performance-notice')).toBeTruthy();
    expect(el.querySelector('.performance-toast')).toBeNull();

    (el.querySelector('.performance-retry-btn') as HTMLButtonElement).click();
    (el.querySelector('.performance-dismiss-btn') as HTMLButtonElement).click();

    expect(actionSpy).toHaveBeenCalledTimes(1);
    expect(dismissSpy).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('should render toast variant and emit action and dismiss events', async () => {
    const fixture = await createFixture('toast');
    const actionSpy = vi.fn();
    const dismissSpy = vi.fn();
    fixture.componentInstance.action.subscribe(actionSpy);
    fixture.componentInstance.dismiss.subscribe(dismissSpy);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.performance-toast')).toBeTruthy();
    expect(el.querySelector('.performance-notice')).toBeNull();

    (el.querySelector('.performance-toast-settings-btn') as HTMLButtonElement).click();
    (el.querySelector('.performance-toast-close-btn') as HTMLButtonElement).click();

    expect(actionSpy).toHaveBeenCalledTimes(1);
    expect(dismissSpy).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });
});
