// Dev-only playtest bot. In the dev server's console:
//   const {runBot} = await import('/tools/bot.js'); await runBot(hunt)
// It uses the same movement, aim and fire code as a player, but steps time faster than real life.
const wait = ms => new Promise(r => setTimeout(r, ms));

export async function runBot(game, {until = 'end', maxSeconds = 1500, stairs = false /* 'D' or 'E' */, lift = null /* 0 to 3 */, recipes = true} = {}) {
	const log = [];
	const p = game.player;
	game.input.lock = () => {};
	game.pause = () => {};
	let level = -1;
	let stuck = 0;
	const old = {x: 0, z: 0};
	for (let i = 0; i < maxSeconds * 60; i++) {
		if (game.state === until) break;
		if (game.state !== 'play' || game.asleep) { await wait(100); continue; } // a nap ends in real time
		if (level !== game.levelIndex) {
			level = game.levelIndex;
			log.push(`${game.time.toFixed(1)}s start ${level} ${game.mutator} caffeine ${p.caffeine | 0} naps ${game.naps}`);
			if (until === level) break;
		}
		if (i % 400 === 0) await wait(0);
		p.move.x = 0;
		p.firing = false;
		const face = (x, z, y = null) => {
			p.yaw = Math.atan2(p.pos.x - x, p.pos.z - z);
			p.pitch = y === null ? 0 : Math.atan2(y - p.eye.y, Math.hypot(x - p.pos.x, z - p.pos.z));
		};
		const way = game.interlude;
		if (way) {
			const s = way.s === undefined ? null : way.world.at(way.s + 1.2);
			if (s) {
				face(s.x, s.z);
				p.move.y = 1;
				const bean = game.actors.filter(a => !a.dead && a.s > way.s && a.pos.distanceTo(p.pos) < 7).toSorted((a, b) => a.s - b.s)[0];
				if (bean && game.world.canSee(p.eye, bean.pos)) { face(bean.pos.x, bean.pos.z, bean.pos.y); p.firing = true; }
			} else if (way.phase === 'open') { const o = way.lift.origin; const aside = Math.abs(p.pos.z - o.z) > 0.2 && way.lift.depth(p.pos.x) > 0; face(aside ? p.pos.x : o.x - 5 * way.lift.side, o.z); p.move.y = 1; }
			if (way.phase === 'swap' || way.phase === 'move' || way.phase === 'leave') await wait(way.phase === 'move' && i % 30 ? 0 : 5);
		} else if (game.boss) {
			const cup = game.items.toSorted((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
			const wave = game.boss.waves.some(w => { const d = Math.hypot(p.pos.x, p.pos.z) - w.r; return d > 0 && d < 2.6; });
			if (wave || game.boss.beams.length) p.jump(game);
			if (p.caffeine < 70 && cup) { face(cup.pos.x, cup.pos.z); p.move.y = 1; } else {
				face(0, 0, 8.6);
				p.move.y = Math.hypot(p.pos.x, p.pos.z) > 16 ? 0.4 : -0.4;
				p.move.x = 0.8;
				p.firing = true;
			}
		} else {
			const nav = game.world.nav;
			if (lift !== null && game.cleared && game.liftGoal !== lift) game.guideTo(lift);
			const foe = game.actors.filter(a => a !== game.machine && a.state !== 'sit' && a.pos.distanceTo(p.pos) < 5 && a.rig === undefined && game.world.canSee(p.eye, a.pos.clone().setY(0.6)))[0];
			const m = game.machine;
			const eye = m.pos.clone().setY(0.9);
			if (foe) { face(foe.pos.x, foe.pos.z, 0.5); p.firing = true; p.move.y = -0.5; }
			else if (!m.dead && m.pos.distanceTo(p.pos) < 11 && game.world.canSee(p.eye, eye)) {
				const lead = m.pos.distanceTo(p.pos) / 36;
				const v = m.state === 'run' ? 4.6 * lead : 0;
				face(m.pos.x + Math.sin(m.yaw) * v, m.pos.z + Math.cos(m.yaw) * v, 0.9);
				p.firing = true;
				p.move.y = m.pos.distanceTo(p.pos) > 5 ? 1 : 0;
			} else {
				const cup = p.caffeine < 45 && game.items.filter(a => a.kind === 'cup').toSorted((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0];
				const card = recipes && game.offer?.cards.toSorted((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z))[0];
				const field = card ? nav.field(card.x, card.z) : cup ? nav.field(cup.pos.x, cup.pos.z) : m.dead ? game.liftField : m.field;
				const w = nav.next(field, p.pos.x, p.pos.z);
				if (card) { const q = Math.hypot(card.x - p.pos.x, card.z - p.pos.z) < 1 ? card : w ?? card; face(q.x, q.z); }
				else if (m.dead && stairs) { const well = game.world.stairs.find(s => s.id === stairs) ?? game.world.stairs[0]; const q = nav.next(nav.field(well.x, well.z), p.pos.x, p.pos.z) ?? well; face(q.x, q.z); }
				else {
					const cab = game.world.cabs[game.liftGoal ?? 1];
					const door = cab.origin;
					const front = door.x - 0.9 * cab.side;
					const near = m.dead && Math.abs(p.pos.z - door.z) < 0.35 && cab.depth(p.pos.x) > -1.6;
					if (near) face(door.x + 1.4 * cab.side, door.z);
					else if (m.dead && Math.hypot(front - p.pos.x, door.z - p.pos.z) < 1.6) face(front, door.z);
					else if (w) face(w.x, w.z);
				}
				p.move.y = 1;
			}
			if (i % 90 === 0) {
				if (Math.hypot(old.x - p.pos.x, old.z - p.pos.z) < 0.3 && !p.firing) { stuck++; p.jump(game); }
				old.x = p.pos.x;
				old.z = p.pos.z;
			}
		}
		game.update(1 / 60);
	}
	log.push(`${game.time.toFixed(1)}s state ${game.state} naps ${game.naps} stuck ${stuck} chairs ${game.chairs} boss ${game.boss?.hp} acc ${game.landed}/${game.fired}`);
	return log;
}
