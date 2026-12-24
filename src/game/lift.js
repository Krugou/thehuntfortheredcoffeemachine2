import * as THREE from 'three';
import {drawPlan} from './plan.js';
import {clamp, COLORS} from './util.js';

export const DEPTH = 2.3; // cab interior, from the doors to the back wall
const HALF = 1.08;
const GAP = 0.62; // half of the door opening
export const TOP = 2.55;

const steel = new THREE.MeshStandardMaterial({color: 0xb8afa3, roughness: 0.45, metalness: 0.25});
export const panel = new THREE.MeshStandardMaterial({color: 0xd9c9ae, roughness: 0.7});
export const red = new THREE.MeshStandardMaterial({color: COLORS.red, roughness: 0.5});
export const dark = new THREE.MeshStandardMaterial({color: 0x2a1c16, roughness: 0.8});
const lampMat = new THREE.MeshBasicMaterial({color: 0xfff1d8});
const glass = new THREE.MeshBasicMaterial({color: 0x9fd8ff, transparent: true, opacity: 0.12, depthWrite: false});

export function box(parent, mat, w, h, d, x, y, z) {
	const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
	m.position.set(x, y, z);
	parent.add(m);
	return m;
}

/** A lift you can walk into. Origin: middle of the doorway at floor level. The cab lies towards +x, or towards -x when side is -1. */
export class Lift {
	constructor(x, z, {side = 1, goods = false} = {}) {
		this.side = side;
		this.origin = new THREE.Vector3(x, 0, z);
		this.group = new THREE.Group();
		this.group.position.copy(this.origin);
		this.group.rotation.y = side > 0 ? 0 : Math.PI;
		this.open = 0;
		this.target = 0;
		const g = this.group;
		const front = goods ? 0.18 : 0.09; // lift 4 stands in a thin wall and needs a frame that sticks out
		const out = goods ? 0.05 : 0;
		box(g, dark, DEPTH, 0.05, HALF * 2, DEPTH / 2, 0.02, 0); // clear of the corridor floor under lift 4
		box(g, panel, DEPTH, 0.05, HALF * 2, DEPTH / 2, TOP, 0);
		box(g, lampMat, 1.2, 0.03, 0.5, DEPTH / 2, TOP - 0.03, 0);
		box(g, panel, 0.05, TOP, HALF * 2, DEPTH, TOP / 2, 0);
		for (const s of [-1, 1]) {
			box(g, panel, DEPTH, TOP, 0.05, DEPTH / 2, TOP / 2, s * HALF);
			box(g, red, DEPTH, 0.09, 0.03, DEPTH / 2, 0.95, s * (HALF - 0.05));
			box(g, steel, front, 3, 0.63, -0.02, 1.5, s * (GAP + 0.315));
		}
		box(g, steel, front, 0.85, GAP * 2, -0.02, 2.575, 0);
		this.doors = [-1, 1].map(s => {
			const d = new THREE.Group();
			box(d, steel, 0.05, 2.15, 0.2, 0, 1.075, s * 0.21);
			box(d, steel, 0.05, 2.15, 0.2, 0, 1.075, -s * 0.21);
			box(d, steel, 0.05, 0.95, 0.22, 0, 0.475, 0);
			box(d, steel, 0.05, 0.3, 0.22, 0, 2, 0);
			box(d, glass, 0.02, 0.9, 0.22, 0, 1.4, 0);
			g.add(d);
			return d;
		});
		this.screen = document.createElement('canvas');
		this.screen.width = 1024;
		this.screen.height = 600;
		this.screenTex = new THREE.CanvasTexture(this.screen);
		this.screenTex.colorSpace = THREE.SRGBColorSpace;
		const show = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.14), new THREE.MeshBasicMaterial({map: this.screenTex, fog: false}));
		show.position.set(DEPTH - 0.04, 1.5, 0);
		show.rotation.y = -Math.PI / 2;
		g.add(show);
		this.sign = document.createElement('canvas');
		this.sign.width = 256;
		this.sign.height = 128;
		this.signTex = new THREE.CanvasTexture(this.sign);
		this.signTex.colorSpace = THREE.SRGBColorSpace;
		for (const [px, ry] of [[-0.075 - out, -Math.PI / 2], [0.035 + out, Math.PI / 2]]) {
			const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.28), new THREE.MeshBasicMaterial({map: this.signTex, fog: false}));
			m.position.set(px, 2.36, 0);
			m.rotation.y = ry;
			g.add(m);
		}
		if (goods) {
			// The goods lift. Somebody has been moving sacks at night.
			const sack = new THREE.MeshStandardMaterial({color: 0x9a7444, roughness: 1});
			for (const [px, py, pz, s] of [[1.95, 0.24, -0.7, 0.36], [1.98, 0.22, 0.72, 0.33], [1.5, 0.2, -0.78, 0.3], [1.98, 0.66, -0.72, 0.31]]) {
				const m = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 10), sack);
				m.scale.y = 0.72;
				m.position.set(px, py, pz);
				g.add(m);
			}
		}
		this.setSign('–');
		this.setScreen('Going up');
		this.update(0);
	}

	setSign(text) {
		if (this.signText === text) return;
		this.signText = text;
		const g = this.sign.getContext('2d');
		g.fillStyle = '#1b0f0a';
		g.fillRect(0, 0, 256, 128);
		g.fillStyle = '#ff5a3c';
		g.textAlign = 'center';
		g.font = '92px "Bowlby One", sans-serif';
		g.fillText(text, 128, 98, 240);
		this.signTex.needsUpdate = true;
	}

	/** Text only, or a floor plan with a title. */
	setScreen(title, world = null, reveal = 1) {
		if (world?.plan) drawPlan(this.screen, world, {title, reveal});
		else {
			const g = this.screen.getContext('2d');
			g.fillStyle = '#1b0f0a';
			g.fillRect(0, 0, 1024, 600);
			g.fillStyle = '#f6e7cf';
			g.textAlign = 'center';
			g.font = '84px "Bowlby One", sans-serif';
			g.fillText(title, 512, 330, 960);
		}
		this.screenTex.needsUpdate = true;
	}

	/** How far into the cab an x is, whichever way the cab faces. */
	depth(x) { return (x - this.origin.x) * this.side; }

	/** Is this position in the cab, clear of the doors? */
	contains(p, margin = 0.45) {
		return this.depth(p.x) > margin && this.depth(p.x) < DEPTH && Math.abs(p.z - this.origin.z) < HALF;
	}

	/** Floor under the cab and its doorway. */
	covers(x, z, pad = 0) {
		const lx = this.depth(x);
		return !this.gone && lx > -pad && lx < DEPTH && Math.abs(z - this.origin.z) < HALF + 0.17;
	}

	collide(pos, r) {
		if (this.gone || pos.y > 2.4) return;
		const lx = this.depth(pos.x);
		const lz = pos.z - this.origin.z;
		if (lx < -r || lx > DEPTH + 0.3 || Math.abs(lz) > HALF + 0.17) return;
		if (lx < r) {
			const half = GAP - r * 0.8;
			if (this.open > 0.6 && Math.abs(lz) < GAP + 0.1) pos.z = this.origin.z + clamp(lz, -half, half);
			else pos.x = this.origin.x + (lx < 0 ? -r : r) * this.side;
			return;
		}
		pos.x = this.origin.x + Math.min(lx, DEPTH - r) * this.side;
		pos.z = this.origin.z + clamp(lz, -HALF + r, HALF - r);
	}

	/** Shots stop at the doors and at the cab walls. */
	raycast(origin, dir, far) {
		if (this.gone) return null;
		const o = [this.depth(origin.x), origin.y, origin.z - this.origin.z];
		const d = [dir.x * this.side, dir.y, dir.z];
		const hit = (t, normal) => (t > 0 && t < far ? {distance: t, point: origin.clone().addScaledVector(dir, t), normal: normal.setX(normal.x * this.side)} : null);
		const through = t => this.open > 0.6 && Math.abs(o[2] + d[2] * t) < GAP && o[1] + d[1] * t < 2.15;
		if (o[0] <= 0) {
			if (d[0] <= 0) return null;
			const t = -o[0] / d[0];
			const y = o[1] + d[1] * t;
			if (Math.abs(o[2] + d[2] * t) > HALF + 0.17 || y < 0 || y > 3 || through(t)) return null;
			return hit(t, new THREE.Vector3(-1, 0, 0));
		}
		if (o[0] > DEPTH || Math.abs(o[2]) > HALF || o[1] > TOP) return null;
		let best = null;
		[[0, 0, DEPTH], [1, 0, TOP], [2, -HALF, HALF]].forEach(([k, lo, hi]) => {
			if (!d[k]) return;
			const t = ((d[k] > 0 ? hi : lo) - o[k]) / d[k];
			if (best && best.t < t) return;
			const n = [0, 0, 0];
			n[k] = -Math.sign(d[k]);
			best = {t, n, door: k === 0 && d[k] < 0};
		});
		return best && !(best.door && through(best.t)) ? hit(best.t, new THREE.Vector3(...best.n)) : null;
	}

	update(dt) {
		const step = dt * 1.5;
		this.open += clamp(this.target - this.open, -step, step);
		const e = this.open * this.open * (3 - 2 * this.open);
		this.doors.forEach((d, i) => { d.position.z = (i ? 1 : -1) * (GAP / 2 + e * (GAP - 0.02)); });
		if (this.launched) {
			this.speed = (this.speed ?? 0) + dt * 9;
			this.group.position.y += this.speed * dt;
			this.group.rotation.z += dt * 0.25;
			if (this.group.position.y > 120) this.group.visible = false;
		}
	}

	/** Leaves the player behind on the saucer. */
	launch() { this.launched = this.gone = true; }

	dispose() {
		this.screenTex.dispose();
		this.signTex.dispose();
		this.group.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
	}
}
