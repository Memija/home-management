import { Pipe, PipeTransform } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { CommunityCtaComponent } from './community-cta.component';

@Pipe({
  name: 'translate',
  standalone: true,
})
class MockTranslatePipe implements PipeTransform {
  transform(value: string): string {
    return value;
  }
}

describe('CommunityCtaComponent', () => {
  let component: CommunityCtaComponent;
  let fixture: ComponentFixture<CommunityCtaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommunityCtaComponent],
    })
      .overrideComponent(CommunityCtaComponent, {
        remove: { imports: [TranslatePipe] },
        add: { imports: [MockTranslatePipe] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(CommunityCtaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render the heading, description, and GitHub contribute link', () => {
    const cta = fixture.nativeElement.querySelector('section.community-cta') as HTMLElement;
    expect(cta).toBeTruthy();
    expect(cta.querySelector('h2')?.textContent?.trim()).toBe('RELEASE_PLAN.CTA_TITLE');
    expect(cta.querySelector('p')?.textContent?.trim()).toBe('RELEASE_PLAN.CTA_TEXT');

    const contributeLink = cta.querySelector('a.cta-btn--secondary') as HTMLAnchorElement;
    expect(contributeLink?.href).toBe(component.githubUrl);
    expect(contributeLink?.getAttribute('rel')).toContain('noopener');
  });

  it('should open and close the support modal when the primary button is clicked', () => {
    expect(component.showSupportModal()).toBe(false);

    const supportBtn = fixture.nativeElement.querySelector(
      'button.cta-btn--primary',
    ) as HTMLButtonElement;
    supportBtn.click();
    fixture.detectChanges();

    expect(component.showSupportModal()).toBe(true);

    component.closeSupportModal();
    expect(component.showSupportModal()).toBe(false);
  });
});
