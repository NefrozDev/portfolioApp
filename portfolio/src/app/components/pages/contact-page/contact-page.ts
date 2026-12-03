import { Component, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';

import { ContactSubmission } from '@common/models/contact.model';
import { ContactApi } from '../../../services/api/contact-api';
import {
  SYNAPSE_PRIVACY_URL,
  SynapseAccountService
} from '../../../services/synapse-account';
import { ContactLinks } from '../../shared/contact-links/contact-links';

@Component({
  selector: 'app-contact-page',
  standalone: true,
  imports: [ReactiveFormsModule, TranslatePipe, ContactLinks],
  templateUrl: './contact-page.html',
  styleUrls: ['./contact-page.scss']
})
export class ContactPage {
  readonly isSubmitting = signal<boolean>(false);
  readonly submitSuccessMessage = signal<string | null>(null);
  readonly submitErrorMessage = signal<string | null>(null);
  readonly privacyUrl = SYNAPSE_PRIVACY_URL;

  readonly contactForm;

  constructor(
    private readonly formBuilder: FormBuilder,
    private readonly contactApi: ContactApi,
    private readonly synapseAccount: SynapseAccountService
  ) {
    const sender = this.signedInSender();
    this.contactForm = this.formBuilder.group({
      name: [sender.name, [Validators.required, Validators.maxLength(100)]],
      email: [sender.email, [Validators.email]],
      phone: [''],
      message: ['', [Validators.required, Validators.maxLength(2000)]],
      website: ['']
    });

    this.contactForm.valueChanges.subscribe(() => {
      this.submitSuccessMessage.set(null);
      this.submitErrorMessage.set(null);
    });
  }

  /** The signed-in person's name and e-mail address, still editable. */
  private signedInSender(): { name: string; email: string } {
    const user = this.synapseAccount.user();
    return {
      name: (user?.name ?? '').slice(0, 100),
      email: user?.email ?? ''
    };
  }

  /** The translation key of the field's error once it has been touched, or null. */
  nameError(): string | null {
    return this.errorKey('name', ['required', 'maxlength']);
  }

  emailError(): string | null {
    return this.errorKey('email', ['email']);
  }

  messageError(): string | null {
    return this.errorKey('message', ['required', 'maxlength']);
  }

  private errorKey(field: 'name' | 'email' | 'message', errors: string[]): string | null {
    const control = this.contactForm.get(field);
    if (!control?.touched) {
      return null;
    }
    const error = errors.find((name) => control.hasError(name));
    if (!error) {
      return null;
    }
    return `contact.form.${field}.${error === 'email' ? 'invalid' : error}`;
  }

  get nameControl() {
    return this.contactForm.get('name');
  }

  get emailControl() {
    return this.contactForm.get('email');
  }

  get messageControl() {
    return this.contactForm.get('message');
  }

  onSubmit(): void {
    if (this.contactForm.invalid) {
      console.warn(
        'ContactPage: attempted to submit an invalid form.'
      );
      console.warn('ContactPage: form errors.', {
        name: this.nameControl?.errors,
        email: this.emailControl?.errors,
        message: this.messageControl?.errors
      });
      this.contactForm.markAllAsTouched();
      return;
    }

    try {
      this.isSubmitting.set(true);
      this.submitSuccessMessage.set(null);
      this.submitErrorMessage.set(null);

      const formValue = this.contactForm.getRawValue();
      const payload: ContactSubmission = {
        name: formValue.name ?? '',
        ...(formValue.email ? { email: formValue.email } : {}),
        ...(formValue.phone ? { phone: formValue.phone } : {}),
        message: formValue.message ?? '',
        ...(formValue.website ? { website: formValue.website } : {})
      };

      this.contactApi.sendMessage(payload).subscribe({
        next: () => {
          this.contactForm.reset({
            ...this.signedInSender(),
            phone: '',
            message: '',
            website: ''
          });
          this.submitSuccessMessage.set('contact.feedback.success');
          this.isSubmitting.set(false);
        },
        error: (error: unknown) => {
          console.error(
            'ContactPage: error while submitting the contact form.',
            error
          );
          this.submitErrorMessage.set('contact.feedback.submitError');
          this.isSubmitting.set(false);
        }
      });
    } catch (error) {
      console.error(
        'ContactPage: error while preparing the contact message.',
        error
      );
      this.submitErrorMessage.set('contact.feedback.prepareError');
      this.isSubmitting.set(false);
    }
  }
}
