// Dev-only: freezes the game and puts the camera in a room, for screenshots.
//   const L = await import('/tools/look.js'); await L.floor(hunt, 0); L.room(hunt, 'E204')
const wait = ms => new Promise(r => setTimeout(r, ms));
let tick = null;
export function step(game, seconds) { for (let i = 0; i < seconds * 60; i++) tick(1 / 60); }
export async function floor(game, index) {
	if (!tick) { tick = game.update.bind(game); game.update = () => {}; game.pause = () => {}; game.input.lock = () => {}; game.begin(); }
	const before = game.world;
	game.goTo(index);
	await wait(100);
	while (game.state !== 'play' || game.levelIndex !== index || (before && game.world === before)) { game.skip?.(); await wait(50); }
	step(game, 0.3);
	game.safe = 999;
}
export function room(game, no) {
	const r = game.world.rooms.find(o => o.no === no);
	const c = r.cells.filter(p => game.world.nav.isOpen(p.x, p.z)).toSorted((a, b) => Math.hypot(b.x - r.mid.x, b.z - r.mid.z) - Math.hypot(a.x - r.mid.x, a.z - r.mid.z))[0];
	game.player.teleport(game.player.pos.clone().set(c.x, 0, c.z), Math.atan2(c.x - r.mid.x, c.z - r.mid.z));
	game.player.pitch = -0.1;
	step(game, 0.05);
	game.bannerTime = 0;
	game.hush();
	step(game, 0.02);
	return `${r.no} ${r.name}`;
}
