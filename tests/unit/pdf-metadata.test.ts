import { readFileSync } from 'node:fs';
import { PDFDocument, PDFName } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { config } from '../../src/config';
import { locales } from '../../src/i18n/routes';
import { withProperties } from '../../src/integrations/pdf-metadata';

describe('CV properties', () => {
  for (const locale of locales) {
    it(`give the ${locale} CV its title and language, and keep its pages and links`, async () => {
      const original = readFileSync(`public${config.cv[locale]}`);
      const before = await PDFDocument.load(original, { updateMetadata: false });
      const after = await PDFDocument.load(await withProperties(original, locale), { updateMetadata: false });
      expect(after.getTitle()).toBe(
        `Grégoire Tinnes · CV · ${locale === 'fr' ? 'Développeur créatif' : 'Creative Developer'}`,
      );
      expect(after.getAuthor()).toBe('Grégoire Tinnes');
      expect(after.catalog.get(PDFName.of('Lang'))?.toString()).toBe(locale === 'fr' ? '(fr-FR)' : '(en)');
      expect(after.getPageCount()).toBe(before.getPageCount());
      const links = (document: PDFDocument): number =>
        document.getPages().reduce((count, page) => count + (page.node.Annots()?.size() ?? 0), 0);
      expect(links(after)).toBe(links(before));
    });
  }
});
