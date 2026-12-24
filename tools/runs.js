// Dev-only: several full bot hunts, with a log of every lift ride and climb.
//   const {runs} = await import('/tools/runs.js'); await runs(hunt, [['seed1', false], ['seed2', 'E']])
import {runBot} from './bot.js';
export async function runs(game, list) {
	const out = [];
	const skip = setInterval(() => { if (game.state === 'lift') game.skip?.(); }, 100);
	for (const [seed, way] of list) {
		game.leave();
		game.seed = seed;
		game.begin();
		const lift = typeof way === 'number' ? way : null;
		const stairs = lift === null && way;
		const log = await runBot(game, {stairs, lift, maxSeconds: 420});
		out.push([seed, stairs ? `stairs ${stairs}` : `lift ${lift ?? 'nearest'}`, ...log, `recipes ${[...game.recipes]} printers ${game.printers} medals ${game.medals} orders ${game.orders} beans ${game.beansBurst} rooms ${game.roomsSeen}`]);
	}
	clearInterval(skip);
	return out;
}
