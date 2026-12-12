/**
 * The four simulated integrations plus data synchronisation (FR-63, FR-65, NFR-18).
 *
 * Each row names what the real thing would do and what this build does. There is **no
 * switch**: in a public demo no integration can be switched on, so a switch that is always
 * off would only mislead. That is the deliberate departure from FR-63's wording recorded in
 * architecture section 10.4 and in 04-ui-plan.md section 20.
 *
 * The wording lives in the message catalogue; this module holds only the list and its order.
 */
export const INTEGRATIONS = ['qris', 'whatsapp', 'instagram', 'attendancePhoto', 'sync'] as const;

export type Integration = (typeof INTEGRATIONS)[number];

/**
 * The seven fixed expense categories are **not** here: they are part of the cash rules and
 * live in `domain/cash.ts` with the enumeration the database CHECK uses (FR-48). The settings
 * page reads them from there.
 */
