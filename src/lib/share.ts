/**
 * The pictures and descriptions a link to the site shows when it is shared (plan step 11): Open Graph and Twitter
 * cards, and the page's JSON-LD. The share images are rendered from the built site by `scripts/render-share-images.ts`.
 */
import { config } from '../config';
import { defaultLocale, type Locale } from '../i18n/routes';

export { SHARE_DIR, SHARE_SIZE, shareImagePath } from './share-image';

/** Open Graph's locale for each language. */
export const ogLocales: Record<Locale, string> = { fr: 'fr_FR', en: 'en_US' };

/** The `@id`s the pages share, so that a search engine reads one person and one site across both languages. */
export const ids = {
  person: (root: string): string => `${root}#person`,
  website: (root: string): string => `${root}#website`,
};

/**
 * The person the site is about, as schema.org reads him, with his profiles. `root` is the site's root (the French
 * home), whatever the page's language: the person and the site keep one `@id` everywhere.
 */
export function person(root: string, jobTitle: string): Record<string, unknown> {
  return {
    '@type': 'Person',
    '@id': ids.person(root),
    name: config.name,
    jobTitle,
    url: root,
    email: `mailto:${config.email}`,
    knowsLanguage: ['fr', 'en'],
    sameAs: Object.values(config.links),
  };
}

/** The site, in both its languages, by the person it presents. */
function website(root: string): Record<string, unknown> {
  return {
    '@type': 'WebSite',
    '@id': ids.website(root),
    url: root,
    name: config.name,
    inLanguage: ['fr', 'en'],
    author: { '@id': ids.person(root) },
    publisher: { '@id': ids.person(root) },
  };
}

/** The home's JSON-LD: a profile page about the person, on the site. */
export function homeData(options: {
  root: string;
  url: string;
  locale: Locale;
  title: string;
  description: string;
  jobTitle: string;
  image: string;
}): Record<string, unknown> {
  const { root, url, locale, title, description, jobTitle, image } = options;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: locale,
        isPartOf: { '@id': ids.website(root) },
        mainEntity: { '@id': ids.person(root) },
        about: { '@id': ids.person(root) },
        primaryImageOfPage: { '@type': 'ImageObject', url: image },
      },
      { ...person(root, jobTitle), description, image },
      website(root),
    ],
  };
}

/** A case study's JSON-LD: the page, the project it presents (made by the person the site presents), its trail. */
export function caseStudyData(options: {
  root: string;
  /** The home in the page's language: the trail's first step. */
  home: string;
  homeName: string;
  url: string;
  /** The same case study in the other languages: the project's translations. */
  translations: readonly string[];
  locale: Locale;
  title: string;
  name: string;
  /** The project's summary, for the work. */
  description: string;
  /** The page's meta description, for the page; the summary when left out. */
  pageDescription?: string;
  image: string;
  year: number;
  keywords: readonly string[];
  /** The project itself, online, and its code, where they are public. */
  links: readonly string[];
  jobTitle: string;
}): Record<string, unknown> {
  const { root, home, homeName, url, translations, locale, title, name, description, image, year } = options;
  const work = `${url}#work`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: title,
        description: options.pageDescription ?? description,
        inLanguage: locale,
        isPartOf: { '@id': ids.website(root) },
        mainEntity: { '@id': work },
        breadcrumb: { '@id': `${url}#breadcrumb` },
        primaryImageOfPage: { '@type': 'ImageObject', url: image },
      },
      {
        '@type': 'CreativeWork',
        '@id': work,
        url,
        name,
        description,
        image,
        dateCreated: String(year),
        inLanguage: locale,
        keywords: options.keywords.join(', '),
        author: { '@id': ids.person(root) },
        creator: { '@id': ids.person(root) },
        ...(options.links.length > 0 && { sameAs: [...options.links] }),
        // The French text is the original, the English one its translation.
        [locale === defaultLocale ? 'workTranslation' : 'translationOfWork']: translations.map((other) => ({
          '@id': `${other}#work`,
        })),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: homeName, item: home },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
      person(root, options.jobTitle),
      website(root),
    ],
  };
}
