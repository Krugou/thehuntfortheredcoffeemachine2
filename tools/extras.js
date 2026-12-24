// Dev-only: checks printers, recipes, the ghost, streaks and commendations on every floor.
//   const {extras} = await import('/tools/extras.js'); await extras(hunt, 'seed')
import * as L from './look.js';
import {Chair, Printer} from '/src/game/actors.js';
import {Recorder} from '/src/game/ghost.js';
import {RECIPES} from '/src/game/text.js';
export async function extras(game, seed) {
	const out = [];
	game.leave();
	game.seed = seed;
	for (let i = 0; i < 4; i++) {
		await L.floor(game, i);
		if (!i) game.recipes = new Set();
		const {world, player: p} = game;
		const {nav} = world;
		const f = nav.field(world.spawn.x, world.spawn.z);
		const printers = game.actors.filter(a => a instanceof Printer);
		const cut = nav.cells.filter(c => f[c] === 65535).length;
		const before = nav.cells.length;
		game.safe = 0;
		// Stand in front of the first printer and wait for the paper.
		const a = printers[0];
		const at = nav.cells.map(c => nav.point(c)).find(q => { const d = Math.hypot(q.x - a.pos.x, q.z - a.pos.z); return d > 3 && d < 5 && world.canSee(a.pos.clone().setY(0.95), a.pos.clone().set(q.x, 1.6, q.z)); });
		for (const c of game.actors) if (c instanceof Chair) c.dead = true;
		p.teleport(p.pos.clone().set(at.x, 0, at.z), 0);
		const mg = p.caffeine = 100;
		L.step(game, 4);
		const lost = mg - p.caffeine;
		const time = game.time;
		for (const b of printers) b.damage(99);
		const won = time - game.time;
		game.machine.damage(999);
		const cards = game.offer.cards.map(c => `${c.id} ${Math.hypot(c.x - game.machine.pos.x, c.z - game.machine.pos.z).toFixed(1)}m${nav.isOpen(c.x, c.z) ? '' : ' BLOCKED'}`);
		const c = game.offer.cards[0];
		p.teleport(p.pos.clone().set(c.x, 0, c.z), 0);
		L.step(game, 0.1);
		out.push({floor: i, printers: printers.length, cut, reopened: nav.cells.length - before, lost: +lost.toFixed(1), streak: +won.toFixed(1), cards, taken: [...game.recipes].join(), left: game.offer.cards.length, goal: document.getElementById('goal').textContent});
	}
	return {out, unknown: [...game.recipes].filter(r => !RECIPES[r]), samples: game.recorder instanceof Recorder && game.recorder.floors.map(x => x.path.length / 4)};
}
