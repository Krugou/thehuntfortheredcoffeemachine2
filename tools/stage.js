// Dev-only: jump to a floor and freeze a good view for screenshots.
//   const {stage} = await import('/tools/stage.js'); await stage(hunt, 'c3', 1)
const wait = ms => new Promise(r => setTimeout(r, ms));
export function step(game, seconds) { for (let i = 0; i < seconds * 60; i++) if (game.state === 'play') game.update(1 / 60); }
export async function stage(game, seed, index, kind = 'machine') {
	game.input.lock = () => {};
	game.pause = () => {};
	game.leave();
	game.seed = seed;
	game.begin();
	if (index) await game.goTo(index);
	while (game.state !== 'play') await wait(50);
	if (!game.boss) {
		const target = kind === 'machine' ? game.machine : game.actors.find(a => a.eyes);
		target.wait = 99;
		const {nav} = game.world;
		const f = nav.field(target.pos.x, target.pos.z);
		for (let i = 0; i < 200; i++) {
			const c = nav.random(Math.random, f, 3.5, 7);
			game.player.pos.set(c.x, 0, c.z);
			game.player.yaw = Math.atan2(c.x - target.pos.x, c.z - target.pos.z);
			game.player.pitch = -0.1;
			game.player.syncRig();
			if (game.world.canSee(game.player.eye, target.pos.clone().setY(0.9))) break;
		}
	}
	step(game, 0.4);
	game.bannerTime = 0;
	step(game, 0.05);
	return game.mutator;
}
