// Dev-only: checks that every room and stairwell can be walked to, on every floor, for several seeds.
//   const {reach} = await import('/tools/reach.js'); await reach(['a', 'b'])
import {World} from '/src/game/world.js';
import {PLANS} from '/src/game/rooms.js';
export async function reach(seeds, floors = [2, 5, 6, 7]) {
	const out = [];
	for (const id of floors) for (const [i, seed] of seeds.entries()) {
		const t = performance.now();
		const w = await new World().load(id, {seed, openSky: i % 2 === 1});
		const f = w.nav.field(w.spawn.x, w.spawn.z);
		const cut = w.nav.cells.filter(c => f[c] === 65535).length;
		const missing = PLANS[id].map(r => r[0]).filter(no => !w.rooms.some(r => r.no === no));
		const far = w.rooms.filter(r => !Number.isFinite(w.nav.distance(f, r.spot.x, r.spot.z)) || !w.nav.isOpen(r.spot.x, r.spot.z)).map(r => r.no);
		out.push({id, seed, ms: Math.round(performance.now() - t), rooms: w.rooms.length, walls: w.plan.length, open: w.nav.cells.length, cut, missing, far, stairs: w.stairs.map(s => `${s.id} ${s.x.toFixed(1)},${s.z.toFixed(1)} walk ${w.nav.distance(f, s.x, s.z)}`)});
		w.dispose();
	}
	return out;
}
