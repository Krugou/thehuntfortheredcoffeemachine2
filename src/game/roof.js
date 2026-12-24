import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {textTexture} from './plan.js';
import {toMetres} from './rooms.js';
import {buildTraced} from './walls.js';
import {COLORS, FESTIVE, makeRng} from './util.js';

/** The roof west of floor 6, with the ventilation room ("IV-KONEHUONE") that stands on it. Overlay pixels, as in traced.js. */
const EDGE = [[622, 346], [95, 346], [95, 440], [52, 440], [52, 530], [319, 798], [497, 616], [580, 533], [662, 615]];
export const ROOF = [...EDGE, [662, 428], [622, 428]];
export const VENT = [[180, 440], [497, 440], [497, 487], [452, 530], [230, 530], [180, 480]];
const DRAINS = [[160, 397], [319, 397], [494, 397], [594, 475], [145, 529], [493, 560], [241, 609], [397, 609], [319, 704]];
const UNITS = [[250, 380, 3, 1.6], [420, 378, 2.2, 1.6], [560, 400, 2, 2.6], [110, 480, 1.7, 2.6], [320, 600, 3, 1.8], [420, 660, 2, 2], [190, 610, 2.4, 1.6], [610, 540, 1.6, 2.4]];
const INDOORS = [[660, -10, 1130, 1250], [620, 333, 666, 430]]; // what the ceiling covers

const inside = (poly, x, z) => {
	let hit = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const a = poly[i];
		const b = poly[j];
		if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) hit = !hit;
	}
	return hit;
};

const flat = (poly, y) => new THREE.ShapeGeometry(new THREE.Shape(poly.map(p => new THREE.Vector2(p.x, -p.z)))).rotateX(-Math.PI / 2).translate(0, y, 0);

/** Ceiling pieces for the part of the floor that is indoors, tiled every 2.4 m. */
export function ceilings(y) {
	return mergeGeometries(INDOORS.map(([x0, z0, x1, z1]) => {
		const a = toMetres([x0, z0]);
		const b = toMetres([x1, z1]);
		const g = new THREE.PlaneGeometry(b.x - a.x, b.z - a.z).rotateX(Math.PI / 2).translate((a.x + b.x) / 2, y, (a.z + b.z) / 2);
		const {position: p, uv} = g.attributes;
		for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4);
		return g;
	}));
}

function canvas(w, h, draw) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	draw(c.getContext('2d'), w, h);
	const t = new THREE.CanvasTexture(c);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

export class Roof {
	constructor({openSky = false} = {}) {
		this.t = 0;
		this.flash = 0;
		this.strike = 6;
		this.exits = [[662, 446], [180, 460], [368, 530]].map(toMetres);
		this.group = new THREE.Group();
		this.spinners = [];
		this.poly = ROOF.map(toMetres);
		this.shed = VENT.map(toMetres);
		this.textures = [];
		this.openSky = openSky;
		const walls = buildTraced({wall: 0x8d8780, inner: [[...VENT, VENT[0]]], doors: [[180, 460], [368, 530]]});
		this.doors = walls.doors;
		this.group.add(walls.group);
		this.colliders = new THREE.Group();
		this.colliders.visible = false;
		this.solids = [walls.solid, this.colliders];

		const tex = (...a) => { const t = canvas(...a); this.textures.push(t); return t; };
		const gravel = tex(256, 256, (g, w, h) => {
			g.fillStyle = '#4b4a4d'; g.fillRect(0, 0, w, h);
			const r = makeRng('gravel');
			for (let i = 0; i < 2600; i++) { g.fillStyle = ['#5c5b60', '#3c3b40', '#66636a', '#33343a'][i % 4]; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
			g.fillStyle = '#2c2d33'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h);
		});
		gravel.repeat.set(1 / 3, 1 / 3);
		this.floor = new THREE.Mesh(flat(this.poly, -0.004), new THREE.MeshStandardMaterial({map: gravel, roughness: 0.55}));
		this.group.add(this.floor);

		this.parts = {concrete: [], metal: [], dark: [], red: []};
		this.edge(tex);
		this.clutter();
		this.machinery();
		if (!openSky) this.top(tex);
		const mats = {concrete: new THREE.MeshStandardMaterial({color: 0x77726d, roughness: 0.95}), metal: new THREE.MeshStandardMaterial({color: 0x9aa3a6, roughness: 0.5, metalness: 0.3}), dark: new THREE.MeshStandardMaterial({color: 0x24262a, roughness: 0.8}), red: new THREE.MeshStandardMaterial({color: COLORS.red, roughness: 0.5})};
		for (const [k, list] of Object.entries(this.parts)) if (list.length) this.group.add(new THREE.Mesh(mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)), mats[k]));
	}

	box(kind, w, h, d, x, y, z, yaw = 0) { this.parts[kind].push(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z)); }

	/** Something solid that you can hide behind, or stand on when the floor is decaf. */
	block(geometry) { this.colliders.add(new THREE.Mesh(geometry)); }

	text(line, w, h, color, x, y, z, yaw) {
		const t = textTexture([line], {w: 1024, h: Math.round((1024 * h) / w), size: 150, color});
		this.textures.push(t);
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide}));
		m.position.set(x, y, z);
		m.rotation.y = yaw;
		this.group.add(m);
		return m;
	}

	/** A low parapet with a wire fence on top: you can see the city, but you cannot leave through it. */
	edge(tex) {
		const mesh = tex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#a9b0b5'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); });
		const wires = [];
		for (let i = 1; i < EDGE.length; i++) {
			const a = toMetres(EDGE[i - 1]);
			const b = toMetres(EDGE[i]);
			const l = Math.hypot(b.x - a.x, b.z - a.z);
			const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
			const x = (a.x + b.x) / 2;
			const z = (a.z + b.z) / 2;
			this.box('concrete', l + 0.3, 1, 0.3, x, 0.5, z, yaw);
			this.box('metal', l, 0.06, 0.06, x, 2.95, z, yaw);
			this.block(new THREE.BoxGeometry(l + 0.3, 3, 0.3).rotateY(yaw).translate(x, 1.5, z));
			const n = Math.ceil(l / 2.5);
			for (let k = 0; k <= n; k++) this.box('metal', 0.06, 2, 0.06, a.x + ((b.x - a.x) * k) / n, 2, a.z + ((b.z - a.z) * k) / n, yaw);
			const g = new THREE.PlaneGeometry(l, 2);
			for (let v = 0; v < 4; v++) g.attributes.uv.setXY(v, (g.attributes.uv.getX(v) * l) / 0.22, (g.attributes.uv.getY(v) * 2) / 0.22);
			wires.push(g.rotateY(yaw).translate(x, 2, z));
		}
		this.group.add(new THREE.Mesh(mergeGeometries(wires), new THREE.MeshBasicMaterial({map: mesh, transparent: true, alphaTest: 0.25, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false})));
	}

	/** Air shafts where the drawing has its drains, and a few cooling units. */
	clutter() {
		for (const px of DRAINS) {
			const {x, z} = toMetres(px);
			this.parts.metal.push(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 16).translate(x, 0.45, z), new THREE.CylinderGeometry(0.12, 0.6, 0.28, 16).translate(x, 1.1, z));
			this.block(new THREE.CylinderGeometry(0.5, 0.5, 1.15, 10).translate(x, 0.575, z));
		}
		for (const [px, py, w, d] of UNITS) {
			const {x, z} = toMetres([px, py]);
			this.box('metal', w, 0.85, d, x, 0.525, z);
			this.box('dark', w - 0.2, 0.1, d - 0.2, x, 0.05, z);
			this.block(new THREE.BoxGeometry(w, 0.95, d).translate(x, 0.475, z));
			this.rotor(Math.min(w, d) * 0.38, x, 0.99, z, true);
		}
	}

	/** A fan: lying flat on a cooling unit, or standing in front of an air handler. */
	rotor(r, x, y, z, lying) {
		const holder = new THREE.Group();
		holder.position.set(x, y, z);
		if (!lying) holder.rotation.x = Math.PI / 2;
		const dark = this.rotorMat ??= new THREE.MeshLambertMaterial({color: 0x15171a});
		const blade = this.bladeMat ??= new THREE.MeshLambertMaterial({color: 0xc7ccd0, side: THREE.DoubleSide});
		holder.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 28), dark));
		const blades = [];
		for (let i = 0; i < 5; i++) blades.push(new THREE.BoxGeometry(r * 0.82, 0.02, r * 0.34).rotateX(0.35).translate(r * 0.5, 0, 0).rotateY((i * Math.PI * 2) / 5));
		const spin = new THREE.Mesh(mergeGeometries(blades), blade);
		spin.position.y = 0.09;
		holder.add(spin);
		this.spinners.push(spin);
		this.group.add(holder);
	}

	/** Inside the ventilation room: air handlers along the north wall, ducts overhead, the shaft in the corner. */
	machinery() {
		for (const px of [245, 315, 385, 455]) {
			const {x, z} = toMetres([px, 451]);
			this.box('metal', 4.6, 2.2, 1.7, x, 1.1, z);
			this.box('dark', 4.7, 0.12, 1.75, x, 1.5, z);
			this.box('red', 0.5, 0.3, 0.06, x + 2, 0.5, z + 0.87);
			this.block(new THREE.BoxGeometry(4.6, 2.2, 1.75).translate(x, 1.1, z));
			for (const s of [-1.1, 1.1]) this.rotor(0.62, x + s, 0.8, z + 0.88, false);
			this.parts.metal.push(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 14).translate(x, 2.4, z));
		}
		const a = toMetres([200, 462]);
		const b = toMetres([485, 462]);
		this.parts.metal.push(new THREE.CylinderGeometry(0.34, 0.34, b.x - a.x, 16).rotateZ(Math.PI / 2).translate((a.x + b.x) / 2, 2.6, a.z));
		for (const px of [300, 420]) { const p = toMetres([px, 495]); this.parts.metal.push(new THREE.CylinderGeometry(0.24, 0.24, 5.6, 14).rotateX(Math.PI / 2).translate(p.x, 2.62, p.z)); }
		// The triangle with a cross on the drawing: the shaft that goes down through the building.
		const shaft = [[187, 480], [276, 480], [231, 524]].map(toMetres);
		const prism = h => new THREE.ExtrudeGeometry(new THREE.Shape(shaft.map(p => new THREE.Vector2(p.x, -p.z))), {depth: h, bevelEnabled: false}).rotateX(-Math.PI / 2);
		this.parts.concrete.push(prism(1));
		this.block(prism(1));
		const c = toMetres([231, 494]);
		this.rotor(1.05, c.x, 1.03, c.z, true);
	}

	/** What closes the view: a roof for the room, floor 7 above the lobby, a sign, a mast and the rain. */
	top(tex) {
		const lid = flat(this.shed, 3.03);
		const cover = new THREE.Mesh(lid, new THREE.MeshStandardMaterial({color: 0x4c4a4a, roughness: 1, side: THREE.DoubleSide}));
		this.group.add(cover);
		const windows = tex(256, 128, (g, w, h) => { g.fillStyle = '#6e3a30'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = ['#ffcf7a', '#1b2336', '#1b2336', '#ffe2a8'][i]; g.fillRect(i * 64 + 10, 34, 44, 60); g.fillStyle = '#2a1712'; g.fillRect(i * 64 + 30, 34, 4, 60); } });
		const face = (from, to) => {
			const a = toMetres(from);
			const b = toMetres(to);
			const l = Math.hypot(b.x - a.x, b.z - a.z);
			const g = new THREE.PlaneGeometry(l, 3.6);
			for (let v = 0; v < 4; v++) g.attributes.uv.setX(v, (g.attributes.uv.getX(v) * l) / 9);
			return g.rotateY(-Math.atan2(b.z - a.z, b.x - a.x)).translate((a.x + b.x) / 2, 4.8, (a.z + b.z) / 2);
		};
		this.group.add(new THREE.Mesh(mergeGeometries([face([660, 430], [660, 1235]), face([660, 175], [660, 335]), face([622, 335], [622, 430]), face([622, 430], [660, 430]), face([660, 335], [622, 335])]), new THREE.MeshBasicMaterial({map: windows, side: THREE.DoubleSide})));

		const s = toMetres([497, 463]);
		this.neon = this.text('Kahvi 24 h', 6.4, 1.5, '#ff5a3c', s.x + 0.2, 4.1, s.z, Math.PI / 2);
		for (const k of [-2, 2]) this.box('dark', 0.08, 1.8, 0.08, s.x + 0.1, 3.9, s.z + k);
		const m = toMetres([300, 480]);
		this.parts.metal.push(new THREE.CylinderGeometry(0.05, 0.12, 9, 8).translate(m.x, 7.5, m.z));
		this.beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({color: 0xff2a1a, fog: false}));
		this.beacon.position.set(m.x, 12.1, m.z);
		this.group.add(this.beacon);

		// Two layers of the same rain, 8 m apart: sliding down by 8 m and starting over cannot be seen.
		const drops = [];
		for (let i = 0; drops.length < 900 * 12 && i < 9000; i++) {
			const x = this.poly[2].x - 1 + ((i * 0.754877) % 1) * 56;
			const z = this.poly[0].z + ((i * 0.569840) % 1) * 41;
			if (!this.outdoors(x, z)) continue;
			const y = ((i * 0.381966) % 1) * 8;
			for (const k of [0, 8]) drops.push(x, y + k, z, x + (FESTIVE ? 0.7 : 0.04), y + k + (FESTIVE ? 0.3 : 0.45), z);
		}
		const air = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(drops, 3));
		this.rain = FESTIVE
			? new THREE.Points(air, new THREE.PointsMaterial({color: 0xffffff, size: 0.055, transparent: true, opacity: 0.85, depthWrite: false}))
			: new THREE.LineSegments(air, new THREE.LineBasicMaterial({color: 0xaac8ff, transparent: true, opacity: 0.32, depthWrite: false}));
		this.rain.frustumCulled = false;
		this.group.add(this.rain);
	}

	/** How loud the rain is at a point: full outside, faint within a few metres of a way out. */
	rainAt(x, z) {
		if (!this.rain) return 0;
		if (this.outdoors(x, z)) return 1;
		return Math.max(...this.exits.map(p => 0.4 * (1 - Math.hypot(p.x - x, p.z - z) / 8)), 0);
	}

	/** Under the open sky, so neither in the building nor in the ventilation room. */
	outdoors(x, z) { return inside(this.poly, x, z) && !inside(this.shed, x, z); }

	update(dt, calm) {
		this.t += dt;
		for (const [i, s] of this.spinners.entries()) s.rotation.y += dt * (3 + (i % 3));
		this.flash = Math.max(0, this.flash - dt * 3.5);
		if (this.rain && !FESTIVE && (this.strike -= dt) < 0) { this.strike = 10 + Math.random() * 14; this.flash = 1; this.struck = true; }
		if (this.rain) this.rain.position.set(FESTIVE ? Math.sin(this.t * 0.5) * 0.4 : 0, -((this.t * (FESTIVE ? 1.3 : 13)) % 8), 0);
		if (this.beacon) this.beacon.visible = calm || this.t % 2 < 1.2;
		if (this.neon) this.neon.material.color.setScalar(!calm && Math.sin(this.t * 19) * Math.sin(this.t * 2.3) > 0.7 ? 0.4 : 1.5);
	}

	dispose() {
		this.group.traverse(o => o.geometry?.dispose());
		this.colliders.traverse(o => o.geometry?.dispose());
		for (const t of this.textures) t.dispose();
	}
}
