import assert from 'node:assert/strict';
import test from 'node:test';

import { AppLanguage } from '../../Common/enums/app-language.enum';
import { APP_TRANSLATIONS } from '../../Common/i18n';

// Names and technical terms that read the same in every language.
const SAME_EVERYWHERE = new Set([
  'Steven',
  'De Moor',
  'Steven De Moor',
  'Portfolio',
  'CV',
  'Logo',
  'LinkedIn',
  'SEO',
  'CI/CD',
  'UI / UX',
  'DevOps / Cloud',
  'Frontend',
  'Backend',
  'Fullstack',
  '.'
]);

// Words spelled like the English ones that are also correct in that language.
const SAME_IN_LANGUAGE: Record<Exclude<AppLanguage, AppLanguage.EN>, ReadonlySet<string>> = {
  [AppLanguage.FR]: new Set([
    'Contact',
    'Curriculum Vitae',
    'Technologies',
    'Tags',
    'Mobile',
    'Documentation',
    'Performance',
    'Design',
    'Architecture',
    'Freelance',
    'Message'
  ]),
  [AppLanguage.NL]: new Set(['Home', 'Contact', 'Curriculum Vitae', 'Tags:', 'Tags', 'AI / Data', 'Freelance']),
  [AppLanguage.DE]: new Set(['Tags:', 'Tags', 'Design', 'Name']),
  [AppLanguage.ES]: new Set(['Freelance']),
  [AppLanguage.IT]: new Set(['Home', 'Curriculum Vitae', 'Mobile', 'Design', 'Responsive', 'Freelance'])
};

// Proper names (project titles, companies) and month abbreviations shared with English.
const NAME_FIELDS = /^data\..*\.(title|shortLabel|company|period)$/;

function flatten(value: unknown, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>();

  if (typeof value === 'string') {
    entries.set(prefix, value);
    return entries;
  }

  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      for (const entry of flatten(child, prefix ? `${prefix}.${key}` : key)) {
        entries.set(...entry);
      }
    }
  }

  return entries;
}

const english = flatten(APP_TRANSLATIONS[AppLanguage.EN]);
const otherLanguages = Object.keys(SAME_IN_LANGUAGE) as Array<keyof typeof SAME_IN_LANGUAGE>;

for (const language of otherLanguages) {
  const translated = flatten(APP_TRANSLATIONS[language]);

  test(`every English text has a ${language} translation`, () => {
    const missing = [...english.keys()].filter((key) => !translated.has(key));

    assert.deepEqual(missing, []);
  });

  // A text left identical to English is most often one nobody translated (WCAG 3.1.2).
  test(`no ${language} text is left in English`, () => {
    const allowed = SAME_IN_LANGUAGE[language];
    const untranslated = [...translated]
      .filter(([key, text]) => text === english.get(key))
      .filter(([key, text]) => !SAME_EVERYWHERE.has(text) && !allowed.has(text) && !NAME_FIELDS.test(key))
      .map(([key, text]) => `${key}: ${text}`);

    assert.deepEqual(untranslated, []);
  });
}
