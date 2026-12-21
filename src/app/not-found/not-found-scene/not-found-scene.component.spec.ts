import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundSceneComponent } from './not-found-scene.component';

describe('NotFoundSceneComponent', () => {
  let fixture: ComponentFixture<NotFoundSceneComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotFoundSceneComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(NotFoundSceneComponent);
    fixture.detectChanges();
  });

  it('should render the basement water meter station in a house shell with 404 readout by default', () => {
    const svg = fixture.nativeElement.querySelector('svg.iso-home-svg');
    expect(svg).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iso-dwelling--house')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iso-station--water')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iso-404-digit')?.textContent?.trim()).toBe('404');
  });

  it('should switch across house, apartment, and villa habitats with distinct architectural elements', () => {
    expect(fixture.nativeElement.querySelector('.iso-yard-top')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iso-gable-wall')).toBeTruthy();

    fixture.componentRef.setInput('homeType', 'apartment');
    fixture.componentRef.setInput('activeStation', 'heating');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.iso-dwelling--apartment')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.iso-apt-window').length).toBeGreaterThan(8);
    expect(fixture.nativeElement.querySelector('.iso-station--heating')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iso-404-digit')?.textContent?.trim()).toBe('404');

    fixture.componentRef.setInput('homeType', 'villa');
    fixture.componentRef.setInput('activeStation', 'electricity');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.iso-dwelling--villa')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iso-pool-water')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.iso-solar-panel.solar-active')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('.iso-station--electricity')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.iso-mcb--tripped')).toBeTruthy();
  });
});
