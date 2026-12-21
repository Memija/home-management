import { ComponentFixture, TestBed, DeferBlockState } from '@angular/core/testing';
import { AppLayoutComponent } from './app-layout.component';
import { ThemeService } from '../services/theme.service';
import { SeasonService } from '../services/season.service';
import { Component, signal, WritableSignal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { HeaderComponent } from '../shared/header/header.component';
import { FooterComponent } from '../shared/footer/footer.component';
import { MenuBarComponent } from '../shared/menu-bar/menu-bar.component';
import { NatureTreeComponent } from '../shared/nature-tree/nature-tree.component';

@Component({
  selector: 'app-header',
  standalone: true,
  template: '<div class="mock-header"></div>',
})
class MockHeaderComponent {}

@Component({
  selector: 'app-footer',
  standalone: true,
  template: '<div class="mock-footer"></div>',
})
class MockFooterComponent {}

@Component({
  selector: 'app-menu-bar',
  standalone: true,
  template: '<div class="mock-menu-bar"></div>',
})
class MockMenuBarComponent {}

@Component({
  selector: 'app-nature-tree',
  standalone: true,
  template: '<div class="mock-nature-tree"></div>',
})
class MockNatureTreeComponent {}

@Component({
  selector: 'app-router-outlet, router-outlet',
  standalone: true,
  template: '<div class="mock-router-outlet"></div>',
})
class MockRouterOutletComponent {}

describe('AppLayoutComponent', () => {
  let component: AppLayoutComponent;
  let fixture: ComponentFixture<AppLayoutComponent>;
  let mockThemeService: unknown;
  let natureTreeVisibleSignal: WritableSignal<boolean>;

  beforeEach(async () => {
    TestBed.resetTestingModule();

    mockThemeService = {};
    natureTreeVisibleSignal = signal(false);

    await TestBed.configureTestingModule({
      imports: [AppLayoutComponent],
      providers: [
        { provide: ThemeService, useValue: mockThemeService },
        {
          provide: SeasonService,
          useValue: {
            isNatureTreeVisible: natureTreeVisibleSignal,
          },
        },
      ],
    })
      .overrideComponent(AppLayoutComponent, {
        remove: {
          imports: [
            RouterOutlet,
            HeaderComponent,
            FooterComponent,
            MenuBarComponent,
            NatureTreeComponent,
          ],
        },
        add: {
          imports: [
            MockRouterOutletComponent,
            MockHeaderComponent,
            MockFooterComponent,
            MockMenuBarComponent,
            MockNatureTreeComponent,
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(AppLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize ThemeService on component creation', () => {
    const injectedService = TestBed.inject(ThemeService);
    expect(injectedService).toBe(mockThemeService);
  });

  it('should render core static components and omit nature tree by default', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.mock-header')).toBeTruthy();
    expect(compiled.querySelector('.mock-menu-bar')).toBeTruthy();
    expect(compiled.querySelector('.mock-router-outlet')).toBeTruthy();
    expect(compiled.querySelector('.mock-nature-tree')).toBeNull();
  });

  it('should render deferred footer component when block resolves', async () => {
    const deferBlocks = await fixture.getDeferBlocks();

    expect(deferBlocks).toHaveLength(1);

    await deferBlocks[0].render(DeferBlockState.Complete);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.mock-footer')).toBeTruthy();
  });

  it('should render deferred nature tree when opted-in via SeasonService', async () => {
    natureTreeVisibleSignal.set(true);
    fixture.detectChanges();

    const deferBlocks = await fixture.getDeferBlocks();
    expect(deferBlocks).toHaveLength(2);

    await deferBlocks[0].render(DeferBlockState.Complete);
    await deferBlocks[1].render(DeferBlockState.Complete);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.mock-nature-tree')).toBeTruthy();
    expect(compiled.querySelector('.mock-footer')).toBeTruthy();
  });
});
