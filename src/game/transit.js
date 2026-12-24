import * as THREE from 'three';
import {animateMachine, buildMachine} from './actors.js';
import {audio} from './audio.js';
import {loadModel, normalise} from './models.js';
import {box, dark, panel, red, TOP} from './lift.js';
import {textTexture} from './plan.js';
import {CASE} from './text.js';
import {clamp} from './util.js';
import {makeBean, makeStars, World} from './world.js';

/** The space inside a moving lift: one cab, a shaft sliding past the door windows, and one odd stop. */
export class CabWorld extends World {
	constructor(lift) {
		super();
		this.lift = lift;
		this.cabs = [lift];
		this.lifts = [];
		this.ceiling = TOP;
		this.spawn = lift.origin.clone().setX(lift.origin.x + 1.1 * lift.side);
		this.spawnYaw = (Math.PI / 2) * lift.side;
		const c = document.createElement('canvas');
		c.width = 64;
		c.height = 256;
		const g = c.getContext('2d');
		g.fillStyle = '#2b211c'; g.fillRect(0, 0, 64, 256);
		g.fillStyle = '#4d4037'; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 64, 3);
		g.fillStyle = '#ffcf7a'; g.fillRect(0, 118, 64, 16);
		this.shaftTex = new THREE.CanvasTexture(c);
		this.shaftTex.wrapT = THREE.RepeatWrapping;
		this.shaftTex.colorSpace = THREE.SRGBColorSpace;
		this.shaft = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), new THREE.MeshBasicMaterial({map: this.shaftTex}));
		this.shaft.position.copy(lift.origin).add(new THREE.Vector3(-0.3 * lift.side, 1.5, 0));
		this.shaft.rotation.y = (Math.PI / 2) * lift.side;
		this.group.add(lift.group, this.shaft);
	}

	hasFloor() { return true; }

	/** Floor 4 is on a coffee break. The chairs would like some privacy. */
	async addBreakRoom() {
		const room = new THREE.Group();
		const wall = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 6.5), new THREE.MeshStandardMaterial({color: 0x8c4a3a, side: THREE.BackSide, roughness: 1}));
		wall.position.set(-3.12, 1.5, 0);
		room.add(wall);
		box(room, panel, 0.9, 0.06, 0.9, -3, 0.72, 0);
		box(room, dark, 0.1, 0.72, 0.1, -3, 0.36, 0);
		const cup = normalise(await loadModel('redcup'), 0.42);
		cup.position.set(-3, 0.75, 0);
		room.add(cup);
		this.breakers = [];
		for (let i = 0; i < 5; i++) {
			const a = (i / 5) * Math.PI * 2 + 0.3;
			const chair = new THREE.Group();
			const model = normalise(await loadModel('chair'), 1);
			model.rotation.y = Math.PI;
			chair.add(model);
			for (const s of [-1, 1]) {
				const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({color: 0xffc21a}));
				eye.position.set(s * 0.13, 0.82, -0.13);
				chair.add(eye);
			}
			chair.position.set(-3 + Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5);
			chair.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
			chair.userData.home = chair.rotation.y;
			this.breakers.push(chair);
			room.add(chair);
		}
		const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1), new THREE.MeshBasicMaterial({map: textTexture(['Floor 4', 'On a coffee break'], {w: 1024, h: 300, size: 130})}));
		sign.position.set(-6.05, 2.1, 0);
		sign.rotation.y = Math.PI / 2;
		room.add(sign);
		room.position.copy(this.lift.origin);
		room.rotation.y = this.lift.group.rotation.y;
		room.visible = false;
		this.breakRoom = room;
		this.group.add(room);
	}

	/** Everybody slowly turns to look at you. */
	stare(k) {
		for (const c of this.breakers ?? []) {
			const you = Math.atan2(1.5 - c.position.x, -c.position.z);
			const diff = Math.atan2(Math.sin(you - c.userData.home), Math.cos(you - c.userData.home));
			c.rotation.y = c.userData.home + diff * clamp(k, 0, 1);
		}
	}
}

/** Lift ride from one floor to the next. The next floor loads behind the closed doors. */
export class Ride {
	constructor(game, lift, next, index) {
		Object.assign(this, {game, lift, next, index, phase: 'close', t: 0, rest: true});
		lift.target = 0;
		this.from = game.level.id;
		this.to = next === 4 ? 8 : game.levels[next].id;
		this.floor = this.from;
		this.slip = 0;
		game.goal('Going up');
		audio.lift();
	}

	depart() {
		const {game, lift} = this;
		game.clearLevel({keep: lift});
		this.cab = new CabWorld(lift);
		game.enterInterlude(this.cab, 'ride');
		lift.setScreen(CASE.lift[this.next][0]);
		if (this.from < 4 && this.to > 4) this.cab.addBreakRoom().catch(() => {});
		this.job = game.build(this.next).then(w => { this.world = w; this.drawn = 0; }).catch(err => game.stuck(err));
		game.hush();
		game.narrate(CASE.lift[this.next][1]);
		if (this.index === 3) { game.player.caffeine += 25; game.banner('Goods lift', 'The coffee sacks smell of 25 mg of caffeine'); }
		this.phase = 'move';
		this.t = 0;
	}

	update(dt) {
		const {game, lift} = this;
		const calm = game.player.calm ? 0.2 : 1;
		this.t += dt;
		game.lamp(lift.origin.x + 1.15 * lift.side, 2.2, lift.origin.z, 5);
		if (this.phase === 'close') {
			if (lift.open < 0.01) this.depart();
			return;
		}
		if (this.phase === 'move') {
			const wild = this.to === 8;
			// Slow enough for the narration, and for the stairs to be worth the bruises.
			const rate = wild ? 0.13 : this.to - this.from === 1 ? 0.17 : 0.5;
			this.floor = Math.min(this.floor + dt * rate * clamp(this.t * 1.5, 0.15, 1), this.to);
			const near = clamp((this.to - this.floor) * 3, 0.12, 1);
			this.slip = (this.slip + dt * (wild ? 1 + this.t : 0.9) * near) % 1;
			this.cab.shaftTex.offset.y = this.slip;
			lift.setSign(!wild ? String(Math.floor(this.floor)) : this.t < 1.5 ? '7' : this.t < 5.5 ? pickSign(this.t) : '∞');
			if (wild) {
				game.shake(clamp(this.t * 0.05, 0, 0.3));
				game.cabLight.intensity = 5 - calm * (Math.sin(this.t * 31) > 0.75 ? 3.4 : 0);
				if (this.t > 4.5 && !this.stars) { this.stars = makeStars(60, 700); this.stars.position.copy(lift.origin); this.cab.group.add(this.stars); this.cab.shaft.visible = false; }
				if (this.stars) this.stars.position.y -= dt * 30 * calm;
			}
			if (this.world && this.drawn < 1 && this.world.plan) {
				this.drawn = Math.min(1, this.drawn + dt * 0.9);
				lift.setScreen(`Floor ${this.to}`, this.world, this.drawn);
			}
			if (wild && !this.warned && this.t > 4.5) { this.warned = true; lift.setScreen('Not on the plan'); }
			if (this.cab.breakRoom && !this.stopped && this.floor >= 4) {
				this.stopped = true;
				this.phase = 'visit';
				this.t = 0;
				this.cab.shaft.visible = false;
				this.cab.breakRoom.visible = true;
				lift.target = 1;
				this.barrier = true;
				audio.ding();
				game.hush();
				game.narrate(CASE.breakRoom);
			} else if (this.floor >= this.to && this.world && (this.drawn >= 1 || wild)) this.arrive();
			return;
		}
		if (this.phase === 'visit') {
			// The doors open, but you are not invited: stay in the cab.
			const p = game.player;
			p.pos.x = lift.origin.x + Math.max(lift.depth(p.pos.x), 0.4) * lift.side;
			this.cab.stare(this.t * 1.2 - 0.8);
			if (this.t > 2.6) lift.target = 0;
			if (this.t > 2.6 && lift.open < 0.01) {
				this.cab.breakRoom.visible = false;
				this.cab.shaft.visible = true;
				this.phase = 'move';
				this.t = 1;
			}
			return;
		}
		if (this.phase === 'open' && (this.to !== 8 || !this.lift.contains(game.player.pos, -0.5))) {
			game.endInterlude();
		}
	}

	/** Swaps the building around the cab while the doors are shut, then opens them. */
	arrive() {
		this.phase = 'swap';
		const {game, world} = this;
		const old = this.lift;
		const index = this.index % world.cabs.length;
		const lift = world.cabs[index];
		lift.setSign(old.signText);
		lift.setScreen(this.to === 8 ? 'Not on the plan' : `Floor ${this.to}`, world);
		// The boss floor has one lift, which may face the other way: then the player turns with the cab.
		const turn = old.side * lift.side;
		const pos = game.player.pos.clone().sub(old.origin).multiply(new THREE.Vector3(turn, 1, turn)).add(lift.origin);
		game.arrive(this.next, world, {pos, yaw: game.player.yaw + (turn < 0 ? Math.PI : 0)}).then(ok => {
			if (!ok) return;
			this.lift = lift;
			lift.target = 1;
			audio.ding();
			this.phase = 'open';
		}).catch(err => game.stuck(err));
	}
}

const pickSign = t => ['8', '9', '42', '99', '404', '-1'][Math.floor(t * 9) % 6];

// ---------------------------------------------------------------- stairwells D and E

const RISE = 3.6;
const RUN = 3.6;
const END = 1.8; // flights span x = -END..END
const LAND = 2.4;
const LANE = 1.3;

/** A stairwell from the floor plans: two flights and a half landing per storey. */
export class StairWorld extends World {
	constructor(storeys, names) {
		super();
		this.storeys = storeys;
		this.cabs = [];
		this.lifts = [];
		this.ceiling = storeys * RISE + 3.2;
		this.spawn = new THREE.Vector3(3.4, 0, 1.3);
		this.spawnYaw = Math.PI / 2;
		const solids = new THREE.Group();
		const concrete = new THREE.MeshStandardMaterial({color: 0x9c9088, roughness: 0.95});
		const wallMat = new THREE.MeshStandardMaterial({color: 0xb9a48c, roughness: 1, side: THREE.DoubleSide});
		const top = this.ceiling;
		const W = END + LAND;
		for (const s of [-1, 1]) {
			box(solids, wallMat, 0.2, top, 5.4, s * (W + 0.1), top / 2, 0);
			box(solids, wallMat, W * 2 + 0.4, top, 0.2, 0, top / 2, s * 2.6);
		}
		const ghosts = new THREE.Group();
		const steps = [];
		const slope = Math.atan2(RISE / 2, RUN);
		const len = Math.hypot(RUN, RISE / 2);
		const rail = box(ghosts, concrete, END * 2, top, 0.14, 0, top / 2, 0);
		rail.visible = false;
		const path = [[3.2, 0, LANE]];
		for (let k = 0; k < storeys; k++) {
			const y = k * RISE;
			for (const [side, base] of [[1, y], [-1, y + RISE / 2]]) {
				// The collider is a smooth ramp; the steps you see are drawn on top of it.
				const ramp = box(ghosts, concrete, len, 0.16, 2.4, 0, base + RISE / 4 - 0.09, side * LANE);
				ramp.rotation.z = -side * slope;
				for (let i = 0; i < 12; i++) steps.push([side * (END - (i + 0.5) * (RUN / 12)), base + (i + 0.5) * (RISE / 24) - 0.06, side * LANE]);
			}
			box(solids, concrete, LAND, 0.16, 5, -(END + LAND / 2), y + RISE / 2 - 0.08, 0);
			box(solids, concrete, LAND, 0.16, 5, END + LAND / 2, y + RISE - 0.08, 0);
			path.push([END, y, LANE], [-END, y + RISE / 2, LANE], [-3.2, y + RISE / 2, LANE], [-3.2, y + RISE / 2, -LANE], [-END, y + RISE / 2, -LANE], [END, y + RISE, -LANE], [3.2, y + RISE, -LANE], [3.2, y + RISE, LANE]);
		}
		box(this.group, concrete, W * 2, 0.1, 5.2, 0, -0.06, 0); // the bottom of the stairwell
		const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(RUN / 12 + 0.02, 0.2, 2.4), concrete, steps.length);
		steps.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(...p)));
		const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 1, 0.04), red, storeys * 26);
		let n = 0;
		for (let k = 0; k < storeys; k++) for (const side of [1, -1]) for (let i = 0; i < 13; i++) {
			const f = i / 12;
			bars.setMatrixAt(n++, new THREE.Matrix4().setPosition(side * (END - f * RUN), k * RISE + (side < 0 ? RISE / 2 : 0) + f * (RISE / 2) + 0.5, side * 0.06));
		}
		this.group.add(solids, ghosts, mesh, bars);
		ghosts.visible = false;
		names.forEach((name, k) => {
			const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({map: textTexture([name], {size: 170, color: '#c91d1b'}), transparent: true}));
			m.position.set(W - 0.02, k * RISE + 1.7, 0);
			m.rotation.y = -Math.PI / 2;
			this.group.add(m);
		});
		const exit = box(this.group, new THREE.MeshBasicMaterial({color: 0x4dff88}), 0.06, 2.1, 1.1, W - 0.03, storeys * RISE + 1.05, LANE);
		exit.name = 'exit';
		this.setColliders([solids, ghosts]);
		this.path = path.map(p => new THREE.Vector3(...p));
		this.lengths = [0];
		for (let i = 1; i < path.length; i++) this.lengths.push(this.lengths[i - 1] + this.path[i].distanceTo(this.path[i - 1]));
	}

	get length() { return this.lengths.at(-1); }

	/** Point on the walking line, `s` metres from the bottom. */
	at(s, out = new THREE.Vector3()) {
		const d = clamp(s, 0, this.length);
		let i = 1;
		while (i < this.lengths.length - 1 && this.lengths[i] < d) i++;
		return out.lerpVectors(this.path[i - 1], this.path[i], (d - this.lengths[i - 1]) / (this.lengths[i] - this.lengths[i - 1]));
	}

	/** How far along the walking line a position is. */
	along(p) {
		let best = Infinity;
		let s = 0;
		const line = new THREE.Line3();
		const c = new THREE.Vector3();
		for (let i = 1; i < this.path.length; i++) {
			line.set(this.path[i - 1], this.path[i]);
			line.closestPointToPoint(p, true, c);
			const d = Math.hypot(c.x - p.x, (c.y - p.y) * 2.5, c.z - p.z);
			if (d < best) { best = d; s = this.lengths[i - 1] + c.distanceTo(this.path[i - 1]); }
		}
		return s;
	}

	hasFloor(x, z) { return Math.abs(x) < END + LAND && Math.abs(z) < 2.5; }
}

/** A coffee bean the size of a beach ball, coming down the stairs. */
class Roller {
	constructor(game, world, s) {
		Object.assign(this, {game, world, s, lane: (Math.random() - 0.5) * 1.3, pos: new THREE.Vector3(), dead: false, hp: 1, speed: 4.6 + Math.random() * 1.6, t: 0});
		this.object = new THREE.Group();
		this.bean = makeBean(0.46);
		this.bean.traverse(o => { if (o.isMesh) { o.material.emissive = new THREE.Color(0x7a2c08); o.material.emissiveIntensity = 0.7; } });
		this.object.add(this.bean);
	}

	hitTest(from, to) {
		return new THREE.Line3(from, to).closestPointToPoint(this.pos, true, new THREE.Vector3()).distanceTo(this.pos) < 0.62;
	}

	update(dt) {
		this.t += dt;
		this.s -= this.speed * dt;
		if (this.s <= 0) { this.dead = true; return; }
		this.world.at(this.s, this.pos);
		this.pos.z += Math.abs(this.pos.x) < 2.6 ? this.lane * 0.8 : 0;
		this.pos.y += 0.4 + Math.abs(Math.sin(this.t * 7)) * 0.16;
		this.object.position.copy(this.pos);
		this.bean.rotation.z += dt * 9 * (this.pos.z > 0 ? -1 : 1);
		const p = this.game.player;
		if (Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z) < 0.68 && Math.abs(this.pos.y - 0.4 - p.pos.y) < 0.6) {
			this.game.hurtPlayer(9, this.pos);
			this.burst(0);
		}
	}

	burst(beans) {
		this.dead = true;
		audio.burst();
		this.game.fx.emit(this.pos, {count: 18, color: 0x8a4a1c, speed: 5, size: 0.09});
		if (beans) this.game.dropBeans(this.pos, beans, Math.max(0, this.pos.y - 0.4));
	}

	damage() { this.burst(2); this.game.beansBurst++; }
}

/** Taking the stairs: quicker than the lift, and the machine throws things at you. */
export class Climb {
	constructor(game, next, well = 'D') {
		Object.assign(this, {game, next, well, phase: 'fade', t: 0});
		this.to = next === 4 ? 8 : game.levels[next].id;
		this.from = game.level.id;
		game.fade(true);
		audio.door();
	}

	start() {
		const {game} = this;
		const storeys = this.to === 8 ? 3 : Math.max(2, this.to - this.from);
		const names = Array.from({length: storeys + 1}, (_, i) => (i === storeys ? (this.to === 8 ? '∞' : String(this.to)) : i === 0 ? String(this.from) : this.to === 8 ? `7${'½'.repeat(i)}` : this.to - this.from > 1 ? String(this.from + i) : `${this.from}½`));
		game.clearLevel();
		const world = new StairWorld(storeys, names);
		this.world = world;
		game.enterInterlude(world, 'stairs');
		game.player.teleport(world.spawn, world.spawnYaw);
		buildMachine().then(rig => {
			if (game.interlude !== this) return;
			this.rig = rig;
			world.group.add(rig.root);
		});
		game.build(this.next).then(w => { this.ready = w; }).catch(err => game.stuck(err));
		game.goal('Climb. Jump or shoot the beans');
		game.banner(`Stairwell ${this.well}`, 'Shoot the beans or jump them');
		game.hush();
		game.narrate(this.well === 'E' ? CASE.stairsE : CASE.stairs);
		game.fade(false);
		this.phase = 'climb';
		this.t = 0;
		this.timer = 1;
	}

	update(dt) {
		const {game, world} = this;
		this.t += dt;
		if (this.phase === 'fade') { if (this.t > 0.45) this.start(); return; }
		if (this.phase !== 'climb') return;
		const p = game.player;
		const s = this.s = world.along(p.pos);
		game.lamp(p.pos.x * 0.5, p.pos.y + 2.4, p.pos.z, 7);
		const lead = Math.min(world.length, s + 9);
		if (this.rig) {
			const {root} = this.rig;
			this.leadNow = Math.max(this.leadNow ?? 0, Math.min(lead, (this.leadNow ?? s + 6) + dt * 8));
			const a = world.at(this.leadNow, root.position);
			const b = world.at(this.leadNow - 0.6);
			// It runs backwards, to keep an eye on you.
			root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
			animateMachine(this.rig, this.t, this.leadNow < world.length ? 5 : 0);
			root.visible = this.leadNow < world.length - 0.5 || s < world.length - 5;
		}
		this.timer -= dt;
		if (this.timer < 0 && s < world.length - 4 && !game.asleep) {
			this.timer = (this.to === 8 ? 0.95 : 1.25) * (this.well === 'E' ? 1.4 : 1); // E is further from the lifts, but quieter
			const r = new Roller(game, world, Math.min(world.length, s + 13));
			game.actors.push(r);
			game.scene.add(r.object);
			audio.roll();
		}
		if (this.ready && p.pos.y > world.storeys * RISE - 0.3 && p.pos.x > 2.3) {
			this.phase = 'leave';
			game.fade(true);
			const token = game.token;
			setTimeout(async () => {
				if (token !== game.token) return;
				const w = this.ready;
				try {
					const from = w.stairs?.find(o => o.id === this.well) ?? w.spawn; // out of the same stairwell
					const yaw = from.yaw ?? w.spawnYaw;
					game.clearLevel();
					if (await game.arrive(this.next, w, {pos: new THREE.Vector3(from.x, 0, from.z), yaw})) {
						if (w.radius) for (const c of w.cabs) { c.gone = true; c.group.visible = false; }
						game.endInterlude();
						game.fade(false);
					}
				} catch (err) { game.stuck(err); }
			}, 420);
		}
	}
}
