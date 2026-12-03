import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';

import { AppLanguage } from '@common/enums/app-language.enum';
import { APP_TRANSLATIONS } from '@common/i18n';
import { ContactApi } from '../../../services/api/contact-api';
import { SynapseAccountService } from '../../../services/synapse-account';
import { provideTestI18n } from '../../../testing/provide-test-i18n';
import { ContactPage } from './contact-page';

describe('ContactPage', () => {
  let component: ContactPage;
  let fixture: ComponentFixture<ContactPage>;
  let contactApi: jasmine.SpyObj<ContactApi>;

  beforeEach(async () => {
    contactApi = jasmine.createSpyObj<ContactApi>('ContactApi', ['sendMessage']);
    contactApi.sendMessage.and.returnValue(of({ message: 'Message sent.' }));

    await TestBed.configureTestingModule({
      imports: [ContactPage],
      providers: [
        ...provideTestI18n(),
        {
          provide: ContactApi,
          useValue: contactApi
        }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ContactPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should highlight the submit button after both contact links', () => {
    const submitButton = fixture.nativeElement.querySelector(
      '.contact-page__submit'
    ) as HTMLButtonElement;
    const styles = getComputedStyle(submitButton);

    expect(styles.animationName).toContain(
      'contact-page-submit-intro-glow'
    );
    expect(styles.animationDelay).toBe('2.05s');
    expect(styles.animationIterationCount).toBe('1');
  });

  it('should render contact links above and outside the form card', () => {
    const host = fixture.nativeElement as HTMLElement;
    const container = host.querySelector('.contact-page__container');
    const links = host.querySelector('app-contact-links');
    const card = host.querySelector('.contact-page__card');

    expect(container).toBeTruthy();
    expect(links).toBeTruthy();
    expect(card).toBeTruthy();
    expect(card?.contains(links)).toBeFalse();

    const children = Array.from(container?.children ?? []);
    expect(children.indexOf(links as Element)).toBeLessThan(
      children.indexOf(card as Element)
    );
  });

  it('should use the dedicated translated submit label', () => {
    const host = fixture.nativeElement as HTMLElement;
    const submitButton = host.querySelector(
      '.contact-page__submit'
    ) as HTMLButtonElement | null;

    expect(host.querySelector('.contact-page__subtitle-highlight')).toBeNull();
    expect(submitButton?.textContent?.trim()).toBe('Send');
  });

  describe('privacy notice', () => {
    const notice = () =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
        '.contact-page__privacy'
      );
    const privacyLink = () =>
      notice()?.querySelector<HTMLAnchorElement>('a.contact-page__privacy-link');
    /** The notice as it is shown, without the screen-reader hint. */
    const visibleText = () => {
      const copy = notice()?.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('.sr-only').forEach((hint) => hint.remove());
      return copy.textContent;
    };

    it('should sit right under the submit button, inside the form', () => {
      const submitButton = fixture.nativeElement.querySelector(
        '.contact-page__submit'
      ) as HTMLButtonElement;

      expect(submitButton.nextElementSibling).toBe(notice());
      expect(notice()?.closest('form')).toBeTruthy();
    });

    it('should link the privacy part of the shared Synapse terms in a new tab', () => {
      const link = privacyLink();

      expect(link?.getAttribute('href')).toBe(
        'http://localhost:4300/terms#privacy'
      );
      expect(link?.getAttribute('target')).toBe('_blank');
      expect(link?.getAttribute('rel')).toBe('noopener');
    });

    it('should read as one sentence and announce the new tab', () => {
      expect(visibleText()).toBe(
        'Your message is processed as described in the privacy policy.'
      );
      expect(privacyLink()?.textContent).toBe(
        'privacy policy (opens in a new tab)'
      );
    });

    it("should keep each language's own spacing around the link", () => {
      const translateService = TestBed.inject(TranslateService);

      for (const language of Object.values(AppLanguage)) {
        translateService.use(language).subscribe();
        fixture.detectChanges();

        const privacy = APP_TRANSLATIONS[language].contact.form.privacy;
        expect(visibleText())
          .withContext(language)
          .toBe(`${privacy.before}${privacy.link}${privacy.after}`);
        expect(privacyLink()?.textContent)
          .withContext(language)
          .toBe(
            `${privacy.link} ${APP_TRANSLATIONS[language].app.opensInNewTab}`
          );
      }
      // German puts the verb after the link, Italian elides into it.
      translateService.use(AppLanguage.DE).subscribe();
      fixture.detectChanges();
      expect(visibleText()).toBe(
        'Ihre Nachricht wird gemäß der Datenschutzerklärung verarbeitet.'
      );
      translateService.use(AppLanguage.IT).subscribe();
      fixture.detectChanges();
      expect(visibleText()).toBe(
        "Il tuo messaggio viene trattato come descritto nell'informativa sulla privacy."
      );
    });

    it('should not send anything by itself', () => {
      privacyLink()?.addEventListener('click', (event) => event.preventDefault());
      privacyLink()?.click();

      expect(contactApi.sendMessage).not.toHaveBeenCalled();
    });
  });

  it('should require only the name and message fields, with errors linked to them (WCAG 3.3.1)', () => {
    spyOn(console, 'warn');

    component.onSubmit();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const field = (id: string) => host.querySelector<HTMLElement>(`#${id}`) as HTMLElement;

    for (const [id, message] of [
      ['contact-name', 'Name is required.'],
      ['contact-message', 'Message is required.']
    ]) {
      expect(field(id).getAttribute('aria-invalid')).withContext(id).toBe('true');
      expect(field(id).getAttribute('aria-describedby')).withContext(id).toBe(`${id}-error`);
      expect(field(id).classList.contains('contact-page__field--invalid')).toBeTrue();
      expect(field(`${id}-error`).textContent?.trim()).toBe(message);
    }
    for (const id of ['contact-email', 'contact-phone']) {
      expect(field(id).hasAttribute('aria-invalid')).withContext(id).toBeFalse();
      expect(field(id).hasAttribute('aria-describedby')).withContext(id).toBeFalse();
    }
    expect(host.querySelector('#contact-email-error')).toBeNull();
    expect(contactApi.sendMessage).not.toHaveBeenCalled();
  });

  it('should mark the required fields for assistive technology and in their labels', () => {
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('#contact-name')?.getAttribute('aria-required')).toBe('true');
    expect(host.querySelector('#contact-message')?.getAttribute('aria-required')).toBe('true');
    expect(host.querySelector('#contact-email')?.hasAttribute('aria-required')).toBeFalse();
    expect(host.querySelector('#contact-phone')?.hasAttribute('aria-required')).toBeFalse();
  });

  it('should say when a field is too long, and stop saying it once fixed', () => {
    component.nameControl?.setValue('A'.repeat(101));
    component.nameControl?.markAsTouched();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('#contact-name-error')?.textContent?.trim()).toBe(
      'Name cannot exceed 100 characters.'
    );

    component.nameControl?.setValue('Ada');
    fixture.detectChanges();

    expect(host.querySelector('#contact-name-error')).toBeNull();
    expect(host.querySelector('#contact-name')?.hasAttribute('aria-invalid')).toBeFalse();
  });

  it('should translate the labels and errors when the selected language changes', () => {
    const translateService = TestBed.inject(TranslateService);

    translateService.use(AppLanguage.FR).subscribe();
    component.nameControl?.markAsTouched();
    component.messageControl?.markAsTouched();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const labels = Array.from(host.querySelectorAll('.contact-page__label')).map((label) =>
      label.textContent?.replace(/\s+/g, ' ').trim()
    );

    expect(labels).toEqual([
      'Nom (obligatoire)',
      'E-mail',
      'Téléphone',
      'Message (obligatoire)'
    ]);
    expect(host.querySelector('#contact-name-error')?.textContent?.trim()).toBe(
      'Le nom est requis.'
    );
    expect(host.querySelector('#contact-message-error')?.textContent?.trim()).toBe(
      'Le message est requis.'
    );
    expect(
      host.querySelector<HTMLButtonElement>('.contact-page__submit')?.textContent?.trim()
    ).toBe('Envoyer');
  });

  it('should place the optional phone field to the right of email', () => {
    const host = fixture.nativeElement as HTMLElement;
    const fields = Array.from(
      host.querySelectorAll<HTMLInputElement>('.contact-page__contact-row input')
    );

    expect(fields.map((field) => field.getAttribute('formControlName'))).toEqual([
      'email',
      'phone'
    ]);
  });

  it('should left-align the form field text', () => {
    const host = fixture.nativeElement as HTMLElement;
    const fields = host.querySelectorAll<HTMLElement>(
      '.contact-page__input, .contact-page__textarea'
    );

    expect(fields.length).toBe(4);
    fields.forEach((field) => {
      expect(getComputedStyle(field).textAlign).toBe('left');
    });
  });

  it('should give every form field an associated label', () => {
    const host = fixture.nativeElement as HTMLElement;
    const fields = Array.from(
      host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        '.contact-page__form input, .contact-page__form textarea'
      )
    );

    expect(fields.length).toBe(5);
    fields.forEach((field) => {
      expect(field.labels?.length).withContext(field.id).toBe(1);
    });
    expect(
      fields
        .slice(0, 4)
        .map((field) => field.labels?.[0].textContent?.replace(/\s+/g, ' ').trim())
    ).toEqual(['Name (required)', 'Email', 'Phone', 'Message (required)']);
  });

  it('should show the labels instead of placeholders, so they stay while typing (WCAG 3.3.2)', () => {
    const host = fixture.nativeElement as HTMLElement;

    host.querySelectorAll<HTMLElement>('.contact-page__label').forEach((label) => {
      expect(label.classList.contains('sr-only')).toBeFalse();
      expect(label.getBoundingClientRect().height).toBeGreaterThan(0);
    });
    host
      .querySelectorAll<HTMLInputElement>('.contact-page__input, .contact-page__textarea')
      .forEach((field) => expect(field.placeholder).toBe(''));
  });

  it('should let browsers fill in the name, e-mail address and phone (WCAG 1.3.5)', () => {
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('#contact-name')?.getAttribute('autocomplete')).toBe('name');
    expect(host.querySelector('#contact-email')?.getAttribute('autocomplete')).toBe('email');
    expect(host.querySelector('#contact-phone')?.getAttribute('autocomplete')).toBe('tel');
  });

  it('should show invalid email feedback under the email field, linked to it', () => {
    component.emailControl?.setValue('not-an-email');
    component.emailControl?.markAsTouched();
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const emailInput = host.querySelector<HTMLInputElement>('#contact-email');

    expect(emailInput?.classList.contains('contact-page__field--invalid')).toBeTrue();
    expect(emailInput?.getAttribute('aria-invalid')).toBe('true');
    expect(emailInput?.getAttribute('aria-describedby')).toBe('contact-email-error');
    expect(host.querySelector('#contact-email-error')?.textContent?.trim()).toBe(
      'Email address is invalid.'
    );
  });

  it('should submit optional contact details and reset the form on success', () => {
    component.contactForm.setValue({
      name: ' Steven ',
      email: 'steven@example.com',
      phone: '+32 123',
      message: 'Hello',
      website: ''
    });

    component.onSubmit();

    expect(contactApi.sendMessage).toHaveBeenCalledOnceWith({
      name: ' Steven ',
      email: 'steven@example.com',
      phone: '+32 123',
      message: 'Hello'
    });
    expect(component.submitSuccessMessage()).toBe('contact.feedback.success');
    expect(component.submitErrorMessage()).toBeNull();
    expect(component.isSubmitting()).toBeFalse();
    expect(component.contactForm.getRawValue()).toEqual({
      name: '',
      email: '',
      phone: '',
      message: '',
      website: ''
    });
  });

  describe('signed in with the Synapse account', () => {
    let account: SynapseAccountService;

    function signIn(user: { name?: string; email?: string }): ContactPage {
      account.user.set({ username: 'ada', expiresAt: Date.now() + 3_600_000, ...user });
      const signedInFixture = TestBed.createComponent(ContactPage);
      signedInFixture.detectChanges();
      fixture = signedInFixture;
      return signedInFixture.componentInstance;
    }

    beforeEach(() => {
      account = TestBed.inject(SynapseAccountService);
    });

    afterEach(() => {
      account.user.set(null);
    });

    it('should fill in the name and e-mail address and leave the rest empty', () => {
      const page = signIn({ name: 'Ada Lovelace', email: 'ada@example.com' });

      expect(page.contactForm.getRawValue()).toEqual({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '',
        message: '',
        website: ''
      });
      const nameInput = fixture.nativeElement.querySelector('#contact-name') as HTMLInputElement;
      const emailInput = fixture.nativeElement.querySelector('#contact-email') as HTMLInputElement;
      expect(nameInput.value).toBe('Ada Lovelace');
      expect(emailInput.value).toBe('ada@example.com');
      expect(contactApi.sendMessage).not.toHaveBeenCalled();
    });

    it('should let the person change the prefilled details before sending', () => {
      const page = signIn({ name: 'Ada Lovelace', email: 'ada@example.com' });
      page.contactForm.patchValue({ email: 'other@example.com', message: 'Hello' });

      page.onSubmit();

      expect(contactApi.sendMessage).toHaveBeenCalledOnceWith({
        name: 'Ada Lovelace',
        email: 'other@example.com',
        message: 'Hello'
      });
    });

    it('should fill them in again after a message is sent', () => {
      const page = signIn({ name: 'Ada Lovelace', email: 'ada@example.com' });
      page.contactForm.patchValue({ phone: '+32 123', message: 'Hello' });

      page.onSubmit();

      expect(page.submitSuccessMessage()).toBe('contact.feedback.success');
      expect(page.contactForm.getRawValue()).toEqual({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        phone: '',
        message: '',
        website: ''
      });
    });

    it('should leave a field empty when the account does not provide it', () => {
      const page = signIn({ email: 'ada@example.com' });

      expect(page.nameControl?.value).toBe('');
      expect(page.emailControl?.value).toBe('ada@example.com');
      expect(page.nameControl?.touched).toBeFalse();
    });

    it('should cut a name longer than the form accepts', () => {
      const page = signIn({ name: 'A'.repeat(150) });

      expect(page.nameControl?.value).toBe('A'.repeat(100));
      expect(page.nameControl?.valid).toBeTrue();
    });
  });

  it('should omit empty optional contact details from the payload', () => {
    component.contactForm.setValue({
      name: 'Steven',
      email: '',
      phone: '',
      message: 'Hello',
      website: ''
    });

    component.onSubmit();

    expect(contactApi.sendMessage).toHaveBeenCalledOnceWith({
      name: 'Steven',
      message: 'Hello'
    });
  });

  it('should send the spam trap value so the API can drop bot submissions', () => {
    component.contactForm.setValue({
      name: 'Bot',
      email: '',
      phone: '',
      message: 'Buy now.',
      website: 'https://spam.example'
    });

    component.onSubmit();

    expect(contactApi.sendMessage).toHaveBeenCalledOnceWith({
      name: 'Bot',
      message: 'Buy now.',
      website: 'https://spam.example'
    });
  });

  it('should hide the spam trap from people and assistive technology', () => {
    const trap = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '.contact-page__trap'
    );
    const trapInput = trap?.querySelector<HTMLInputElement>('input');

    expect(trap?.getAttribute('aria-hidden')).toBe('true');
    expect(trapInput?.tabIndex).toBe(-1);
    expect(trap?.getBoundingClientRect().right).toBeLessThan(0);
  });

  it('should expose a localized error when submission fails', () => {
    spyOn(console, 'error');
    contactApi.sendMessage.and.returnValue(
      throwError(() => new Error('Network unavailable'))
    );
    component.contactForm.patchValue({ name: 'Steven', message: 'Hello' });

    component.onSubmit();

    expect(component.submitErrorMessage()).toBe('contact.feedback.submitError');
    expect(component.submitSuccessMessage()).toBeNull();
    expect(component.isSubmitting()).toBeFalse();
  });

  describe('announcing the result (WCAG 4.1.3)', () => {
    const region = (role: 'status' | 'alert'): HTMLElement =>
      fixture.nativeElement.querySelector(`.contact-page__result[role="${role}"]`) as HTMLElement;

    it('should keep both live regions in the page before anything is sent', () => {
      expect(region('status')).not.toBeNull();
      expect(region('alert')).not.toBeNull();
      expect(region('status').textContent?.trim()).toBe('');
      expect(region('alert').textContent?.trim()).toBe('');
    });

    it('should put the success message in the status region', () => {
      component.contactForm.patchValue({ name: 'Steven', message: 'Hello' });

      component.onSubmit();
      fixture.detectChanges();

      expect(region('status').textContent?.trim()).toBe('Your message has been sent.');
      expect(region('alert').textContent?.trim()).toBe('');
    });

    it('should put a sending error in the alert region', () => {
      spyOn(console, 'error');
      contactApi.sendMessage.and.returnValue(throwError(() => new Error('Network unavailable')));
      component.contactForm.patchValue({ name: 'Steven', message: 'Hello' });

      component.onSubmit();
      fixture.detectChanges();

      expect(region('alert').textContent?.trim()).toBe(
        'An error occurred while sending the message.'
      );
      expect(region('status').textContent?.trim()).toBe('');
    });

    it('should add no gap to the form while the regions are empty', () => {
      expect(getComputedStyle(region('status')).position).toBe('absolute');
      expect(getComputedStyle(region('alert')).position).toBe('absolute');
    });
  });

  it('should recover when preparing the request throws synchronously', () => {
    spyOn(console, 'error');
    contactApi.sendMessage.and.throwError('Unexpected client error');
    component.contactForm.patchValue({ name: 'Steven', message: 'Hello' });

    component.onSubmit();

    expect(component.submitErrorMessage()).toBe('contact.feedback.prepareError');
    expect(component.isSubmitting()).toBeFalse();
  });

  it('should clear submission feedback when the form changes', () => {
    component.submitSuccessMessage.set('contact.feedback.success');
    component.submitErrorMessage.set('contact.feedback.submitError');

    component.nameControl?.setValue('Updated');

    expect(component.submitSuccessMessage()).toBeNull();
    expect(component.submitErrorMessage()).toBeNull();
  });
});
