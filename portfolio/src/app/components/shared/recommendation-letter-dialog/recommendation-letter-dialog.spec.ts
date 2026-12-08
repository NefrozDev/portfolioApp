import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Experience } from '@common/models/experience.model';
import { provideTestI18n } from '../../../testing/provide-test-i18n';
import { RecommendationLetterDialog } from './recommendation-letter-dialog';

const experience: Experience = {
  id: 'icgreen-lead-dev',
  company: 'IC Green',
  role: 'Lead Developer',
  status: 'cadre',
  period: '2025 - Present',
  technologies: [{ name: 'Angular' }],
  highlights: [],
  isExpanded: true,
  recommendationLetterUrl: '/documents/recommendations/ic-green.pdf'
};

describe('RecommendationLetterDialog', () => {
  let fixture: ComponentFixture<RecommendationLetterDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RecommendationLetterDialog],
      providers: [...provideTestI18n()]
    }).compileComponents();

    fixture = TestBed.createComponent(RecommendationLetterDialog);
    fixture.componentRef.setInput('experience', experience);
    fixture.detectChanges();
  });

  it('should render the company without loading the PDF while closed', () => {
    const host = fixture.nativeElement as HTMLElement;

    expect(host.querySelector('h2')?.textContent?.trim()).toBe('IC Green');
    expect(fixture.componentInstance.isOpen()).toBeFalse();
    expect(host.querySelector('iframe')).toBeNull();
  });

  it('should embed the configured PDF once opened', () => {
    const host = fixture.nativeElement as HTMLElement;
    spyOn(host.querySelector('dialog') as HTMLDialogElement, 'showModal');

    fixture.componentInstance.open();
    fixture.detectChanges();

    expect(host.querySelector('iframe')?.getAttribute('src')).toBe(
      experience.recommendationLetterUrl
    );
  });

  it('should remove the PDF when the dialog closes, from the button or natively', () => {
    const host = fixture.nativeElement as HTMLElement;
    const dialog = host.querySelector('dialog') as HTMLDialogElement;
    spyOn(dialog, 'showModal');
    spyOn(dialog, 'close');
    const component = fixture.componentInstance;

    component.open();
    fixture.detectChanges();
    component.close();
    fixture.detectChanges();
    expect(host.querySelector('iframe')).toBeNull();

    component.open();
    fixture.detectChanges();
    // Escape closes the native dialog without going through close().
    dialog.dispatchEvent(new Event('close'));
    fixture.detectChanges();
    expect(component.isOpen()).toBeFalse();
    expect(host.querySelector('iframe')).toBeNull();
  });

  for (const url of [
    'https://example.com/documents/recommendations/letter.pdf',
    'javascript:alert(1)',
    'data:application/pdf;base64,JVBERi0xLjQ=',
    '/documents/recommendations/../secret.pdf'
  ]) {
    it(`should not embed an untrusted letter URL: ${url}`, () => {
      fixture.componentRef.setInput('experience', {
        ...experience,
        recommendationLetterUrl: url
      });
      spyOn(fixture.nativeElement.querySelector('dialog') as HTMLDialogElement, 'showModal');
      fixture.componentInstance.open();
      fixture.detectChanges();

      expect(fixture.componentInstance.safeLetterUrl()).toBeNull();
      expect((fixture.nativeElement as HTMLElement).querySelector('iframe')).toBeNull();
    });
  }

  it('should open and close the native dialog', () => {
    const component = fixture.componentInstance;
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const showModal = spyOn(dialog, 'showModal');
    const close = spyOn(dialog, 'close');

    component.open();
    expect(component.isOpen()).toBeTrue();
    component.close();

    expect(showModal).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(component.isOpen()).toBeFalse();
  });
});
