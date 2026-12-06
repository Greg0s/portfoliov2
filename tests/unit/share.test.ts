import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { locales } from '../../src/i18n/routes';
import { caseStudyData, homeData, SHARE_SIZE, shareImagePath } from '../../src/lib/share';
import { sitemapLinks } from '../../src/lib/sitemap';

const slugs = readdirSync(resolve('src/content/projects'));

describe('share images', () => {
  it('exist for the home and every case study, in each language, at 1200 × 630', async () => {
    for (const locale of locales) {
      for (const page of ['home', ...slugs]) {
        const file = resolve('public', shareImagePath(locale, page).replace(/^\//, ''));
        expect(existsSync(file), file).toBe(true);
        const { width, height } = await sharp(file).metadata();
        expect({ width, height }).toEqual(SHARE_SIZE);
      }
    }
  });
});

describe('structured data', () => {
  const nodes = (data: Record<string, unknown>): Record<string, unknown>[] =>
    data['@graph'] as Record<string, unknown>[];
  const ofType = (data: Record<string, unknown>, type: string): Record<string, unknown> | undefined =>
    nodes(data).find((node) => node['@type'] === type);

  it('describes the home as a profile page about the person, on the site', () => {
    const data = homeData({
      root: 'https://example.com/',
      url: 'https://example.com/en/',
      locale: 'en',
      title: 'Grégoire Tinnes · Creative Developer',
      description: 'Description',
      jobTitle: 'Creative Developer',
      image: 'https://example.com/images/share/en/home.jpg',
    });
    expect(nodes(data).map((node) => node['@type'])).toEqual(['ProfilePage', 'Person', 'WebSite']);
    expect(ofType(data, 'ProfilePage')).toMatchObject({
      url: 'https://example.com/en/',
      mainEntity: { '@id': 'https://example.com/#person' },
    });
    // One person for both languages: the English home names the same `@id` as the French one.
    expect(ofType(data, 'Person')).toMatchObject({
      '@id': 'https://example.com/#person',
      name: 'Grégoire Tinnes',
      jobTitle: 'Creative Developer',
    });
    expect((ofType(data, 'Person')?.sameAs as string[]).length).toBeGreaterThan(0);
  });

  it('credits a case study to the same person, with its trail and its translation', () => {
    const data = caseStudyData({
      root: 'https://example.com/',
      home: 'https://example.com/en/',
      homeName: 'Grégoire Tinnes',
      url: 'https://example.com/en/projects/lyrix/',
      translations: ['https://example.com/projets/lyrix/'],
      locale: 'en',
      title: 'Lyrix · Multiplayer game · Grégoire Tinnes',
      name: 'Lyrix',
      description: 'Description',
      image: 'https://example.com/images/share/en/lyrix.jpg',
      year: 2026,
      keywords: ['React', 'TypeScript'],
      links: ['https://lyrix.example.com/'],
      jobTitle: 'Creative Developer',
    });
    expect(ofType(data, 'CreativeWork')).toMatchObject({
      dateCreated: '2026',
      keywords: 'React, TypeScript',
      author: { '@id': 'https://example.com/#person' },
      sameAs: ['https://lyrix.example.com/'],
      translationOfWork: [{ '@id': 'https://example.com/projets/lyrix/#work' }],
    });
    expect(ofType(data, 'BreadcrumbList')?.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Grégoire Tinnes', item: 'https://example.com/en/' },
      { '@type': 'ListItem', position: 2, name: 'Lyrix', item: 'https://example.com/en/projects/lyrix/' },
    ]);
    expect(ofType(data, 'Person')).toHaveProperty('@id', 'https://example.com/#person');
  });

  it('gives a French case study its English translation', () => {
    const data = caseStudyData({
      root: 'https://example.com/',
      home: 'https://example.com/',
      homeName: 'Grégoire Tinnes',
      url: 'https://example.com/projets/lyrix/',
      translations: ['https://example.com/en/projects/lyrix/'],
      locale: 'fr',
      title: 'Lyrix · Multiplayer game · Grégoire Tinnes',
      name: 'Lyrix',
      description: 'Description',
      image: 'https://example.com/images/share/fr/lyrix.jpg',
      year: 2026,
      keywords: ['React'],
      links: [],
      jobTitle: 'Développeur créatif',
    });
    const work = ofType(data, 'CreativeWork');
    expect(work).toMatchObject({ workTranslation: [{ '@id': 'https://example.com/en/projects/lyrix/#work' }] });
    expect(work).not.toHaveProperty('sameAs');
  });
});

describe('sitemap alternates', () => {
  it('pair a case study with its other language, whose path differs', () => {
    expect(sitemapLinks('https://example.com/portfoliov2/projets/lyrix/', '/portfoliov2/')).toEqual([
      { lang: 'fr', url: 'https://example.com/portfoliov2/projets/lyrix/' },
      { lang: 'en', url: 'https://example.com/portfoliov2/en/projects/lyrix/' },
      { lang: 'x-default', url: 'https://example.com/portfoliov2/projets/lyrix/' },
    ]);
  });

  it('pair the homes, at the root too', () => {
    expect(sitemapLinks('https://example.com/en/', '/').map(({ url }) => url)).toEqual([
      'https://example.com/',
      'https://example.com/en/',
      'https://example.com/',
    ]);
  });

  it('leave out a page outside the routes', () => {
    expect(sitemapLinks('https://example.com/portfoliov2/about.html/', '/portfoliov2/')).toEqual([]);
  });
});
