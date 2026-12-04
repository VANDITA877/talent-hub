// Limits failed logins, so nobody can try thousands of passwords against an account.
//
// Kept in memory: simple and enough for one server instance. With several instances each would
// count separately, and a restart resets the counts; then move this to Postgres or Redis.

interface Window {
  count: number;
  resetAt: number;
}

export class FailureLimiter {
  private windows = new Map<string, Window>();

  constructor(
    private maxFailures: number,
    private windowMs: number,
  ) {}

  // Seconds until this key may try again, or 0 if it is not blocked.
  retryAfter(key: string, now = Date.now()): number {
    const w = this.windows.get(key);
    if (!w || w.resetAt <= now) return 0;
    return w.count >= this.maxFailures ? Math.ceil((w.resetAt - now) / 1000) : 0;
  }

  recordFailure(key: string, now = Date.now()) {
    const w = this.windows.get(key);
    if (!w || w.resetAt <= now) this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
    else w.count++;
    this.prune(now);
  }

  reset(key: string) {
    this.windows.delete(key);
  }

  // Forget finished windows, so memory cannot grow without limit.
  private prune(now: number) {
    if (this.windows.size < 10_000) return;
    for (const [key, w] of this.windows) if (w.resetAt <= now) this.windows.delete(key);
  }
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Per email + IP: stops guessing one account. Keyed with the IP so an attacker cannot lock a
// real user out of their own account from somewhere else.
export const accountLimiter = new FailureLimiter(10, FIFTEEN_MINUTES);
// Per IP: stops one machine trying many different accounts. Configurable because a test
// environment sends every request from one IP and would otherwise lock itself out.
export const ipLimiter = new FailureLimiter(Number(process.env.LOGIN_MAX_FAILURES_PER_IP ?? 100), FIFTEEN_MINUTES);
