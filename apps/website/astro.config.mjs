// @ts-check
import { defineConfig, envField } from 'astro/config';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';

// Pages are prerendered to static HTML. Only /api/inquiry runs on the server,
// which is why an adapter is configured. See docs/architecture/adr/0002.
export default defineConfig({
  // Canonical origin. Override at build time for a preview host: SITE_URL=https://… npm run build
  site: process.env.SITE_URL ?? 'https://rydeson.tech',
  trailingSlash: 'always',
  output: 'static',
  adapter: node({ mode: 'standalone' }),

  i18n: {
    locales: ['en', 'id'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },

  env: {
    schema: {
      // Inquiry delivery — configure one. See apps/website/.env.example.
      INQUIRY_WEBHOOK_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      INQUIRY_TO_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      INQUIRY_FROM_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },

  vite: {
    plugins: [tailwindcss()],
  },
});
