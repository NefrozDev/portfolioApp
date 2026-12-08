import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';

import { Experience } from '@common/models/experience.model';

// Only same-origin letters may be embedded, since the iframe bypasses
// Angular's resource URL sanitization.
const recommendationLetterPattern = /^\/documents\/recommendations\/[\w-]+\.pdf$/;

@Component({
  selector: 'app-recommendation-letter-dialog',
  imports: [TranslatePipe],
  templateUrl: './recommendation-letter-dialog.html',
  styleUrl: './recommendation-letter-dialog.scss'
})
export class RecommendationLetterDialog {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly dialog =
    viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly experience = input.required<Experience>();
  // The letter is only fetched once the dialog opens, so visiting the page
  // does not download the PDF.
  readonly isOpen = signal(false);
  readonly safeLetterUrl = computed(() => {
    const url = this.experience().recommendationLetterUrl;

    if (!url || !recommendationLetterPattern.test(url)) {
      return null;
    }

    // Safe: the URL is restricted to same-origin PDFs above.
    return this.sanitizer.bypassSecurityTrustResourceUrl(url); // NOSONAR
  });

  open(): void {
    this.isOpen.set(true);
    this.dialog().nativeElement.showModal();
  }

  close(): void {
    this.dialog().nativeElement.close();
    this.isOpen.set(false);
  }

  /** The dialog also closes natively, with the Escape key. */
  onClosed(): void {
    this.isOpen.set(false);
  }

  closeFromBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }
}
