// Dev-only: several full bot hunts, with a log of every lift ride and climb.
//   const {runs} = await import('/tools/runs.js'); await runs(hunt, [['seed1', false], ['seed2', 'E']])
import {runBot} from './bot.js';
export async function runs(game, list) {
	const out = [];
	const skip = setInterval(() => { if (game.state === 'lift') game.skip?.(); }, 100);
	for (const [seed, stairs] of list) {
		game.leave();
		game.seed = seed;
		game.begin();
		const log = await runBot(game, {stairs, maxSeconds: 420});
		out.push([seed, stairs ? `stairs ${stairs}` : 'lifts', ...log, `orders ${game.orders} beans ${game.beansBurst} rooms ${game.roomsSeen}`]);
	}
	clearInterval(skip);
	return out;
}
