/**
 * Test environment. These values are fixtures for the test run only: the session secret
 * below seals cookies inside the test process and is used nowhere else.
 */
process.env.APP_ORIGIN = 'http://pos.test';
process.env.SESSION_SECRET = 'test-only-session-secret-used-by-vitest-0123456789';
process.env.DATABASE_PATH = 'unused-tests-open-their-own-temporary-file.db';
process.env.TRUSTED_PROXY_HOPS = '1';
process.env.RESET_SCHEDULE_ENABLED = 'false';
process.env.LOG_LEVEL = 'silent';
