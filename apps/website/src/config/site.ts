/**
 * Site-wide facts. Company identity is owned by docs/company/identity.md — keep this in step.
 *
 * Contact channels left as `null` are not shown anywhere on the site. Fill them in only with
 * real, working details.
 */
export const site = {
  name: 'RYDESON',
  fullName: 'RYDESON Growth Agency',
  tagline: 'Building Growth, Creating Trust',
  /** Origin this build is served from; set by `site` in astro.config.mjs (SITE_URL). */
  url: import.meta.env.SITE ?? 'https://rydeson.com',
  /** The real public domain. Builds for any other host are previews and are not indexed. */
  productionHost: 'rydeson.com',

  contact: {
    /** e.g. 'hello@rydeson.com' */
    email: null as string | null,
    /** International format, digits only, e.g. '6281234567890' */
    whatsapp: null as string | null,
    /** Free text, one line */
    address: null as string | null,
  },

  social: {
    instagram: {
      handle: '@rydeson.id',
      url: 'https://www.instagram.com/rydeson.id/',
    },
  },
} as const;
