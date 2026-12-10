/**
 * Pairing a watch (docs/WATCH.md). Like the OAuth device flow (RFC 8628), without the rest of
 * OAuth: the watch asks for a code, shows it and polls; a signed-in member types the code under
 * Instellingen → Koppelingen (or opens the link the watch sends to the phone); the watch then
 * gets an ordinary API token with scope `shop`, listed and revoked under Koppelingen.
 *
 * Pairings live in memory for a few minutes: a restart only interrupts one in progress. The
 * code is short so it can be typed; it only works for PAIR_TTL_MS and wrong codes are
 * rate-limited per IP. The watch polls with a long secret (`deviceCode`) that is never shown.
 */
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { PinLimiter } from './ratelimit';

export const PAIR_TTL_MS = 10 * 60_000;
/** Seconds the watch waits between polls. */
export const POLL_INTERVAL_S = 5;
/** No vowels (no words), no 0/O or 1/I. */
const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ23456789';
export const CODE_LENGTH = 8;
export const MAX_DEVICE_NAME = 40;
/** Pairings waiting at once, server-wide: a brake on filling memory. */
const MAX_PENDING = 500;

/** Starting a pairing needs no sign-in, so every start counts against the IP. */
export const pairStartLimiter = new PinLimiter({
	perIp: { failures: 20, windowMs: 60 * 60_000, lockMs: 60 * 60_000 },
	global: { failures: 300, windowMs: 60 * 60_000, lockMs: 30 * 60_000 }
});
/** Wrong codes typed by a member count here. */
export const pairCodeLimiter = new PinLimiter();

export interface PairingResult {
	token: string;
	/** who the watch acts as */
	member: string;
	family: string;
}

interface Pairing {
	userCode: string;
	deviceHash: string;
	deviceName: string | null;
	expiresAt: number;
	result: PairingResult | null;
}

export type PollResult =
	{ status: 'pending' } | { status: 'expired' } | ({ status: 'approved' } & PairingResult);

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** "k7p4-qx2m " → "K7P4QX2M"; only the code's own characters count. */
export function normalizeCode(input: string): string {
	return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** "K7P4QX2M" → "K7P4-QX2M", as the watch shows it. */
export function formatCode(code: string): string {
	return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** A device's own name ("Pixel Watch 3"), cleaned for use as the connection's label. */
export function cleanDeviceName(raw: unknown): string | null {
	if (typeof raw !== 'string') return null;
	const name = raw
		.replace(/[\p{C}]/gu, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, MAX_DEVICE_NAME);
	return name || null;
}

export class PairingStore {
	#byCode = new Map<string, Pairing>();
	#byDevice = new Map<string, Pairing>();

	constructor(private now: () => number = Date.now) {}

	/** A new pairing; returns the code to show and the secret to poll with. */
	start(deviceName: string | null): {
		userCode: string;
		deviceCode: string;
		expiresIn: number;
		interval: number;
	} | null {
		this.#prune();
		if (this.#byCode.size >= MAX_PENDING) return null;
		let userCode: string;
		do {
			userCode = Array.from(
				{ length: CODE_LENGTH },
				() => ALPHABET[randomInt(ALPHABET.length)]
			).join('');
		} while (this.#byCode.has(userCode));
		const deviceCode = randomBytes(32).toString('base64url');
		const pairing: Pairing = {
			userCode,
			deviceHash: sha256(deviceCode),
			deviceName,
			expiresAt: this.now() + PAIR_TTL_MS,
			result: null
		};
		this.#byCode.set(userCode, pairing);
		this.#byDevice.set(pairing.deviceHash, pairing);
		return { userCode, deviceCode, expiresIn: PAIR_TTL_MS / 1000, interval: POLL_INTERVAL_S };
	}

	/** The waiting pairing for a code a member typed, or null (unknown, expired or used). */
	find(input: string): { userCode: string; deviceName: string | null } | null {
		const pairing = this.#byCode.get(normalizeCode(input));
		if (!pairing || pairing.result || pairing.expiresAt <= this.now()) return null;
		return { userCode: pairing.userCode, deviceName: pairing.deviceName };
	}

	/** Hand the watch its token. Returns false when the pairing is gone. */
	approve(userCode: string, result: PairingResult): boolean {
		const pairing = this.#byCode.get(userCode);
		if (!pairing || pairing.result || pairing.expiresAt <= this.now()) return false;
		pairing.result = result;
		return true;
	}

	/** The watch asks whether its code was entered. The token is handed out once. */
	poll(deviceCode: string): PollResult {
		const pairing = this.#byDevice.get(sha256(deviceCode));
		if (!pairing) return { status: 'expired' };
		if (pairing.result) {
			this.#remove(pairing);
			return { status: 'approved', ...pairing.result };
		}
		if (pairing.expiresAt <= this.now()) {
			this.#remove(pairing);
			return { status: 'expired' };
		}
		return { status: 'pending' };
	}

	get size(): number {
		return this.#byCode.size;
	}

	#remove(pairing: Pairing) {
		this.#byCode.delete(pairing.userCode);
		this.#byDevice.delete(pairing.deviceHash);
	}

	/** Expired pairings go; an approved one waits for its poll until it expires too. */
	#prune() {
		const now = this.now();
		for (const p of this.#byCode.values()) if (p.expiresAt <= now) this.#remove(p);
	}
}

/** The server's pairings. */
export const pairings = new PairingStore();
