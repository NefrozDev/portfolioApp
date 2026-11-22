import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppStateService } from '../../services/app-state';
import { provideTestI18n } from '../../testing/provide-test-i18n';
import { AppComponent } from './app';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), ...provideTestI18n()]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the app shell', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-site-header')).toBeTruthy();
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
    expect(compiled.querySelector('app-mobile-bottom-nav')).toBeTruthy();
  });

  it('should end the page with the footer, before the fixed mobile navigation', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const children = Array.from((fixture.nativeElement as HTMLElement).children);
    const viewport = children.findIndex((child) =>
      child.classList.contains('app__viewport')
    );
    const footer = children.findIndex(
      (child) => child.tagName === 'APP-SITE-FOOTER'
    );
    const mobileNav = children.findIndex(
      (child) => child.tagName === 'APP-MOBILE-BOTTOM-NAV'
    );

    expect(viewport).toBeGreaterThanOrEqual(0);
    expect(footer).toBe(viewport + 1);
    expect(mobileNav).toBe(footer + 1);
  });

  describe('with a given page state', () => {
    const siteHeaderVisible = signal(true);
    const arrivedFromHome = signal(false);

    beforeEach(() => {
      siteHeaderVisible.set(true);
      arrivedFromHome.set(false);
      TestBed.overrideProvider(AppStateService, {
        useValue: { siteHeaderVisible, arrivedFromHome }
      });
    });

    it('should leave the footer out where the site header is hidden', () => {
      siteHeaderVisible.set(false);
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;

      expect(compiled.querySelector('app-site-footer')).toBeNull();
      expect(compiled.querySelector('app-mobile-bottom-nav')).toBeNull();
      expect(
        compiled.querySelector('app-site-header')?.classList
      ).toContain('app__site-header--hidden');
    });

    it('should fade the footer in with the navigation after the home page', () => {
      arrivedFromHome.set(true);
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;

      expect(
        compiled.querySelector('app-site-footer')?.classList
      ).toContain('app__navigation--arriving');
      expect(
        compiled.querySelector('app-mobile-bottom-nav')?.classList
      ).toContain('app__navigation--arriving');
    });

    it('should not fade the footer in on a direct visit', () => {
      const fixture = TestBed.createComponent(AppComponent);
      fixture.detectChanges();

      expect(
        (fixture.nativeElement as HTMLElement).querySelector('app-site-footer')
          ?.classList
      ).not.toContain('app__navigation--arriving');
    });
  });
});
