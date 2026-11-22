import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { SYNAPSE_TERMS_URL } from '../../../services/synapse-account';

/** The site footer, with the terms shared by every Synapse Engineering app. */
@Component({
  selector: 'app-site-footer',
  imports: [TranslatePipe],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SiteFooter {
  protected readonly termsUrl = SYNAPSE_TERMS_URL;
}
