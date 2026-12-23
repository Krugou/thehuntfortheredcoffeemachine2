// Dev-only: clears a floor, walks in at a stairwell, climbs with the bot, and reports where the player comes out.
//   'D' or 'E' for a stairwell, 3 for lift 4.
//   const {climbs} = await import('/tools/climbs.js'); await climbs(hunt, 'E')
import {runBot} from './bot.js';
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function climbs(game, well) {
	const out = [];
	for (let i = 0; i < 4; i++) {
		game.leave();
		game.seed = `climb${i}`;
		game.begin();
		if (i) game.goTo(i);
		while (game.state !== 'play') { game.skip?.(); await wait(50); }
		game.machine.damage(999);
		await runBot(game, {until: i + 1, ...(typeof well === 'number' ? {lift: well} : {stairs: well}), maxSeconds: 200});
		const {pos} = game.player;
		const s = typeof well === 'number' ? game.world.cabs[well] && {id: `lift ${well + 1}`, ...game.world.cabs[well].origin} : game.world.stairs?.find(o => o.id === well);
		out.push(`${i}→${game.levelIndex} state ${game.state} at ${pos.x.toFixed(1)},${pos.z.toFixed(1)}${s ? `, ${Math.hypot(s.x - pos.x, s.z - pos.z).toFixed(1)} m from ${s.id}` : ''}`);
	}
	return out;
}
