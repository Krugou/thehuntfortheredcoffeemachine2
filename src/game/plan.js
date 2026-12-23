import * as THREE from 'three';
import {clamp} from './util.js';

export const KIND_COLORS = {
	power: '#ffd34d', servers: '#7fd4ff', cameras: '#c79bff', vr: '#ff8fd0', iot: '#6fdc8c', pantry: '#ffb347', rest: '#9fb8ff', mop: '#8fd3bd', vent: '#b7d94c', order: '#ffffff',
};

/** Cuts the walls at eye height, which turns the 3D floor back into its floor plan. */
export function slicePlan(positions, y = 1.4) {
	const lines = [];
	for (let i = 0; i < positions.length; i += 9) {
		const cut = [];
		for (let k = 0; k < 3; k++) {
			const a = i + k * 3;
			const b = i + ((k + 1) % 3) * 3;
			const ya = positions[a + 1] - y;
			const yb = positions[b + 1] - y;
			if (ya * yb >= 0) continue;
			const t = ya / (ya - yb);
			cut.push(positions[a] + (positions[b] - positions[a]) * t, positions[a + 2] + (positions[b + 2] - positions[a + 2]) * t);
		}
		if (cut.length === 4) lines.push(cut);
	}
	return lines;
}

/** Draws a floor plan. The building is long and thin, so it lies on its side: lifts and rooms keep their real places. */
export function drawPlan(canvas, world, {title = '', reveal = 1, player = null, machine = null, order = null, cleared = false, clues = [], visited = null} = {}) {
	const g = canvas.getContext('2d');
	const W = canvas.width;
	const H = canvas.height;
	const {min, max} = world.bounds;
	const top = title ? H * 0.13 : H * 0.03;
	const s = Math.min((W * 0.95) / (max.z - min.z), (H - top - H * 0.03) / (max.x - min.x));
	const ox = (W - (max.z - min.z) * s) / 2;
	const oy = top + (H - top - (max.x - min.x) * s) / 2;
	const at = (x, z) => [ox + (z - min.z) * s, oy + (max.x - x) * s];
	g.clearRect(0, 0, W, H);
	g.fillStyle = '#1b0f0aee';
	g.fillRect(0, 0, W, H);
	const font = (px, weight = 600) => { g.font = `${weight} ${Math.round(px)}px "Barlow Condensed", sans-serif`; };
	g.textAlign = 'center';
	if (title) {
		g.fillStyle = '#f6e7cf';
		g.font = `${Math.round(H * 0.07)}px "Bowlby One", sans-serif`;
		g.fillText(title, W / 2, H * 0.095);
	}
	for (const r of world.rooms) {
		const color = KIND_COLORS[r.kind];
		if (!color && !visited?.has(r.no) && r !== order) continue;
		g.beginPath();
		r.poly.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p.x, p.z)));
		g.closePath();
		g.fillStyle = r === order ? '#d3201f' : color ? `${color}55` : '#f6e7cf22';
		g.fill();
	}
	g.strokeStyle = '#f6e7cf';
	g.lineWidth = Math.max(1, W / 700);
	g.beginPath();
	// The plan is inked from one end of the building to the other.
	const edge = min.z + (max.z - min.z) * reveal;
	for (const [x0, z0, x1, z1] of world.plan) {
		if ((z0 + z1) / 2 > edge) continue;
		g.moveTo(...at(x0, z0));
		g.lineTo(...at(x1, z1));
	}
	g.stroke();
	if (reveal < 1) return;
	const small = clamp(W / 62, 11, 20);
	for (const r of world.rooms) {
		const [x, y] = at(r.mid.x, r.mid.z);
		const color = KIND_COLORS[r.kind];
		// Small rooms without a purpose keep their number to themselves, or the plan turns to soup.
		const size = Math.sqrt(Math.abs(r.poly.reduce((a, p, i) => { const q = r.poly[(i + 1) % r.poly.length]; return a + p.x * q.z - q.x * p.z; }, 0)) / 2) * s;
		if (!color && r !== order && size < small * 2.3) continue;
		g.fillStyle = r === order ? '#fff' : color ?? '#f6e7cf99';
		font(color || r === order ? small * 1.1 : small * 0.85, 700);
		g.fillText(r.no, x, y + small * 0.3);
	}
	const spot = (p, color, label, below = false) => {
		const [x, y] = at(p.x, p.z);
		g.fillStyle = color;
		g.beginPath();
		g.arc(x, y, W / 130, 0, 7);
		g.fill();
		font(small * 1.1, 700);
		g.fillText(label, x, below ? y + W / 90 + small : y - W / 90);
	};
	for (const c of clues) spot(c, '#fff3b0', '?');
	if (cleared) {
		spot(world.lifts[1], '#4dff88', 'Lifts');
		if (world.lifts[3]) spot(world.lifts[3], '#4dff88', 'Lift 4');
		for (const s of world.stairs) spot(s, '#ffb347', `Stairs ${s.id}`, true);
	}
	if (machine) spot(machine, '#ff3b22', 'Machine');
	if (!player) return;
	const [x, y] = at(player.pos.x, player.pos.z);
	const dir = Math.atan2(Math.sin(player.yaw), -Math.cos(player.yaw));
	g.save();
	g.translate(x, y);
	g.rotate(dir);
	g.fillStyle = '#4dd0ff';
	g.strokeStyle = '#1b0f0a';
	g.lineWidth = 2;
	const a = W / 75;
	g.beginPath();
	g.moveTo(a, 0); g.lineTo(-a * 0.7, a * 0.7); g.lineTo(-a * 0.35, 0); g.lineTo(-a * 0.7, -a * 0.7);
	g.closePath();
	g.fill();
	g.stroke();
	g.restore();
}

/** A canvas with centred lines of text, as a texture. */
export function textTexture(lines, {w = 512, h = 256, color = '#f6e7cf', back = null, size = 120} = {}) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d');
	if (back) {
		g.fillStyle = back;
		g.beginPath();
		g.roundRect(0, 0, w, h, h * 0.12);
		g.fill();
	}
	g.fillStyle = color;
	g.textAlign = 'center';
	g.textBaseline = 'middle';
	lines.forEach((line, i) => {
		g.font = i ? `600 ${size * 0.55}px "Barlow Condensed", sans-serif` : `${size}px "Bowlby One", sans-serif`;
		g.fillText(line, w / 2, lines.length === 1 ? h / 2 : h * (i ? 0.78 : 0.36), w * 0.94);
	});
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 4;
	return t;
}
