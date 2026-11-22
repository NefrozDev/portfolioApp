import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';

import { AppLanguage } from '@common/enums/app-language.enum';
import { APP_TRANSLATIONS } from '@common/i18n';
import { provideTestI18n } from '../../../testing/provide-test-i18n';
import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  let fixture: ComponentFixture<SiteFooter>;
  let host: HTMLElement;

  const termsLink = () =>
    host.querySelector<HTMLAnchorElement>('footer a.site-footer__link');
  /** The link's text as it is shown, without the screen-reader hint. */
  const visibleText = (element: Element) => {
    const copy = element.cloneNode(true) as Element;
    copy.querySelectorAll('.sr-only').forEach((hint) => hint.remove());
    return copy.textContent?.replace(/\s+/g, ' ').trim();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SiteFooter],
      providers: [...provideTestI18n()]
    }).compileComponents();

    fixture = TestBed.createComponent(SiteFooter);
    host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  it('should be the page footer, holding a single link', () => {
    const footer = host.querySelector('footer');

    expect(footer).toBeTruthy();
    expect(footer?.querySelectorAll('a').length).toBe(1);
  });

  it('should link the shared terms of use, next to the identity service', () => {
    expect(termsLink()?.getAttribute('href')).toBe('http://localhost:4300/terms');
  });

  it('should open the terms in a new tab without giving them this window', () => {
    const link = termsLink();

    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener');
  });

  it('should tell screen readers about the new tab and hide the icon from them', () => {
    const link = termsLink();

    expect(visibleText(link as Element)).toBe('Terms of use and privacy policy');
    expect(link?.querySelector('.sr-only')?.textContent?.trim()).toBe(
      '(opens in a new tab)'
    );
    expect(link?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Terms of use and privacy policy (opens in a new tab)'
    );
    expect(link?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('should name the link in every language of the site', () => {
    const translateService = TestBed.inject(TranslateService);

    for (const language of Object.values(AppLanguage)) {
      translateService.use(language).subscribe();
      fixture.detectChanges();

      const translations = APP_TRANSLATIONS[language].app;
      expect(visibleText(termsLink() as Element))
        .withContext(language)
        .toBe(translations.footer.terms);
      expect(termsLink()?.querySelector('.sr-only')?.textContent?.trim())
        .withContext(language)
        .toBe(translations.opensInNewTab);
    }
  });

  it('should keep the link at least 24px high (WCAG 2.5.8)', () => {
    expect(termsLink()?.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
  });
});
