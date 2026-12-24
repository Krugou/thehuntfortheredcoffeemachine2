import * as THREE from 'three';
import {audio} from './audio.js';
import {loadModel, normalise, ownMaterials} from './models.js';
import {COLORS, clamp, damp, storage} from './util.js';

const EYE = 1.65;
const fwd = new THREE.Vector3();

export class Player {
	constructor(camera) {
		this.camera = camera;
		this.rig = new THREE.Group(); // carries the camera; also the VR play space
		this.rig.add(camera);
		this.pos = new THREE.Vector3();
		this.vel = new THREE.Vector3();
		this.eye = new THREE.Vector3();
		this.yaw = 0;
		this.pitch = 0;
		this.scale = 1;
		this.caffeine = 80;
		this.grounded = true;
		this.bob = 0;
		this.recoil = 0;
		this.shake = 0;
		this.diving = 0; // seconds of the dive left
		this.rest = 0;
		this.low = 0;
		this.lean = 0;
		this.keys = new Set();
		this.move = {x: 0, y: 0};
		this.firing = false;
		this.sens = storage.get('sens', 1);
		this.calm = storage.get('calm', matchMedia('(prefers-reduced-motion: reduce)').matches);
	}

	get height() { return 1.75 * this.scale; }

	async build() {
		this.hands = new THREE.Group();
		this.gun = new THREE.Group();
		const steel = new THREE.MeshStandardMaterial({color: 0xb9b4ac, metalness: 0.6, roughness: 0.3});
		const wood = new THREE.MeshStandardMaterial({color: 0x5b2b14, roughness: 0.55});
		const add = (geo, mat, x, y, z, rx = 0, rz = 0) => {
			const m = new THREE.Mesh(geo, mat);
			m.position.set(x, y, z);
			m.rotation.set(rx, 0, rz);
			this.gun.add(m);
			return m;
		};
		// A portafilter, held like a blaster.
		add(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 20), steel, 0, 0, -0.12, Math.PI / 2);
		add(new THREE.TorusGeometry(0.055, 0.009, 8, 24), new THREE.MeshStandardMaterial({color: COLORS.red}), 0, 0, -0.145);
		add(new THREE.CylinderGeometry(0.018, 0.024, 0.2, 12), wood, 0, -0.03, 0.04, Math.PI / 2 - 0.25);
		add(new THREE.CylinderGeometry(0.014, 0.018, 0.07, 10), steel, -0.02, 0, -0.17, Math.PI / 2);
		add(new THREE.CylinderGeometry(0.014, 0.018, 0.07, 10), steel, 0.02, 0, -0.17, Math.PI / 2);
		const torch = normalise(await loadModel('flashlight'), 0.16);
		torch.rotation.x = -Math.PI / 2;
		torch.position.set(0, 0.075, 0.02);
		this.gun.add(torch);

		// The original's red cup shows how much caffeine is left.
		this.cup = new THREE.Group();
		const cup = normalise(await loadModel('redcup'), 0.11);
		this.cup.add(cup);
		this.coffee = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0x6b3516, roughness: 0.2, emissive: 0x3a1a08}));
		this.cup.add(this.coffee);

		this.torch = new THREE.SpotLight(0xfff0d6, 17, 38, 0.62, 0.55, 0.8);
		this.torch.position.set(0, 0.05, -0.6); // ahead of the props, so they do not burn out
		this.torch.target.position.set(0, 0, -5);
		this.torchMount = new THREE.Group();
		this.torchMount.add(this.torch, this.torch.target);
		// The torch never lights the props themselves, so let them glow a little.
		for (const prop of [this.gun, this.cup]) for (const m of ownMaterials(prop)) {
			m.emissive.copy(m.color);
			m.emissiveIntensity = 0.28;
		}
		// Held things are drawn in the first sliver of the depth range, so walls and furniture never cut into them.
		for (const prop of [this.gun, this.cup]) prop.traverse(o => {
			if (!o.isMesh) return;
			o.onBeforeRender = r => { if (!this.xr) r.getContext().depthRange(0, 0.02); };
			o.onAfterRender = r => r.getContext().depthRange(0, 1);
		});
		this.toFlat();
	}

	/** Attach the props to the screen (desktop and touch). */
	toFlat() {
		this.xr = false;
		this.gun.position.set(0.22, -0.19, -0.4);
		this.gun.rotation.set(0, 0.06, 0);
		this.cup.position.set(-0.25, -0.25, -0.45);
		this.cup.rotation.set(0.25, 2.2, 0);
		this.gun.scale.setScalar(0.85);
		this.hands.add(this.gun, this.cup);
		this.camera.add(this.hands, this.torchMount);
		this.camera.position.set(0, EYE, 0);
	}

	/** Attach the props to the controllers. */
	toXr(right, left) {
		this.xr = true;
		this.gun.position.set(0, 0, 0);
		this.gun.scale.setScalar(1);
		this.gun.rotation.set(0, 0, 0);
		this.cup.position.set(0, -0.03, 0);
		this.cup.rotation.set(0, 0, 0);
		right.add(this.gun, this.torchMount);
		left.add(this.cup);
		this.camera.position.set(0, 0, 0);
		this.camera.rotation.set(0, 0, 0);
	}

	look(dx, dy) {
		this.yaw -= dx * 0.0022 * this.sens;
		this.pitch = clamp(this.pitch - dy * 0.0022 * this.sens, -1.5, 1.5);
	}

	teleport(pos, yaw) {
		this.pos.copy(pos);
		this.vel.set(0, 0, 0);
		this.diving = 0;
		this.yaw = yaw;
		this.pitch = 0;
		this.syncRig();
	}

	jump(game) {
		// Some devices ask on every frame while the button is down: only a new press jumps again in the air.
		const fresh = game.clock - (this.asked ?? -1) > 0.06;
		this.asked = game.clock;
		if (this.asleep) return;
		if (!this.grounded) {
			if (!fresh || this.sprung || this.diving > 0 || !game.recipes.has('soles')) return;
			this.sprung = true;
			game.fx.emit(this.pos, {count: 10, color: 0xff8fd0, speed: 2.5});
		}
		this.vel.y = game.blend === 'nitro' ? 8.4 : 6.3;
		this.grounded = false;
		audio.jump();
	}

	/** A leap in slow motion, the way you are moving. Nothing can hurt you until you land. */
	dive(game) {
		if (!this.grounded || this.asleep || this.diving > 0 || this.rest > 0 || game.asleep || game.finished || (this.caffeine < 12 && !game.recipes.has('slam'))) return;
		const k = this.keys;
		const has = (...codes) => codes.some(c => k.has(c));
		const mx = this.move.x + (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
		let my = this.move.y + (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
		if (Math.hypot(mx, my) < 0.2) my = 1;
		const l = Math.hypot(mx, my);
		let {yaw} = this;
		if (this.xr) { this.camera.getWorldDirection(fwd); yaw = Math.atan2(-fwd.x, -fwd.z); }
		this.vel.set(((mx * Math.cos(yaw) - my * Math.sin(yaw)) / l) * 9.5, 4.6, ((-mx * Math.sin(yaw) - my * Math.cos(yaw)) / l) * 9.5);
		this.lean = mx / l;
		this.grounded = false;
		this.diving = 1.3;
		if (!game.recipes.has('slam')) this.caffeine -= 6;
		audio.dive();
		game.think('dive');
	}

	update(dt, game) {
		this.rest -= dt;
		if (this.diving > 0) {
			this.diving -= dt;
			if (this.grounded && this.diving < 1.1) { this.diving = 0; game.slam(); }
			if (this.diving <= 0) { this.diving = 0; this.rest = 0.35; }
			dt *= 0.62; // you are slowed down too, only less than everybody else
		}
		let mx = this.move.x;
		let my = this.move.y;
		const k = this.keys;
		if (k.has('KeyW') || k.has('ArrowUp')) my += 1;
		if (k.has('KeyS') || k.has('ArrowDown')) my -= 1;
		if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
		if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
		const len = Math.hypot(mx, my);
		if (len > 1) { mx /= len; my /= len; }
		if (k.has('Space')) this.jump(game);

		let speed = 5.6 + clamp((this.caffeine - 60) / 90, -0.4, 1) * 1.8;
		if (game.blend === 'nitro') speed *= 1.35;
		if (k.has('ShiftLeft') || k.has('ShiftRight')) speed *= 0.5;
		let yaw = this.yaw;
		if (this.xr) { this.camera.getWorldDirection(fwd); yaw = Math.atan2(-fwd.x, -fwd.z); }
		if (game.blend === 'irish') yaw += Math.sin(game.clock * 1.8) * 0.35;
		const sin = Math.sin(yaw);
		const cos = Math.cos(yaw);
		const wx = (mx * cos - my * sin) * speed;
		const wz = (-mx * sin - my * cos) * speed;
		const grip = this.grounded ? 14 : game.gravityScale < 0.6 ? 2.2 : 4;
		if (!this.diving) {
			this.vel.x = damp(this.vel.x, wx, grip, dt);
			this.vel.z = damp(this.vel.z, wz, grip, dt);
		}

		// Short Macchiato: grow back only where there is headroom.
		const small = game.blend === 'short';
		const target = small ? 0.32 : 1;
		if (target < this.scale || !game.world.bvh || !game.world.blocked(this.pos.x, this.pos.z, 0.25, 1.75, this.pos.y)) this.scale = damp(this.scale, target, 7, dt);

		const steps = Math.max(1, Math.ceil((this.vel.length() * dt) / 0.12));
		const h = dt / steps;
		const r = 0.3 * Math.max(this.scale, 0.5);
		for (let i = 0; i < steps; i++) {
			const px = this.pos.x;
			const pz = this.pos.z;
			this.vel.y -= 14 * game.gravityScale * h;
			this.pos.addScaledVector(this.vel, h);
			this.grounded = game.world.resolve(this.pos, this.vel, r, this.height);
			// Indoors the floor plan is the edge of the universe.
			if (!game.world.radius && !game.world.hasFloor(this.pos.x, this.pos.z)) { this.pos.x = px; this.pos.z = pz; }
		}
		if (this.grounded) this.sprung = false;
		if (game.world.kickDoors(this.pos, 1.2, 1.15, true)) { audio.door(); this.shake = Math.max(this.shake, 0.25); }

		const moving = Math.hypot(this.vel.x, this.vel.z);
		this.bob += moving * dt * 1.6;
		this.recoil = damp(this.recoil, 0, 12, dt);
		this.shake = damp(this.shake, 0, 6, dt);
		this.syncRig();
		if (!this.xr) {
			const cam = this.camera;
			const calm = this.calm ? 0 : 1;
			const jitter = calm * (Math.max(0, this.caffeine - 110) / 40) * 0.004;
			this.low = damp(this.low, this.diving ? 1 : 0, 9, dt);
			cam.position.y = EYE - this.low * 0.55 + (this.grounded ? Math.sin(this.bob * 2) * 0.03 * calm * Math.min(moving / 5, 1) : 0);
			cam.rotation.set(
				this.pitch + (Math.random() - 0.5) * (jitter + this.shake * 0.05 * calm),
				0,
				calm * ((game.blend === 'irish' ? Math.sin(game.clock * 1.3) * 0.09 : 0) + (Math.random() - 0.5) * this.shake * 0.04 - mx * 0.012 - this.low * this.lean * 0.3), 'YXZ');
			this.hands.position.set(Math.sin(this.bob) * 0.012, Math.abs(Math.cos(this.bob)) * 0.012, this.recoil * 0.07);
			this.gun.rotation.x = this.recoil * 0.35;
		}
		const level = clamp(this.caffeine / 150, 0, 1);
		this.coffee.position.y = 0.02 + level * 0.075;
		this.coffee.scale.setScalar(0.75 + level * 0.35);
	}

	syncRig() {
		this.rig.position.copy(this.pos);
		this.rig.rotation.y = this.yaw;
		this.rig.scale.setScalar(this.scale);
		this.rig.updateMatrixWorld(true);
		this.camera.getWorldPosition(this.eye);
	}

	/** Where shots start and which way they go. */
	aim() {
		const origin = new THREE.Vector3();
		const dir = new THREE.Vector3();
		if (this.xr) {
			this.gun.updateWorldMatrix(true, false);
			this.gun.localToWorld(origin.set(0, 0, -0.2));
			dir.set(0, 0, -1).transformDirection(this.gun.matrixWorld);
			return {origin, dir, muzzle: origin};
		}
		this.camera.getWorldPosition(origin);
		this.camera.getWorldDirection(dir);
		return {origin, dir, muzzle: this.camera.localToWorld(new THREE.Vector3(0.17, -0.14, -0.5))};
	}
}
