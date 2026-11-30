/**
 * Brute-force protection for the PIN: per-IP lockout plus a global brake against guessing
 * from many addresses. In memory: a restart clears it, which is acceptable for one household.
 */
export const LIMITS = {
	perIp: { failures: 5, windowMs: 15 * 60_000, lockMs: 15 * 60_000 },
	global: { failures: 30, windowMs: 60 * 60_000, lockMs: 60 * 60_000 }
};

interface Bucket {
	failures: number[];
	lockedUntil: number;
}

export class PinLimiter {
	#ips = new Map<string, Bucket>();
	#global: Bucket = { failures: [], lockedUntil: 0 };

	constructor(private limits = LIMITS) {}

	/** ms until this IP may try again; 0 when allowed. */
	retryAfter(ip: string, now = Date.now()): number {
		const ipLock = this.#ips.get(ip)?.lockedUntil ?? 0;
		return Math.max(0, ipLock - now, this.#global.lockedUntil - now);
	}

	fail(ip: string, now = Date.now()): void {
		const bucket = this.#ips.get(ip) ?? { failures: [], lockedUntil: 0 };
		this.#ips.set(ip, bucket);
		record(bucket, now, this.limits.perIp);
		record(this.#global, now, this.limits.global);
		this.#prune(now);
	}

	succeed(ip: string): void {
		this.#ips.delete(ip);
	}

	#prune(now: number) {
		if (this.#ips.size < 1000) return;
		for (const [ip, b] of this.#ips) {
			if (b.lockedUntil < now && b.failures.every((t) => t < now - this.limits.perIp.windowMs)) {
				this.#ips.delete(ip);
			}
		}
	}
}

function record(
	bucket: Bucket,
	now: number,
	limit: { failures: number; windowMs: number; lockMs: number }
) {
	bucket.failures = bucket.failures.filter((t) => t > now - limit.windowMs);
	bucket.failures.push(now);
	if (bucket.failures.length >= limit.failures) {
		bucket.lockedUntil = now + limit.lockMs;
		bucket.failures = [];
	}
}

export const pinLimiter = new PinLimiter();
