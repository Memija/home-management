import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { BrandIconComponent, type BrandIconName } from './brand-icon.component';

describe('BrandIconComponent', () => {
  let fixture: ComponentFixture<BrandIconComponent>;

  const allIcons: readonly BrandIconName[] = [
    'mark',
    'home',
    'water',
    'heating',
    'electricity',
    'settings',
    'contact',
    'local',
    'forecast',
    'unified',
    'privacy',
    'family',
    'analytics',
    'benchmarks',
    'cloud',
    'export',
    'meter',
    'entry',
    'insights',
    'warning',
    'spring',
    'summer',
    'autumn',
    'winter',
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandIconComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(BrandIconComponent);
  });

  it.each(allIcons)('should render valid inline SVG paths for %s icon', (iconName) => {
    fixture.componentRef.setInput('name', iconName);
    fixture.componentRef.setInput('size', 24);
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('svg.brand-svg') as SVGSVGElement;
    expect(svg).toBeTruthy();
    expect(svg.getAttribute('width')).toBe('24');
    expect(svg.getAttribute('height')).toBe('24');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.children.length).toBeGreaterThan(0);
  });

  it('should expose role="img" and aria-label when ariaLabel is provided', () => {
    fixture.componentRef.setInput('name', 'mark');
    fixture.componentRef.setInput('ariaLabel', 'Home Management mark');
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('svg.brand-svg') as SVGSVGElement;
    expect(svg.getAttribute('aria-hidden')).toBeNull();
    expect(svg.getAttribute('aria-label')).toBe('Home Management mark');
    expect(svg.getAttribute('role')).toBe('img');
  });
});
