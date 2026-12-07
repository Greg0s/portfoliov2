/**
 * Writes the CVs' document properties when the site builds (SEO pass of 6 December 2026). The CVs are designed in
 * Figma, whose PDF export leaves the title empty and the language as English: a search engine then shows the file's
 * first words, or its name, as the result's title. Each CV in `dist/cv/` gets its title, author, subject and
 * language here, whatever export it comes from; the pages themselves are left as they are.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { PDFDocument } from 'pdf-lib';
import { config } from '../config';
import { locales, type Locale } from '../i18n/routes';
import { t } from '../i18n/translate';

/** What a CV's properties say, in its language. */
function cvProperties(locale: Locale): { title: string; author: string; subject: string; language: string } {
  const job = t(locale)('opening.job');
  return {
    title: `${config.name} · CV · ${job}`,
    author: config.name,
    subject: `${locale === 'fr' ? 'CV de' : 'CV of'} ${config.name}, ${job}`,
    language: locale === 'fr' ? 'fr-FR' : 'en',
  };
}

/** Sets the properties of one PDF, given its bytes; the pages and their content are copied as they are. */
export async function withProperties(bytes: Uint8Array, locale: Locale): Promise<Uint8Array> {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const { title, author, subject, language } = cvProperties(locale);
  document.setTitle(title, { showInWindowTitleBar: true });
  document.setAuthor(author);
  document.setSubject(subject);
  document.setLanguage(language);
  return document.save({ useObjectStreams: true, updateFieldAppearances: false });
}

export default function pdfMetadata(): AstroIntegration {
  return {
    name: 'pdf-metadata',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        for (const locale of locales) {
          const path = join(root, config.cv[locale].replace(/^\//, ''));
          writeFileSync(path, await withProperties(readFileSync(path), locale));
        }
        logger.info(`${String(locales.length)} CV(s) given their title and language.`);
      },
    },
  };
}
