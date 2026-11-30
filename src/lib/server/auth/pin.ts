import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/** scrypt cost parameters (N = 2^15 ≈ 32 MB, ~50–100 ms per check). */
const PARAMS = { N: 2 ** 15, r: 8, p: 1 };
const KEY_LENGTH = 32;

/** Several families share the server and the login page, so codes are a bit longer than a PIN. */
export const MIN_PIN_LENGTH = 8;
export const MAX_PIN_LENGTH = 64;

function derive(pin: string, salt: Buffer, params: ScryptOptions): Promise<Buffer> {
	return new Promise((resolve, reject) =>
		scrypt(
			pin.normalize('NFKC'),
			salt,
			KEY_LENGTH,
			{ ...params, maxmem: 128 * 1024 * 1024 },
			(err, key) => (err ? reject(err) : resolve(key))
		)
	);
}

/** "scrypt$N$r$p$salt$hash" (base64url), self-describing so parameters can change later. */
export async function hashPin(pin: string): Promise<string> {
	const salt = randomBytes(16);
	const key = await derive(pin, salt, PARAMS);
	return [
		'scrypt',
		PARAMS.N,
		PARAMS.r,
		PARAMS.p,
		salt.toString('base64url'),
		key.toString('base64url')
	].join('$');
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
	const [scheme, n, r, p, salt, hash] = stored.split('$');
	if (scheme !== 'scrypt' || !salt || !hash) return false;
	const expected = Buffer.from(hash, 'base64url');
	const key = await derive(pin, Buffer.from(salt, 'base64url'), {
		N: Number(n),
		r: Number(r),
		p: Number(p)
	});
	return key.length === expected.length && timingSafeEqual(key, expected);
}

export function validatePin(pin: string): 'too_short' | 'too_long' | null {
	if (pin.length < MIN_PIN_LENGTH) return 'too_short';
	if (pin.length > MAX_PIN_LENGTH) return 'too_long';
	return null;
}
