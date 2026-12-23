import * as THREE from 'three';
import {Chair, Mimic} from './actors.js';
import {audio} from './audio.js';
import {loadModel, normalise} from './models.js';
import {KIND_COLORS, textTexture} from './plan.js';
import {CASE, CLUES, ROOMS} from './text.js';
import {COLORS, damp, flatDist, makeRng} from './util.js';

const PROPS = {
	power: g => { part(g, [0.34, 0.5, 0.14], 0x4a4540, 0); part(g, [0.06, 0.26, 0.08], COLORS.red, 0.12, 0.1).rotation.x = 0.6; },
	servers: g => { for (let i = 0; i < 4; i++) { part(g, [0.42, 0.13, 0.3], 0x1f2326, -0.24 + i * 0.16); part(g, [0.05, 0.04, 0.02], 0x7fd4ff, -0.24 + i * 0.16, 0.16, true); } },
	cameras: g => { part(g, [0.5, 0.34, 0.05], 0x1f1a18, 0.04); part(g, [0.44, 0.28, 0.02], 0xc79bff, 0.04, 0.03, true); part(g, [0.08, 0.2, 0.06], 0x1f1a18, -0.2); },
	vr: g => { part(g, [0.4, 0.22, 0.2], 0xf1ede6, 0); part(g, [0.34, 0.14, 0.02], 0xff8fd0, 0, 0.11, true); part(g, [0.42, 0.05, 0.4], 0x35302d, 0, -0.2); },
	pantry: g => { part(g, [0.4, 0.5, 0.3], COLORS.red, 0.04); part(g, [0.28, 0.2, 0.05], 0x1b0f0a, -0.02, 0.15); part(g, [0.06, 0.12, 0.08], 0xffb347, 0.04, 0.17, true); },
	rest: g => { part(g, [0.8, 0.12, 0.4], 0x9fb8ff, -0.1); part(g, [0.2, 0.1, 0.34], 0xf6e7cf, 0.01).position.x = -0.28; },
	vent: g => { part(g, [0.5, 0.5, 0.1], 0x3a4043, 0); for (let i = 0; i < 4; i++) { const b = part(g, [0.44, 0.09, 0.03], 0xb7d94c, 0, 0.08, true); b.rotation.z = i * 0.785; } },
	mop: g => { part(g, [0.3, 0.26, 0.3], 0x8fd3bd, -0.14); part(g, [0.04, 0.8, 0.04], 0xb98a55, 0.2).rotation.z = 0.25; },
	iot: g => { part(g, [0.28, 0.28, 0.28], 0x6fdc8c, 0); part(g, [0.1, 0.1, 0.02], 0xffffff, 0.02, 0.15, true); },
};

function part(g, size, color, y, z = 0, glow = false) {
	const m = new THREE.Mesh(new THREE.BoxGeometry(...size), glow ? new THREE.MeshBasicMaterial({color}) : new THREE.MeshStandardMaterial({color, roughness: 0.6, emissive: color, emissiveIntensity: 0.18}));
	m.position.set(0, y, z);
	g.add(m);
	return m;
}

const wireMat = new THREE.MeshBasicMaterial({color: 0xff8fd0, wireframe: true, transparent: true, opacity: 0.45});

/** Everything on a floor that knows which room it is in: numbers, special rooms, the delivery, and their effects. */
export class Rooms {
	constructor(game, world, rng) {
		Object.assign(this, {game, world, rooms: world.rooms, here: null, cams: 0, chairsOff: 0, power: 0, xray: 0, ally: 0, tick: 0, t: 0});
		this.visited = new Set();
		this.group = new THREE.Group();
		this.textures = [];
		const {nav, spawn} = world;
		const home = nav.field(spawn.x, spawn.z);
		for (const r of this.rooms) {
			// Room numbers are painted on the floor, readable for somebody walking in.
			let at = r.spot;
			for (let i = 0; i < 3; i++) at = nav.next(home, at.x, at.z) ?? at;
			const m = this.plane(textTexture([r.no, r.name], {size: 130}), 1.9, 0.95, 0.5);
			m.rotation.set(-Math.PI / 2, Math.atan2(at.x - r.spot.x, at.z - r.spot.z), 0, 'YXZ');
			m.position.set(r.spot.x, 0.014, r.spot.z);
		}
		this.props = this.rooms.filter(r => PROPS[r.kind]).map(room => {
			const object = new THREE.Group();
			const body = new THREE.Group();
			PROPS[room.kind](body);
			body.position.y = 0.95;
			const color = KIND_COLORS[room.kind];
			const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 0.55, 14), new THREE.MeshStandardMaterial({color: 0x3a2a22, roughness: 0.7}));
			stand.position.y = 0.275;
			const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.7, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.8}));
			ring.position.y = 0.025;
			object.add(body, stand, ring, this.sign(ROOMS[room.kind].name, color, 1.75));
			object.position.set(room.spot.x, 0, room.spot.z);
			this.group.add(object);
			return {room, object, body, ring, used: false};
		});
		const far = this.rooms.filter(r => r.kind === 'plain' && nav.distance(home, r.spot.x, r.spot.z) > 14);
		if (far.length) {
			this.order = rng.pick(far);
			this.table = new THREE.Group();
			const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.8, 20, 1, true), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false}));
			beam.position.y = 1.4;
			this.table.add(beam, this.sign('Deliver here', '#ffffff', 1.9));
			this.table.position.set(this.order.spot.x, 0, this.order.spot.z);
			this.group.add(this.table);
		}
		this.hideClues(home);
		// Shows the machine through walls.
		this.marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({color: 0xff3b22, depthTest: false, transparent: true, opacity: 0.85, fog: false, wireframe: true}));
		this.marker.renderOrder = 50;
		this.marker.visible = false;
		this.group.add(this.marker);
		world.group.add(this.group);
	}

	/** Three pieces of evidence in three rooms, well apart. They have their own dice, so they do not move anything else. */
	hideClues(home) {
		const rng = makeRng(`${this.game.seed}/${this.game.level.id}/clues`);
		const {nav} = this.world;
		this.clues = [];
		const rooms = rng.shuffle(this.rooms.filter(r => r !== this.order && !PROPS[r.kind] && r.kind !== 'stairs' && r.kind !== 'store' && nav.distance(home, r.spot.x, r.spot.z) > 8));
		for (const apart of [22, 10, 0]) for (const r of rooms) {
			if (this.clues.length === 3) return;
			if (this.clues.some(c => c.room === r || flatDist(c, r.spot) < apart)) continue;
			const object = new THREE.Group();
			const bag = new THREE.Group();
			bag.position.y = 1;
			bag.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.05), new THREE.MeshBasicMaterial({color: 0xfff3b0, transparent: true, opacity: 0.5})));
			part(bag, [0.36, 0.07, 0.07], COLORS.red, 0.2);
			part(bag, [0.16, 0.2, 0.03], 0x3a2418, -0.05);
			const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.8, 16, 1, true), new THREE.MeshBasicMaterial({color: 0xfff3b0, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false}));
			beam.position.y = 1.4;
			object.add(bag, beam, this.sign('Clue', '#fff3b0', 1.6));
			object.position.set(r.spot.x, 0, r.spot.z);
			this.group.add(object);
			this.clues.push({room: r, x: r.spot.x, z: r.spot.z, object, bag});
		}
	}

	collect(clue) {
		const {game} = this;
		this.clues = this.clues.filter(c => c !== clue);
		clue.object.visible = false;
		const [name, line] = CLUES[game.levelIndex][2 - this.clues.length] ?? CLUES[game.levelIndex][2];
		game.clues++;
		game.player.caffeine += 10;
		audio.clue();
		game.hush();
		game.narrate(line);
		if (!this.clues.length) this.cams = Math.max(this.cams, 25);
		game.banner(name, this.clues.length ? `Clue ${game.clues} of 12. ${this.clues.length} more on this floor` : game.cleared ? 'That was the last clue on this floor' : 'The last clue on this floor. You can see the machine for 25 seconds');
		if (game.clues === 12) game.narrate(CASE.solved);
		game.fx.emit(new THREE.Vector3(clue.x, 1, clue.z), {count: 20, color: 0xfff3b0, speed: 3});
	}

	plane(tex, w, h, opacity) {
		this.textures.push(tex);
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3}));
		this.group.add(m);
		return m;
	}

	sign(text, color, y) {
		const tex = textTexture([text], {w: 640, h: 120, size: 62, color: '#1b0f0a', back: color});
		this.textures.push(tex);
		const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex}));
		s.scale.set(1.5, 0.28, 1);
		s.position.y = y;
		return s;
	}

	get seesMachine() { return this.cams > 0 || this.xray > 0; }

	update(dt) {
		const {game} = this;
		const p = game.player;
		this.t += dt;
		for (const k of ['cams', 'chairsOff', 'power', 'ally']) this[k] = Math.max(0, this[k] - dt);
		if (this.xray > 0 && (this.xray -= dt) <= 0) this.wire(false);
		for (const a of this.props) {
			if (a.used) continue;
			a.body.rotation.y = this.t * 0.9;
			if (p.pos.y < 1.2 && flatDist(a.object.position, p.pos) < 1) this.use(a);
		}
		for (const c of this.clues) {
			c.bag.rotation.y = this.t * 1.3;
			if (flatDist(c, p.pos) < 1.1 && p.pos.y < 1.4) this.collect(c);
		}
		if (this.order && !this.delivered && flatDist(this.order.spot, p.pos) < 1.1) this.deliver();
		const m = game.machine;
		this.marker.visible = this.seesMachine && !!m && !m.dead;
		if (this.marker.visible) { this.marker.position.set(m.pos.x, 1.2, m.pos.z); this.marker.rotation.y = this.t * 2; }
		if (this.drone) this.fly(dt);
		this.tick -= dt;
		if (this.tick > 0) return;
		this.tick = 0.2;
		if (flatDist(this.world.lifts[3], p.pos) < 3) game.think('lift4');
		const {scene} = this.world.dressing;
		if (scene && flatDist(scene, p.pos) < 2.6) game.think('scene2');
		this.here = this.rooms.find(r => r.has(p.pos.x, p.pos.z)) ?? null;
		if (!this.here || this.visited.has(this.here.no)) return;
		this.visited.add(this.here.no);
		game.roomsSeen++;
		if (this.here.kind === 'wc') game.think('wc');
		if (this.here.kind === 'roof') game.think('roof');
	}

	deliver() {
		const {game} = this;
		this.delivered = true;
		this.table.visible = false;
		game.time = Math.max(0, game.time - 10);
		game.player.caffeine += 20;
		game.orders++;
		audio.power();
		game.banner('Delivered', '10 seconds off the clock, and a tip in caffeine');
		game.think('delivered');
		game.fx.emit(new THREE.Vector3(this.order.spot.x, 1, this.order.spot.z), {count: 24, color: COLORS.cream, speed: 4});
	}

	use(a) {
		const {game} = this;
		const {kind} = a.room;
		a.used = true;
		a.ring.visible = false;
		a.body.rotation.y = 0;
		a.object.children.at(-1).visible = false;
		audio.power();
		game.banner(ROOMS[kind].name, kind === 'power' && game.mutator === 'blackout' ? 'The lights are back on' : ROOMS[kind].tip);
		game.hush();
		game.narrate(ROOMS[kind].line);
		if (kind === 'power') {
			if (game.mutator === 'blackout') {
				game.ambient.intensity = 1.7;
				this.world.dressing.lights(true);
				if (game.scene.fog) game.scene.fog.density = 0.018;
			} else this.power = 6;
		}
		if (kind === 'servers') this.chairsOff = 15;
		if (kind === 'cameras') this.cams = 25;
		if (kind === 'vr') { this.xray = 12; this.wire(true); }
		if (kind === 'pantry') game.player.caffeine += 45;
		if (kind === 'rest') { game.player.caffeine = Math.max(game.player.caffeine, 125); game.time += 5; }
		if (kind === 'mop') for (const m of game.actors) if (m instanceof Mimic) m.pop(false, true);
		if (kind === 'iot') this.hire();
		if (kind === 'vent') this.blow();
	}

	/** Every chair on the floor goes at once, so they share one bang and leave no beans. */
	blow() {
		const {game} = this;
		for (const c of game.actors) {
			if (!(c instanceof Chair) || c.dead) continue;
			c.dead = true;
			game.chairs++;
			game.fx.emit(new THREE.Vector3(c.pos.x, 0.6, c.pos.z), {count: 8, color: 0x2f5cff, speed: 6, size: 0.08});
		}
		audio.burst();
	}

	/** The VR lab turns the building into a wireframe. Unlit lines: lit ones have no normals, and render as NaN. */
	wire(on) {
		if (on) {
			this.wired = new Map();
			for (const child of this.world.group.children) {
				if (child === this.group || this.world.cabs.some(c => c.group === child)) continue;
				child.traverse(o => { if (o.isMesh) { this.wired.set(o, o.material); o.material = wireMat; } });
			}
			return;
		}
		for (const [mesh, material] of this.wired ?? []) mesh.material = material;
		this.wired = null;
	}

	async hire() {
		this.ally = 25;
		if (this.drone) return;
		const mug = normalise(await loadModel('redcup'), 0.3);
		if (this.gone) return;
		this.drone = new THREE.Group();
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), new THREE.MeshBasicMaterial({color: 0x6fdc8c}));
		eye.position.set(0, 0.16, 0.13);
		this.drone.add(mug, eye);
		this.drone.position.copy(this.game.player.pos).setY(1.6);
		this.group.add(this.drone);
		this.reload = 0.5;
	}

	fly(dt) {
		const {game, drone} = this;
		const p = game.player;
		drone.visible = this.ally > 0;
		if (!drone.visible) return;
		const x = p.pos.x - Math.cos(p.yaw) * 0.75 - Math.sin(p.yaw) * 0.6;
		const z = p.pos.z + Math.sin(p.yaw) * 0.75 - Math.cos(p.yaw) * 0.6;
		drone.position.set(damp(drone.position.x, x, 6, dt), damp(drone.position.y, p.pos.y + 1.45 + Math.sin(this.t * 3) * 0.08, 6, dt), damp(drone.position.z, z, 6, dt));
		this.reload -= dt;
		if (this.reload > 0) return;
		this.reload = 0.45;
		const foe = game.actors.filter(a => !a.dead && ((a instanceof Chair && a.state !== 'sit') || (a === game.machine && a.state === 'run')) && flatDist(a.pos, p.pos) < 11)
			.sort((a, b) => flatDist(a.pos, p.pos) - flatDist(b.pos, p.pos))[0];
		if (!foe) return;
		const to = foe.pos.clone().setY(foe.pos.y + 0.7);
		if (!game.world.canSee(drone.position, to)) return;
		drone.lookAt(to);
		game.launch(drone.position, to.sub(drone.position).normalize(), 1);
	}

	dispose() {
		this.gone = true;
		if (this.wired) this.wire(false);
		for (const t of this.textures) t.dispose();
	}
}
