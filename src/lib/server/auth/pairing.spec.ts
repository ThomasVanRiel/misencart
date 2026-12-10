import { describe, expect, it } from 'vitest';
import {
	cleanDeviceName,
	CODE_LENGTH,
	formatCode,
	normalizeCode,
	PAIR_TTL_MS,
	PairingStore
} from './pairing';

const result = { token: 'mc_1_secret', member: 'Lies', family: 'Peeters' };

function store() {
	let now = 1_000_000;
	const s = new PairingStore(() => now);
	return { s, advance: (ms: number) => (now += ms) };
}

describe('watch pairing', () => {
	it('hands the token to the watch once, after a member typed the code', () => {
		const { s } = store();
		const started = s.start('Pixel Watch 3')!;
		expect(started.userCode).toMatch(new RegExp(`^[B-Z2-9]{${CODE_LENGTH}}$`));
		expect(started.userCode).not.toMatch(/[AEIOU01]/);
		expect(started.deviceCode.length).toBeGreaterThanOrEqual(43);
		expect(s.poll(started.deviceCode)).toEqual({ status: 'pending' });

		const typed = formatCode(started.userCode).toLowerCase();
		const found = s.find(` ${typed} `);
		expect(found).toEqual({ userCode: started.userCode, deviceName: 'Pixel Watch 3' });
		expect(s.approve(found!.userCode, result)).toBe(true);
		// a code works once
		expect(s.find(started.userCode)).toBeNull();
		expect(s.approve(started.userCode, result)).toBe(false);

		expect(s.poll(started.deviceCode)).toEqual({ status: 'approved', ...result });
		expect(s.poll(started.deviceCode)).toEqual({ status: 'expired' });
		expect(s.size).toBe(0);
	});

	it('expires codes nobody typed', () => {
		const { s, advance } = store();
		const started = s.start(null)!;
		advance(PAIR_TTL_MS);
		expect(s.find(started.userCode)).toBeNull();
		expect(s.approve(started.userCode, result)).toBe(false);
		expect(s.poll(started.deviceCode)).toEqual({ status: 'expired' });
	});

	it('knows neither unknown codes nor unknown device secrets', () => {
		const { s } = store();
		s.start(null);
		expect(s.find('BCDF-GHJK')).toBeNull();
		expect(s.poll('not-a-device-code')).toEqual({ status: 'expired' });
	});

	it('forgets expired pairings when new ones start', () => {
		const { s, advance } = store();
		s.start(null);
		s.start(null);
		advance(PAIR_TTL_MS + 1);
		s.start(null);
		expect(s.size).toBe(1);
	});

	it('cleans codes and device names', () => {
		expect(normalizeCode('k7p4-qx2m')).toBe('K7P4QX2M');
		expect(formatCode('K7P4QX2M')).toBe('K7P4-QX2M');
		expect(cleanDeviceName('  Galaxy\u0000Watch\n7  ')).toBe('Galaxy Watch 7');
		expect(cleanDeviceName('x'.repeat(100))).toHaveLength(40);
		expect(cleanDeviceName('   ')).toBeNull();
		expect(cleanDeviceName(42)).toBeNull();
	});
});
