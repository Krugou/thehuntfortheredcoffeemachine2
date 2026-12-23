// Dev-only: jump straight into a lift ride or the stairwell.
//   const {ride, climb} = await import('/tools/transit.js'); await ride(hunt, 0)
const wait = ms => new Promise(r => setTimeout(r, ms));
export function step(game, seconds) { for (let i = 0; i < seconds * 60; i++) game.tick(1 / 60); }
/** Clears a floor and freezes the game, so that only step() moves time. */
export async function open(game, index, seed = 'plan1') {
	game.input.lock = () => {};
	game.pause = () => {};
	game.tick ??= game.update.bind(game);
	game.update = () => {};
	game.leave();
	game.seed = seed;
	game.begin();
	if (index) game.goTo(index);
	while (game.state !== 'play') { game.skip?.(); await wait(50); }
	step(game, 0.1);
	game.player.caffeine = 105;
	game.machine.damage(999);
	step(game, 1);
}
export async function ride(game, index) {
	await open(game, index);
	const c = game.world.cabs[1].origin;
	game.player.teleport({x: c.x + 1.1, y: 0, z: c.z}, -Math.PI / 2);
	step(game, 1);
}
export async function climb(game, index, well = 'D') {
	await open(game, index);
	const s = game.world.stairs.find(o => o.id === well);
	game.player.teleport({x: s.x, y: 0, z: s.z}, 0);
	step(game, 0.7);
	await wait(400);
}
