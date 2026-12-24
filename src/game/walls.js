import * as THREE from 'three';
import {FESTIVE} from './util.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {toMetres} from './rooms.js';

const HEIGHT = 3.02;
const DOOR = 1.42; // a little wider than on the drawings, so that chairs fit through too
const LINTEL = 2.15;
const HOLE = 1.5;

/** The box to cut out of a model's wall for a doorway at `px`. */
export function holeBox(px) {
	const {x, z} = toMetres(px);
	return new THREE.Box3(new THREE.Vector3(x - 0.4, -1, z - HOLE / 2), new THREE.Vector3(x + 0.4, LINTEL, z + HOLE / 2));
}

function slab(a, b, thick, y0, y1, pad = 0) {
	const l = Math.hypot(b.x - a.x, b.z - a.z) + pad;
	const g = new THREE.BoxGeometry(l, y1 - y0, thick);
	g.rotateY(-Math.atan2(b.z - a.z, b.x - a.x));
	return g.translate((a.x + b.x) / 2, (y0 + y1) / 2, (a.z + b.z) / 2);
}

/** Night over the car park, painted once. */
let night;
function nightTexture() {
	if (night) return night;
	const c = document.createElement('canvas');
	c.width = 256;
	c.height = 192;
	const g = c.getContext('2d');
	const sky = g.createLinearGradient(0, 0, 0, 192);
	sky.addColorStop(0, '#0b1230');
	sky.addColorStop(1, '#3a2b46');
	g.fillStyle = sky;
	g.fillRect(0, 0, 256, 192);
	for (let i = 0; i < 11; i++) {
		const h = 40 + ((i * 53) % 70);
		g.fillStyle = '#080b18';
		g.fillRect(i * 25 - 6, 192 - h, 23, h);
		g.fillStyle = '#ffcf7a';
		for (let k = 0; k < 8; k++) if ((i * 7 + k * 5) % 3 === 0) g.fillRect(i * 25 - 2 + (k % 2) * 9, 198 - h + k * 11, 5, 6);
	}
	g.strokeStyle = '#aac8ff55';
	for (let i = 0; i < 60; i++) { const x = (i * 71) % 256; const y = (i * 37) % 192; if (FESTIVE) { g.fillStyle = '#e8f0ff'; g.fillRect(x, y, 2 + (i % 2), 2 + (i % 2)); continue; } g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 15); g.stroke(); }
	g.strokeStyle = '#1b0f0a';
	g.lineWidth = 9;
	g.strokeRect(0, 0, 256, 192);
	g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 192); g.stroke();
	night = new THREE.CanvasTexture(c);
	night.colorSpace = THREE.SRGBColorSpace;
	return night;
}

/** Lift 4, the goods lift: in the same wall as stairwell E on every floor, its cab towards the west. */
export const LIFT4 = [718, 1113];
const LIFT_GAP = 1.86;

/** The box to cut out of a model's wall for the front of lift 4. */
export function liftBox() {
	const {x, z} = toMetres(LIFT4);
	return new THREE.Box3(new THREE.Vector3(x - 0.7, -1, z - LIFT_GAP / 2), new THREE.Vector3(x + 0.4, HEIGHT + 1, z + LIFT_GAP / 2));
}

/** Turns traced lines into walls with door openings, kickable doors and windows. */
export function buildTraced(plan) {
	const segs = [];
	for (const [list, thick] of [[plan.outer ?? [], 0.3], [plan.inner, 0.13]]) {
		for (const line of list) for (let i = 1; i < line.length; i++) {
			const a = toMetres(line[i - 1]);
			const b = toMetres(line[i]);
			const l = Math.hypot(b.x - a.x, b.z - a.z);
			segs.push({a, b, l, thick, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l, cuts: []});
		}
	}
	const doors = [];
	for (const px of plan.doors) {
		const p = toMetres(px);
		let best = null;
		let bestD = 0.5;
		for (const s of segs) {
			const t = (p.x - s.a.x) * s.ux + (p.z - s.a.z) * s.uz;
			const d = Math.abs((p.x - s.a.x) * s.uz - (p.z - s.a.z) * s.ux);
			if (t > 0 && t < s.l && d < bestD && s.thick < 0.2) { bestD = d; best = {s, t}; }
		}
		if (!best) { console.warn(`No wall for the door at ${px}`); continue; }
		const {s} = best;
		const half = Math.min(DOOR / 2, s.l / 2);
		const mid = Math.min(Math.max(best.t, half), s.l - half);
		s.cuts.push([mid - half, mid + half]);
		doors.push({x: s.a.x + s.ux * mid, z: s.a.z + s.uz * mid, w: half * 2, yaw: -Math.atan2(s.uz, s.ux)});
	}
	if (plan.lift4) {
		const p = toMetres(LIFT4);
		const s = segs.find(o => o.thick < 0.2 && Math.abs(o.ux) < 0.01 && Math.abs(o.a.x - p.x) < 0.1 && Math.min(o.a.z, o.b.z) < p.z && Math.max(o.a.z, o.b.z) > p.z);
		const t = Math.abs(p.z - s.a.z);
		s.cuts.push([t - LIFT_GAP / 2, t + LIFT_GAP / 2, true]); // open to the ceiling
	}
	const walls = [];
	const skirting = [];
	const panes = [];
	const windows = [];
	for (const s of segs) {
		const at = t => ({x: s.a.x + s.ux * t, z: s.a.z + s.uz * t});
		let from = 0;
		for (const [c0, c1, tall] of [...s.cuts.toSorted((a, b) => a[0] - b[0]), [s.l, s.l]]) {
			if (c0 - from > 0.03) {
				walls.push(slab(at(from), at(c0), s.thick, 0, HEIGHT, from === 0 && c0 === s.l ? s.thick * 0.9 : 0));
				skirting.push(slab(at(from), at(c0), s.thick + 0.04, 0, 0.12, 0.02));
			}
			if (c1 > c0 && !tall) walls.push(slab(at(c0), at(c1), s.thick, LINTEL, HEIGHT));
			from = Math.max(from, c1);
		}
		if (s.thick < 0.2) continue;
		const n = Math.floor(s.l / 4.6);
		for (let i = 0; i < n; i++) {
			const mid = ((i + 0.5) * s.l) / n;
			panes.push(slab(at(mid - 1.2), at(mid + 1.2), s.thick + 0.03, 0.85, 2.5));
			const p = at(mid);
			for (const k of [-1, 1]) windows.push({p: new THREE.Vector3(p.x, 0, p.z), n: new THREE.Vector3(s.uz * k, 0, -s.ux * k), w: 2.4});
		}
	}
	// Frames and doors for the holes cut into the original models. All of those walls run north to south.
	for (const px of plan.holes ?? []) {
		const {x, z} = toMetres(px);
		for (const s of [-1, 1]) walls.push(new THREE.BoxGeometry(0.5, LINTEL, 0.06).translate(x, LINTEL / 2, z + s * (HOLE / 2 - 0.03)));
		walls.push(new THREE.BoxGeometry(0.5, 0.06, HOLE).translate(x, LINTEL + 0.02, z));
		doors.push({x, z, w: HOLE - 0.12, yaw: Math.PI / 2});
	}
	const group = new THREE.Group();
	const add = (list, mat) => {
		if (!list.length) return null;
		const m = new THREE.Mesh(mergeGeometries(list), mat);
		for (const g of list) g.dispose();
		group.add(m);
		return m;
	};
	const solid = add(walls, new THREE.MeshStandardMaterial({color: plan.wall, roughness: 0.85}));
	add(skirting, new THREE.MeshLambertMaterial({color: 0x2a1c16}));
	add(panes, new THREE.MeshBasicMaterial({map: nightTexture()}));
	const ground = plan.outline && new THREE.Mesh(
		new THREE.ShapeGeometry(new THREE.Shape(plan.outline.map(p => toMetres(p)).map(p => new THREE.Vector2(p.x, -p.z)))).rotateX(-Math.PI / 2),
		new THREE.MeshStandardMaterial({color: plan.floor, roughness: 0.9}),
	);
	if (ground) group.add(ground);
	const doorMat = new THREE.MeshStandardMaterial({color: 0x7a4b28, roughness: 0.7});
	const panels = doors.map(d => {
		const mesh = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(d.w - 0.06, LINTEL - 0.03, 0.05), new THREE.BoxGeometry(0.14, 0.04, 0.16).translate(d.w / 2 - 0.18, -0.05, 0)]), doorMat);
		mesh.position.set(d.x, LINTEL / 2, d.z);
		mesh.rotation.y = d.yaw;
		return {mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), state: 'shut', t: 0, rest: 0.08};
	});
	return {group, solid, ground, doors: panels, windows, dispose: () => group.traverse(o => o.geometry?.dispose())};
}
