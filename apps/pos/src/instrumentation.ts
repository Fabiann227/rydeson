/**
 * Runs once when the server starts, before it accepts requests: open the database,
 * migrate, create the demo accounts, load the seed, start the hourly reset timer.
 * It is not invoked by `next build`.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { boot } = await import('@/features/demo/boot');
    await boot();
  }
}
