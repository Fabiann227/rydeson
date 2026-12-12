import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { categoryKeys, projectTypeKeys, statusKeys } from './data/catalog';

/** Text shown to visitors is always written in both site languages. */
const localized = z.object({
  id: z.string().min(1),
  en: z.string().min(1),
});

/**
 * Application catalog. One YAML file per application; the file name is the slug.
 * Field reference and rules: docs/workflows/catalog-registration.md
 */
const projects = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/projects' }),
  schema: ({ image }) =>
    z
      .object({
        name: z.string().min(1),
        category: z.enum(categoryKeys),
        projectType: z.enum(projectTypeKeys),
        status: z.enum(statusKeys),
        summary: localized,
        description: localized,
        problems: z.array(localized).min(1),
        features: z.array(localized).min(1),
        stack: z.array(z.string().min(1)).min(1),
        screenshots: z
          .array(
            z.object({
              src: image(),
              alt: localized,
              // A short name and one line of explanation. A screenshot that has both can be
              // put on show on the home page.
              label: localized.optional(),
              caption: localized.optional(),
            }),
          )
          .default([]),
        demoUrl: z.url().optional(),
        demoVerifiedOn: z.coerce.date().optional(),
        demoNotice: localized.optional(),
        repoUrl: z.url().optional(),
        featured: z.boolean().default(false),
        order: z.number().int().default(100),
        updated: z.coerce.date(),
      })
      .superRefine((entry, ctx) => {
        // A demo link is only ever published after someone opened it and checked it.
        if (entry.demoUrl && !entry.demoVerifiedOn) {
          ctx.addIssue({
            code: 'custom',
            path: ['demoVerifiedOn'],
            message: 'demoUrl requires demoVerifiedOn — the date the deployed demo was checked.',
          });
        }
        if ((entry.status === 'demo-available' || entry.status === 'live') && !entry.demoUrl) {
          ctx.addIssue({
            code: 'custom',
            path: ['demoUrl'],
            message: `status "${entry.status}" requires a verified demoUrl.`,
          });
        }
      }),
});

/** Service groups. Must stay consistent with docs/company/identity.md. */
const services = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/services' }),
  schema: z.object({
    order: z.number().int(),
    title: localized,
    summary: localized,
    problems: z.array(localized).min(1),
    offerings: z.array(z.object({ name: localized, description: localized })).min(1),
    outcomes: z.array(localized).min(1),
  }),
});

export const collections = { projects, services };
