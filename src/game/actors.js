import * as THREE from 'three';
import {audio} from './audio.js';
import {loadModel, normalise, ownMaterials} from './models.js';
import {TAUNTS} from './text.js';
import {COLORS, damp, FESTIVE, flatDist} from './util.js';

const tmp = new THREE.Vector3();
const sheetGeo = new THREE.BoxGeometry(0.3, 0.012, 0.42);
const sheetMat = new THREE.MeshBasicMaterial({color: 0xffffff});
const eyeWhite = new THREE.MeshStandardMaterial({color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.3});
const eyeBlack = new THREE.MeshBasicMaterial({color: 0x050505});
const pickLine = list => list[Math.floor(Math.random() * list.length)];

/** The original coffee machine, now with legs, eyes and opinions. */
export async function buildMachine({vermilion = false} = {}) {
	const root = new THREE.Group();
	const body = normalise(await loadModel('machine'), 1);
	const mats = ownMaterials(body);
	for (const m of mats) {
		if (m.name === 'metal-red') {
			m.color.set(vermilion ? 0xe8501c : COLORS.red);
			m.emissive.set(vermilion ? 0xc23c08 : 0xb00d0d);
			m.emissiveIntensity = 0.35;
		}
		if (m.name === 'black-metal') m.color.set(0x15110f);
	}
	const torso = new THREE.Group();
	torso.position.y = 0.42;
	torso.add(body);
	root.add(torso);
	const box = new THREE.Box3().setFromObject(body, true);

	const eyes = [];
	for (const side of [-1, 1]) {
		const eye = new THREE.Group();
		eye.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), eyeWhite));
		const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), eyeBlack);
		pupil.position.z = 0.09;
		eye.add(pupil);
		const brow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.06), eyeBlack);
		brow.position.set(0, 0.15, 0.07);
		brow.rotation.z = side * 0.4;
		eye.add(brow);
		eye.position.set(side * 0.16, 0.99, box.max.z - 0.02);
		torso.add(eye);
		eyes.push({eye, pupil});
	}
	if (FESTIVE) {
		const hat = new THREE.Group();
		const add = (geo, mat, x, y) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, 0); hat.add(m); return m; };
		const wool = new THREE.MeshStandardMaterial({color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 1});
		add(new THREE.TorusGeometry(0.2, 0.055, 10, 24).rotateX(Math.PI / 2), wool, 0, 0.03);
		add(new THREE.ConeGeometry(0.2, 0.42, 20), new THREE.MeshStandardMaterial({color: 0xc4121a, emissive: 0x6a0508, roughness: 0.9}), 0, 0.24);
		add(new THREE.SphereGeometry(0.07, 12, 10), wool, 0, 0.47);
		hat.position.set(0.08, box.max.y - 0.01, 0);
		hat.rotation.z = -0.22;
		torso.add(hat);
	}
	const legMat = new THREE.MeshStandardMaterial({color: 0x1a1512, roughness: 0.5});
	const shoeMat = new THREE.MeshStandardMaterial({color: COLORS.cream, roughness: 0.6});
	const legs = [-1, 1].map(side => {
		const hip = new THREE.Group();
		hip.position.set(side * 0.18, 0.45, 0);
		const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.32, 4, 8), legMat);
		leg.position.y = -0.2;
		const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), shoeMat);
		shoe.position.set(0, -0.4, 0.06);
		hip.add(leg, shoe);
		root.add(hip);
		return hip;
	});
	return {root, torso, eyes, legs, mats, flash: 0};
}

export function animateMachine(rig, t, speed) {
	const swing = Math.min(speed / 4, 1);
	rig.legs[0].rotation.x = Math.sin(t * 17) * 0.95 * swing;
	rig.legs[1].rotation.x = -Math.sin(t * 17) * 0.95 * swing;
	rig.torso.position.y = 0.42 + Math.abs(Math.sin(t * 17)) * 0.09 * swing + Math.sin(t * 3) * 0.015;
	rig.torso.rotation.z = Math.sin(t * 17) * 0.09 * swing + Math.sin(t * 2.2) * 0.02;
	const blink = t % 3.7 < 0.12 ? 0.1 : 1;
	rig.flash = Math.max(0, rig.flash - 0.08);
	const k = 1 + rig.flash * 0.25;
	rig.torso.scale.set(k, 1 / k, k);
	for (const {eye, pupil} of rig.eyes) {
		eye.scale.y = blink;
		pupil.position.x = Math.sin(t * 1.3) * 0.03;
	}
}

class Actor {
	constructor(game, pos, radius, height) {
		this.game = game;
		this.pos = new THREE.Vector3(pos.x, 0, pos.z);
		this.radius = radius;
		this.height = height;
		this.dead = false;
		this.t = Math.random() * 10;
		this.yaw = Math.random() * 6;
		this.speed = 0;
	}

	/** Walks towards a point on the nav grid without leaving it. */
	step(target, speed, dt) {
		const dx = target.x - this.pos.x;
		const dz = target.z - this.pos.z;
		const d = Math.hypot(dx, dz);
		if (d < 0.01) return;
		const s = Math.min(speed * dt, d);
		this.pos.x += (dx / d) * s;
		this.pos.z += (dz / d) * s;
		this.face(Math.atan2(dx, dz), dt);
		this.speed = speed;
	}

	face(yaw, dt) {
		const diff = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
		this.yaw += diff * Math.min(1, dt * 11);
	}

	place(object) {
		object.position.copy(this.pos);
		object.rotation.y = this.yaw;
	}

	hitTest(from, to) {
		const c = tmp.set(this.pos.x, this.pos.y + this.height / 2, this.pos.z);
		const line = new THREE.Line3(from, to);
		const p = line.closestPointToPoint(c, true, new THREE.Vector3());
		return Math.hypot(p.x - c.x, p.z - c.z) < this.radius && Math.abs(p.y - c.y) < this.height / 2 + 0.12;
	}
}

/** The one true red machine. Sleeps until found, then legs it. */
export class Machine extends Actor {
	static async create(game, pos, hp) {
		const a = new Machine(game, pos, 0.62, 1.5);
		a.rig = await buildMachine();
		a.object = a.rig.root;
		a.light = new THREE.PointLight(0xff3018, 5, 7, 1.6);
		a.light.position.y = 1.2;
		a.object.add(a.light);
		a.hp = a.max = hp;
		a.state = 'lurk';
		a.lineTimer = 12;
		a.field = game.world.nav.field(pos.x, pos.z);
		return a;
	}

	flee() {
		const {nav} = this.game.world;
		const p = this.game.player.pos;
		let best = null;
		let score = -1;
		for (let i = 0; i < 8; i++) {
			const c = nav.random(Math.random, this.field, 8, 45);
			const s = nav.distance(this.game.playerField, c.x, c.z) - flatDist(c, this.pos) * 0.3;
			if (s > score && Number.isFinite(s)) { score = s; best = c; }
		}
		best ??= nav.random(Math.random, this.field);
		this.route = nav.field(best.x, best.z, this.route);
		this.state = 'run';
		this.runTime = 0;
		this.way = null;
	}

	update(dt) {
		this.t += dt;
		this.speed = 0;
		const {game} = this;
		const d = flatDist(this.pos, game.player.pos);
		if (this.state === 'lurk') {
			this.face(Math.atan2(game.player.pos.x - this.pos.x, game.player.pos.z - this.pos.z), dt);
			this.wait = (this.wait ?? 0) - dt;
			const eye = tmp.set(this.pos.x, 1.2, this.pos.z).clone();
			if (this.wait <= 0 && d < 9 && game.world.canSee(eye, game.player.eye)) {
				game.say(pickLine(TAUNTS.spot));
				audio.scream();
				this.flee();
			}
			this.lineTimer -= dt;
			if (this.lineTimer < 0 && d < 30) { this.lineTimer = 16 + Math.random() * 12; game.say(pickLine(TAUNTS.idle), false); }
		} else if (this.state === 'run') {
			this.runTime += dt;
			if (!this.way || flatDist(this.way, this.pos) < 0.15) this.way = game.world.nav.next(this.route, this.pos.x, this.pos.z);
			if (this.way && this.runTime < 9) this.step(this.way, 4.6 + (1 - this.hp / this.max) * 1.4, dt);
			else { this.state = 'lurk'; this.wait = 1.6; }
			if (game.world.kickDoors(this.pos)) audio.door();
			this.drip = (this.drip ?? 0) - dt;
			if (this.drip < 0) { this.drip = 0.22; game.fx.splat(tmp.set(this.pos.x, 0.01, this.pos.z), new THREE.Vector3(0, 1, 0), 0.14); game.fx.emit(tmp.set(this.pos.x, 1.6, this.pos.z), {count: 2, color: 0xffffff, speed: 0.7, grav: -2, size: 0.07}); }
		}
		this.fieldTimer = (this.fieldTimer ?? 0) - dt;
		if (this.fieldTimer < 0) { this.fieldTimer = 0.35; game.world.nav.field(this.pos.x, this.pos.z, this.field); }
		this.place(this.object);
		animateMachine(this.rig, this.t, this.speed);
	}

	damage(n) {
		this.hp -= n;
		this.rig.flash = 1;
		if (this.hp <= 0) {
			this.dead = true;
			this.game.machineDown(this);
			return;
		}
		if (!this.called && this.hp < this.max / 2) {
			// Half empty: call for seating.
			this.called = true;
			this.game.say(TAUNTS.chairs);
			this.game.think('half');
			for (let i = 0; i < 2; i++) this.game.spawnChair(this.game.world.nav.random(Math.random, this.field, 1.5, 6), true);
		} else if (Math.random() < 0.2) this.game.say(pickLine(TAUNTS.hit), false);
		if (this.state !== 'run') { audio.scream(); this.flee(); }
	}
}

/** Looks like the target until you are close enough to argue about the shade. */
export class Mimic extends Actor {
	static async create(game, pos) {
		const a = new Mimic(game, pos, 0.62, 1.5);
		a.rig = await buildMachine({vermilion: true});
		a.object = a.rig.root;
		a.hp = 3;
		return a;
	}

	update(dt) {
		this.t += dt;
		this.face(Math.atan2(this.game.player.pos.x - this.pos.x, this.game.player.pos.z - this.pos.z), dt);
		this.place(this.object);
		animateMachine(this.rig, this.t, 0);
		if (flatDist(this.pos, this.game.player.pos) < 1.5) this.pop(true);
	}

	pop(trap, quiet = false) {
		if (this.dead) return;
		this.dead = true;
		const {game} = this;
		audio.burst();
		game.fx.emit(tmp.set(this.pos.x, 1, this.pos.z), {count: 40, color: 0xe8501c, speed: 7, size: 0.1});
		if (!quiet) { game.say(pickLine(TAUNTS.mimic)); game.think('mimic'); }
		if (trap && game.player.scale > 0.8) { game.hurtPlayer(12, this.pos); game.spawnChair(this.pos, true); }
		game.dropBeans(this.pos, 4);
	}

	damage(n) {
		this.hp -= n;
		this.rig.flash = 1;
		if (this.hp <= 0) { this.pop(false); this.game.streak(); }
	}
}

/** An office chair that has had enough. */
export class Chair extends Actor {
	static async create(game, pos, awake = false) {
		const a = new Chair(game, pos, 0.45, 1.05);
		a.object = new THREE.Group();
		a.model = normalise(await loadModel('chair'), 1);
		a.mats = ownMaterials(a.model);
		a.object.add(a.model);
		a.eyes = [-1, 1].map(s => {
			const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({color: 0xffc21a}));
			// The model faces -z, with its backrest at +z.
			e.position.set(s * 0.13, 0.82, 0.13);
			a.model.add(e);
			return e;
		});
		a.hp = 2;
		a.state = awake ? 'wake' : 'sit';
		a.wake = 0.7;
		a.cool = 0;
		a.push = new THREE.Vector3();
		return a;
	}

	update(dt) {
		this.t += dt;
		this.cool -= dt;
		this.speed = 0;
		const {game} = this;
		const p = game.player;
		const d = flatDist(this.pos, p.pos);
		let hop = 0;
		if (game.rooms?.chairsOff > 0 && this.state !== 'sit') this.state = 'sit';
		const awake = this.state !== 'sit';
		for (const e of this.eyes) e.visible = awake;
		if (this.state === 'sit') {
			if (d < 7.5 && p.scale > 0.8 && !(game.rooms?.chairsOff > 0) && game.world.canSee(tmp.set(this.pos.x, 0.9, this.pos.z).clone(), p.eye)) { this.state = 'wake'; audio.wake(); game.think('chair'); }
		} else if (this.state === 'wake') {
			this.wake -= dt;
			this.object.rotation.z = Math.sin(this.t * 50) * 0.12;
			if (this.wake < 0) { this.state = 'charge'; this.object.rotation.z = 0; }
		} else {
			const speed = game.mutator === 'disco' ? 1.5 + audio.pulse * 6 : 3.7;
			hop = game.mutator === 'disco' ? audio.pulse * 0.4 : Math.abs(Math.sin(this.t * 9)) * 0.08;
			if (game.world.nav) {
				if (d < 1.2) this.step(p.pos, speed, dt);
				else {
					if (!this.way || flatDist(this.way, this.pos) < 0.2) this.way = game.world.nav.next(game.playerField, this.pos.x, this.pos.z);
					if (this.way) this.step(this.way, speed, dt);
				}
				if (game.world.kickDoors(this.pos)) audio.door();
			} else this.step(p.pos, speed, dt);
			if (d < 0.85 && this.cool < 0 && Math.abs(p.pos.y - this.pos.y) < 0.95) {
				this.cool = 1.1;
				game.hurtPlayer(11, this.pos);
				this.push.set(this.pos.x - p.pos.x, 0, this.pos.z - p.pos.z).normalize().multiplyScalar(5);
			}
		}
		if (this.push.lengthSq() > 0.05) {
			const nx = this.pos.x + this.push.x * dt;
			const nz = this.pos.z + this.push.z * dt;
			if (!game.world.nav || game.world.nav.isOpen(nx, nz)) { this.pos.x = nx; this.pos.z = nz; }
			this.push.multiplyScalar(Math.exp(-5 * dt));
		}
		this.pos.y = damp(this.pos.y, hop, 20, dt);
		this.place(this.object);
		this.model.rotation.y = Math.PI + (this.state === 'charge' ? Math.sin(this.t * 6) * 0.5 : 0);
	}

	damage(n, dir) {
		this.hp -= n;
		if (this.state === 'sit') this.state = 'charge';
		if (dir) this.push.set(dir.x, 0, dir.z).normalize().multiplyScalar(6);
		if (this.hp > 0) return;
		this.dead = true;
		audio.burst();
		this.game.chairs++;
		this.game.streak();
		this.game.fx.emit(tmp.set(this.pos.x, 0.6, this.pos.z), {count: 22, color: 0x2f5cff, speed: 5, size: 0.08});
		this.game.dropBeans(this.pos, 3);
	}
}

/** An office printer with a grudge. It never moves, but it throws paper across the room. */
export class Printer extends Actor {
	constructor(game, pos) {
		super(game, pos, 0.5, 1.25);
		this.object = new THREE.Group();
		this.body = new THREE.Group();
		this.object.add(this.body);
		const grey = new THREE.MeshStandardMaterial({color: 0xcfc8bb, roughness: 0.6});
		const dark = new THREE.MeshStandardMaterial({color: 0x2b2624, roughness: 0.7});
		this.lamp = new THREE.MeshBasicMaterial({color: 0x3a5a40});
		const add = (mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); this.body.add(m); return m; };
		add(dark, 0.62, 0.5, 0.52, 0, 0.27, 0);
		for (const y of [0.16, 0.38]) add(grey, 0.54, 0.17, 0.02, 0, y, 0.265);
		add(grey, 0.72, 0.34, 0.6, 0, 0.7, 0);
		add(dark, 0.5, 0.07, 0.03, 0, 0.66, 0.3); // the mouth
		add(grey, 0.46, 0.02, 0.24, 0, 0.6, 0.4).rotation.x = 0.2;
		add(dark, 0.66, 0.07, 0.52, 0, 0.91, -0.02);
		add(this.lamp, 0.12, 0.05, 0.02, 0.25, 0.8, 0.31);
		this.eyes = [-1, 1].map(s => {
			const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshBasicMaterial({color: 0xffc21a}));
			e.position.set(s * 0.15, 1.0, 0.2);
			this.body.add(e);
			return e;
		});
		this.sheets = [];
		this.paper = new THREE.Group();
		game.world.group.add(this.paper);
		this.hp = 5;
		this.state = 'sit';
		this.wait = 0;
	}

	update(dt) {
		this.t += dt;
		this.wait -= dt;
		const {game} = this;
		const p = game.player;
		this.fly(dt);
		const d = flatDist(this.pos, p.pos);
		// Heavy: you walk around it, not through it.
		if (d < 0.72 && d > 0.01 && p.pos.y < 0.95) {
			p.pos.x = this.pos.x + ((p.pos.x - this.pos.x) / d) * 0.72;
			p.pos.z = this.pos.z + ((p.pos.z - this.pos.z) / d) * 0.72;
		}
		const off = game.rooms?.chairsOff > 0;
		const mouth = tmp.set(this.pos.x, 0.95, this.pos.z).clone();
		const sees = !off && d < 14 && p.scale > 0.8 && game.world.canSee(mouth, p.eye);
		if (off) this.state = 'sit';
		else if (this.state === 'sit' && sees && d < 11) { this.state = 'load'; this.wait = 1; audio.printer(); game.think('printer'); }
		else if (this.state === 'aim' && this.wait < 0) { this.state = sees ? 'load' : 'sit'; this.wait = 0.55; if (sees) audio.printer(); }
		else if (this.state === 'load' && this.wait < 0) { this.state = 'print'; this.left = 3; this.wait = 0; }
		else if (this.state === 'print' && this.wait < 0) {
			this.print(p);
			this.wait = 0.2;
			if (--this.left <= 0) { this.state = 'aim'; this.wait = 1.9; }
		}
		const awake = this.state !== 'sit';
		if (awake && this.state !== 'print') this.face(Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z), dt * 0.5);
		for (const e of this.eyes) e.visible = awake;
		// The lamp goes red before it fires.
		this.lamp.color.set(this.state === 'load' || this.state === 'print' ? 0xff2a1a : awake ? 0xffb347 : 0x3a5a40);
		this.flash = Math.max(0, (this.flash ?? 0) - dt * 6);
		this.body.rotation.z = this.state === 'load' ? Math.sin(this.t * 45) * 0.035 : 0;
		this.body.scale.set(1 + this.flash * 0.12, 1 - this.flash * 0.12, 1 + this.flash * 0.12);
		this.place(this.object);
	}

	print(p) {
		const from = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 0.45, 0.72, this.pos.z + Math.cos(this.yaw) * 0.45);
		const to = tmp.set(p.pos.x, p.pos.y + p.height * 0.6, p.pos.z).sub(from).normalize();
		to.x += (Math.random() - 0.5) * 0.12;
		to.z += (Math.random() - 0.5) * 0.12;
		const mesh = new THREE.Mesh(sheetGeo, sheetMat);
		mesh.position.copy(from);
		this.paper.add(mesh);
		this.sheets.push({mesh, vel: to.normalize().clone().multiplyScalar(8.5), life: 2.6});
		audio.sheet();
	}

	fly(dt) {
		const {game} = this;
		const p = game.player;
		this.sheets = this.sheets.filter(s => {
			const at = s.mesh.position;
			const len = s.vel.length() * dt;
			const wall = game.world.raycast(at, s.vel.clone().normalize(), len + 0.05);
			at.addScaledVector(s.vel, dt);
			s.mesh.rotation.y += dt * 11;
			s.life -= dt;
			const hit = flatDist(at, p.pos) < 0.42 && at.y > p.pos.y && at.y < p.pos.y + p.height && !p.diving;
			if (hit) game.hurtPlayer(8, this.pos);
			if (!hit && !wall && s.life > 0) return true;
			game.fx.emit(at, {count: 6, color: 0xffffff, speed: 2, size: 0.05});
			s.mesh.removeFromParent();
			return false;
		});
	}

	damage(n) {
		this.hp -= n;
		this.flash = 1;
		if (this.state === 'sit' && !(this.game.rooms?.chairsOff > 0)) { this.state = 'load'; this.wait = 0.6; }
		if (this.hp > 0 || this.dead) return;
		const {game} = this;
		this.dead = true;
		this.paper.removeFromParent();
		game.world.nav.reopen(this.cells);
		audio.burst();
		game.printers++;
		game.streak();
		game.fx.emit(tmp.set(this.pos.x, 0.8, this.pos.z), {count: 34, color: 0xffffff, speed: 5, size: 0.09, grav: 4, life: 1.1});
		game.dropBeans(this.pos, 4);
	}
}
