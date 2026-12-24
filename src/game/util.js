import * as THREE from 'three';

export const COLORS = {ink: 0x1b0f0a, cream: 0xf6e7cf, red: 0xd3201f, crema: 0xc98a45, coffee: 0x3a1c0c, mint: 0x8fd3bd};
/** In December the machine dresses for the office party, and it snows on the roof. Never changes the layout. */
export const FESTIVE = new Date().getMonth() === 11;
export const clamp = THREE.MathUtils.clamp;
export const lerp = THREE.MathUtils.lerp;
export const damp = THREE.MathUtils.damp;
export const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Small seeded PRNG (mulberry32), so a shared seed gives everybody the same hunt. */
export function makeRng(seed) {
	let a = 2166136261;
	for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
	const next = () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	next.pick = list => list[Math.floor(next() * list.length)];
	next.shuffle = list => {
		const l = [...list];
		for (let i = l.length - 1; i > 0; i--) {
			const j = Math.floor(next() * (i + 1));
			[l[i], l[j]] = [l[j], l[i]];
		}
		return l;
	};
	return next;
}

export function todaySeed() {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatTime(s) {
	return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
}

export const storage = {
	get(key, fallback) {
		try { return JSON.parse(localStorage.getItem(`hunt2:${key}`)) ?? fallback; } catch { return fallback; }
	},
	set(key, value) {
		try { localStorage.setItem(`hunt2:${key}`, JSON.stringify(value)); } catch { /* private mode */ }
	},
};
