import * as Sentry from '@sentry/node';

export interface SentryInitOptions {
  dsn: string;
  environment: string;
  tracesSampleRate: number;
  release?: string;
}

let initialized = false;

/**
 * Sentry-ni Nest bootstrap-dan oldin (main.ts da) ishga tushiramiz, shunda
 * @sentry/node global handlerlari to'g'ri ulanadi.
 */
export function initSentry(opts: SentryInitOptions): void {
  if (initialized) return;
  if (!opts.dsn) return;

  Sentry.init({
    dsn: opts.dsn,
    environment: opts.environment,
    tracesSampleRate: opts.tracesSampleRate,
    release: opts.release,
  });

  initialized = true;
}

export function isSentryEnabled(): boolean {
  return initialized;
}

export { Sentry };
