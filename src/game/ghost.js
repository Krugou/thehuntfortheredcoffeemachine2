import * as THREE from 'three';
import {textTexture} from './plan.js';
import {clamp, storage} from './util.js';

const RATE = 0.25; // seconds between footprints
const KEEP = 6; // hunts remembered

export const bestRun = seed => storage.get('ghosts', {})[seed] ?? null;

/** Writes down where the player goes, floor by floor. */
export class Recorder {
	constructor() { this.floors = []; }

	floor() { this.now = {down: 0, path: []}; this.floors.push(this.now); this.wait = 0; this.t = 0; }

	update(dt, p) {
		this.t += dt;
		if (this.t < this.wait) return;
		this.wait = this.now.path.length / 4 * RATE + RATE;
		this.now.path.push(...[p.pos.x, p.pos.y, p.pos.z, p.yaw].map(v => Math.round(v * 100) / 100));
	}

	/** Kept when it is the fastest run on this hunt. Returns true when an older run was beaten. */
	save(seed, time) {
		const all = storage.get('ghosts', {});
		const old = all[seed];
		if (old && old.time <= time) return false;
		delete all[seed]; // so that this hunt becomes the newest one
		all[seed] = {time, floors: this.floors};
		storage.set('ghosts', Object.fromEntries(Object.entries(all).slice(-KEEP)));
		return !!old;
	}
}

/** The player's own best run on this hunt: a see-through detective who shows the way it was done. */
export class Ghost {
	constructor({path}) {
		this.path = path;
		this.t = 0;
		this.group = new THREE.Group();
		this.mat = new THREE.MeshBasicMaterial({color: 0x9fd0ff, transparent: true, opacity: 0.3, depthWrite: false});
		const add = (geo, y, z = 0) => { const m = new THREE.Mesh(geo, this.mat); m.position.set(0, y, z); this.group.add(m); };
		add(new THREE.CylinderGeometry(0.17, 0.34, 1.15, 12), 0.75); // coat
		add(new THREE.SphereGeometry(0.14, 14, 10), 1.48);
		add(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 18), 1.57); // hat
		add(new THREE.CylinderGeometry(0.13, 0.16, 0.15, 14), 1.66);
		add(new THREE.BoxGeometry(0.07, 0.07, 0.3), 1.15, -0.35);
		this.tex = textTexture(['Your best run'], {w: 512, h: 96, size: 50, color: '#1b0f0a', back: '#9fd0ff'});
		this.sign = new THREE.Sprite(new THREE.SpriteMaterial({map: this.tex, transparent: true, depthWrite: false}));
		this.sign.scale.set(0.9, 0.17, 1);
		this.sign.position.y = 2;
		this.group.add(this.sign);
	}

	update(dt, player) {
		this.t += dt;
		const {path, group} = this;
		const n = path.length / 4;
		const f = this.t / RATE;
		const i = Math.min(Math.floor(f), n - 1);
		const j = Math.min(i + 1, n - 1);
		const k = clamp(f - i, 0, 1);
		const mix = o => path[i * 4 + o] + (path[j * 4 + o] - path[i * 4 + o]) * k;
		const turn = path[j * 4 + 3] - path[i * 4 + 3];
		group.position.set(mix(0), mix(1), mix(2));
		group.rotation.y = path[i * 4 + 3] + Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
		// Out of the way when it stands in your face, and gone once it has left the floor.
		const gone = clamp((f - n) / 6, 0, 1);
		const alpha = clamp((group.position.distanceTo(player.pos) - 1) / 1.5, 0, 1) * (1 - gone);
		this.mat.opacity = alpha * 0.3;
		this.sign.material.opacity = alpha * 0.8;
		group.visible = alpha > 0.01;
	}

	dispose() {
		this.group.removeFromParent();
		this.tex.dispose();
		this.mat.dispose();
		for (const o of this.group.children) if (o.isMesh) o.geometry.dispose();
	}
}
