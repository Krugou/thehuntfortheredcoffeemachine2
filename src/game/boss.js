import * as THREE from 'three';
import {animateMachine, buildMachine} from './actors.js';
import {audio} from './audio.js';
import {TAUNTS} from './text.js';
import {COLORS, flatDist} from './util.js';
import {makeBean} from './world.js';

const SCALE = 6.5;
const pickLine = list => list[Math.floor(Math.random() * list.length)];
const tmp = new THREE.Vector3();

/** The machine, 9 metres tall, on a saucer in space. */
export class Boss {
	static async create(game) {
		const b = new Boss();
		b.game = game;
		b.rig = await buildMachine();
		b.object = b.rig.root;
		b.object.scale.setScalar(SCALE);
		b.pos = new THREE.Vector3(0, 0, 0);
		b.hp = b.max = 320;
		b.t = 0;
		b.yaw = Math.PI / 2; // facing the lift
		b.object.rotation.y = b.yaw;
		b.timer = 3.5;
		b.last = null;
		b.beans = [];
		b.waves = [];
		b.beams = [];
		b.group = new THREE.Group();
		b.group.add(b.object);
		b.light = new THREE.PointLight(0xff4020, 160, 45, 1.5);
		b.light.position.set(0, 12, 0);
		b.sun = new THREE.DirectionalLight(0xffe2c4, 2.6);
		b.sun.position.set(12, 18, 20);
		b.group.add(b.light, b.sun);
		b.beanProto = makeBean(0.45);
		b.beanProto.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xff5a1c); o.material.emissiveIntensity = 0.55; } });
		return b;
	}

	get phase() { return this.hp > this.max * 0.66 ? 1 : this.hp > this.max * 0.33 ? 2 : 3; }

	hitTest(from, to) {
		const line = new THREE.Line3(from, to);
		const p = line.closestPointToPoint(tmp.set(0, 5.5, 0), true, new THREE.Vector3());
		this.crit = false;
		for (const {eye} of this.rig.eyes) {
			const e = eye.getWorldPosition(new THREE.Vector3());
			if (line.closestPointToPoint(e, true, new THREE.Vector3()).distanceTo(e) < 1.15) { this.crit = true; return true; }
		}
		return Math.hypot(p.x, p.z) < 2.9 && p.y > 0 && p.y < 10;
	}

	damage(n) {
		const before = this.phase;
		this.hp = Math.max(0, this.hp - n * (this.crit ? 2 : 1));
		this.rig.flash = 0.4;
		if (this.hp <= 0) { this.dead = true; this.clear(); this.game.bossDown(); return; }
		if (this.phase !== before) {
			audio.scream();
			this.game.say(pickLine(TAUNTS.bossHurt));
			this.game.banner(this.phase === 2 ? 'Second pour' : 'Final extraction', this.phase === 2 ? 'Twin steam jets' : 'The saucer is losing gravity');
			this.game.gravityScale = this.phase === 3 ? 0.45 : 1;
			this.timer = 1.5;
		}
	}

	clear() {
		for (const o of [...this.beans, ...this.waves, ...this.beams]) o.mesh.removeFromParent();
		this.beans = [];
		this.waves = [];
		this.beams = [];
	}

	attack() {
		const options = ['beans', 'wave', 'steam', 'chairs'].filter(a => a !== this.last && !(a === 'chairs' && this.game.actors.length > 5));
		this.last = options[Math.floor(Math.random() * options.length)];
		const p = this.game.player.pos;
		const phase = this.phase;
		if (this.last === 'beans') {
			this.volley = 3 + phase * 2;
			this.volleyTimer = 0;
			this.timer = 3.6 - phase * 0.5;
		} else if (this.last === 'wave') {
			this.pendingWaves = phase;
			this.waveTimer = 0.55;
			this.timer = 2.6 + phase * 0.7;
		} else if (this.last === 'steam') {
			const toPlayer = Math.atan2(p.x, p.z);
			const dir = Math.random() < 0.5 ? 1 : -1;
			for (let i = 0; i < (phase === 1 ? 1 : 2); i++) {
				const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.35, 26, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 13), new THREE.MeshBasicMaterial({color: 0xfff1df, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false}));
				mesh.position.y = 0.75;
				this.group.add(mesh);
				this.beams.push({mesh, a: toPlayer - dir * 1.1 + i * Math.PI, dir, life: 4.4, warm: 0.9});
			}
			audio.hiss(3500, 4.5, {gain: 0.12});
			this.timer = 5.2;
		} else {
			for (let i = 0; i < 1 + phase; i++) {
				const a = Math.random() * 6.28;
				this.game.spawnChair({x: Math.cos(a) * 8, z: Math.sin(a) * 8}, true);
			}
			this.timer = 3.2;
		}
	}

	update(dt) {
		const {game} = this;
		const p = game.player;
		this.t += dt;
		const want = Math.atan2(p.pos.x, p.pos.z);
		this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * 2.5);
		this.object.rotation.y = this.yaw;
		animateMachine(this.rig, this.t * 0.5, this.pendingWaves ? 3 : 0.8);
		this.timer -= dt;
		if (this.timer < 0) this.attack();

		if (this.volley > 0) {
			this.volleyTimer -= dt;
			if (this.volleyTimer < 0) {
				this.volleyTimer = 0.32;
				this.volley--;
				const from = new THREE.Vector3(Math.sin(this.yaw) * 3, 5, Math.cos(this.yaw) * 3);
				const flight = 1.15;
				const aim = p.pos.clone().addScaledVector(p.vel, 0.45 * Math.random());
				for (let k = this.phase > 1 ? -1 : 0; k <= (this.phase > 1 ? 1 : 0); k++) {
					const mesh = this.beanProto.clone();
					mesh.position.copy(from);
					const to = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), k * 0.28);
					const vel = to.sub(from).divideScalar(flight);
					vel.y = (0.4 - from.y + 0.5 * 9 * flight * flight) / flight;
					this.group.add(mesh);
					this.beans.push({mesh, vel});
				}
				audio.tone(240, 90, 0.2, {type: 'triangle', gain: 0.25});
			}
		}
		if (this.pendingWaves) {
			this.waveTimer -= dt;
			if (this.waveTimer < 0) {
				this.pendingWaves--;
				this.waveTimer = 0.95;
				const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.02, 0.55, 80, 1, true), new THREE.MeshStandardMaterial({color: COLORS.crema, emissive: 0xff8a2a, emissiveIntensity: 0.9, side: THREE.DoubleSide}));
				mesh.position.y = 0.27;
				this.group.add(mesh);
				this.waves.push({mesh, r: 3, hit: false});
				audio.stomp();
				game.shake(0.5);
			}
		}
		this.beans = this.beans.filter(b => {
			b.vel.y -= 9 * dt;
			b.mesh.position.addScaledVector(b.vel, dt);
			b.mesh.rotation.x += dt * 7;
			const q = b.mesh.position;
			const hit = q.distanceTo(tmp.set(p.pos.x, p.pos.y + p.height * 0.5, p.pos.z)) < 1;
			if (hit) game.hurtPlayer(9, q);
			if (hit || q.y < 0.2) {
				game.fx.emit(q, {count: 10, color: 0x8a4a20, speed: 4});
				if (flatDist(q, this.pos) < 26) game.fx.splat(new THREE.Vector3(q.x, 0.02, q.z), new THREE.Vector3(0, 1, 0), 0.7);
				b.mesh.removeFromParent();
				return false;
			}
			return true;
		});
		const r = Math.hypot(p.pos.x, p.pos.z);
		this.waves = this.waves.filter(w => {
			w.r += dt * 9.5;
			w.mesh.scale.set(w.r, 1, w.r);
			if (!w.hit && Math.abs(w.r - r) < 0.45 && p.pos.y < 0.5 && p.pos.y > -0.5) { w.hit = true; game.hurtPlayer(14, this.pos); }
			if (w.r > 26) { w.mesh.geometry.dispose(); w.mesh.removeFromParent(); return false; }
			return true;
		});
		this.beams = this.beams.filter(b => {
			b.life -= dt;
			b.warm -= dt;
			if (b.warm < 0) b.a += b.dir * dt * (0.75 + this.phase * 0.12);
			b.mesh.rotation.y = b.a;
			const live = b.warm < 0;
			b.mesh.material.opacity = live ? 0.75 : 0.18;
			b.mesh.scale.x = b.mesh.scale.y = live ? 1 + Math.sin(this.t * 40) * 0.12 : 0.25;
			const diff = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
			b.cool = (b.cool ?? 0) - dt;
			if (live && b.cool < 0 && Math.abs(diff) * r < 0.8 && Math.abs(diff) < 1 && p.pos.y < 1.1) { b.cool = 0.7; game.hurtPlayer(12, this.pos); }
			if (b.life < 0) { b.mesh.removeFromParent(); return false; }
			return true;
		});
		// Keep the player out of its shoes.
		if (r < 3.1 && p.pos.y < 9) { const k = 3.1 / Math.max(r, 0.01); p.pos.x *= k; p.pos.z *= k; }
	}
}
