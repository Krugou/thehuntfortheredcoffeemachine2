// Dev-only: fills the phone HUD with its longest texts and lists everything that covers something else.
//   const {overlap} = await import('/tools/overlap.js'); overlap(hunt)   // while a floor is on screen
import {BLENDS, CASE, CLUES, MUTATORS, RECIPES, ROOMS, TAUNTS} from '/src/game/text.js';
import {PLANS} from '/src/game/rooms.js';
const $ = id => document.getElementById(id);
const longest = list => list.reduce((a, b) => (b.length > a.length ? b : a), '');
const strings = o => (typeof o === 'string' ? [o] : Object.values(o).flatMap(strings));
export function overlap(game) {
	game.input.enableTouch();
	const rooms = Object.values(PLANS).flat().map(r => `${r[0]} ${r[1]}`);
	const ids = ['floor', 'caffeine', 'goal', 'order', 'room', 'blend', 'clock', 'target', 'banner', 'subtitle', 'nose', 't-fire', 't-jump', 't-dive', 't-sniff', 't-map', 't-pause'];
	const out = new Set();
	const tips = [...Object.values(MUTATORS), ...Object.values(ROOMS), ...Object.values(BLENDS)].map(o => [o.name, o.tip]);
	const banners = [...Object.values(RECIPES).map(r => [r.name, `${r.tip}. Yours for the rest of the hunt`]), [longest(tips.map(t => t[0])), longest(tips.map(t => t[1]))], ['105.5 s behind', 'Take one recipe. Green light: the lifts. Amber light: the stairs, faster but dangerous'], ["A doctor's note", 'The last clue on this floor. You can see the machine for 25 seconds']];
	const lines = [['detective', longest([...strings(CASE), ...strings(CLUES), ...Object.values(ROOMS).map(r => r.line)])], ['machine', longest(strings(TAUNTS))], ['', '']];
	for (const [title, sub] of [...banners, ['', '']]) for (const [who, text] of lines) {
		$('floor').textContent = 'Floor 7';
		$('goal').textContent = 'Take one recipe, then a lift or the stairs';
		$('order').textContent = `Side job: coffee to ${longest(rooms)}`;
		$('room').textContent = longest(rooms);
		$('blend').textContent = 'Short Macchiato 14';
		$('target').className = title || text ? 'on' : '';
		$('targetname').textContent = 'The Red Coffee Machine';
		$('noseword').textContent = 'Lukewarm';
		$('banner').children[0].textContent = title;
		$('banner').children[1].textContent = sub;
		$('banner').classList.toggle('on', !!title);
		$('subtitle').className = who;
		$('subtitle').textContent = text;
		const boxes = ids.filter(id => getComputedStyle($(id)).visibility !== 'hidden').map(id => {
			const el = $(id);
			const range = document.createRange();
			range.selectNodeContents(el);
			const r = (id.startsWith('t-') || id === 'subtitle' || id === 'caffeine' ? el : range).getBoundingClientRect();
			return {id, l: r.left, r: r.right, t: r.top, b: r.bottom};
		}).filter(b => b.r > b.l && b.b > b.t);
		boxes.forEach((a, i) => {
			if (a.l < 0 || a.t < 0 || a.r > innerWidth + 1 || a.b > innerHeight + 1) out.add(`${a.id} leaves the screen`);
			for (const b of boxes.slice(i + 1)) {
				const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
				const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
				if (w > 1 && h > 1) out.add(`${a.id} × ${b.id} ${Math.round(w)}x${Math.round(h)}`);
			}
		});
	}
	return `${innerWidth}x${innerHeight}: ${[...out].join(', ') || 'clear'}`;
}
