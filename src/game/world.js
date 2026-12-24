import * as THREE from 'three';
import {MeshBVH} from 'three-mesh-bvh';
import {cutHoles} from './cut.js';
import {Dressing} from './dressing.js';
import {Lift} from './lift.js';
import {loadModel} from './models.js';
import {CELL, NavGrid} from './nav.js';
import {slicePlan} from './plan.js';
import {ceilings, Roof} from './roof.js';
import {roomsOf, stairsOf, toMetres} from './rooms.js';
import {buildStairs, STAIRWELLS} from './stairwell.js';
import {TRACED} from './traced.js';
import {COLORS, makeRng} from './util.js';
import {buildTraced, holeBox, LIFT4, liftBox} from './walls.js';

const CEILING = 3.02;
// Floors without a `floor` model are built from the traced floor plan. solid: blocks movement. doors: split into single doors that can be kicked off their hinges.
export const FLOORS = {
	2: {
		solid: ['2-lockers', '2-pillars', '2-chairs', '2-sofa', '2-desk'], spawn: [-22, -22.5, Math.PI], lift: {z: 0, step: 2.75}, music: 'Reflections', kitchen: null,
	},
	5: {
		solid: [], spawn: [-3, -8, Math.PI / 2], lift: {z: 0, step: 2.75}, music: 'Waverer', kitchen: [0, 0, 0],
	},
	6: {
		floor: '6-floor', solid: ['6-walls', '6-desks'], doors: '6-doors', spawn: [-3, -8, Math.PI / 2], lift: {z: 0, step: 2.75}, music: 'AbandonedStreets', roof: true,
		kitchen: [0, 0, 0], tint: {'6-walls': 0x2f8f86, '6-floor': 0x5b5148, '6-doors': 0xe0a13c},
	},
	7: {
		floor: '6-floor', solid: ['6-walls', '7-desks', '7-desks2', '7-table'], doors: '6-doors', spawn: [-3, -8, Math.PI / 2], lift: {z: 0, step: 2.75}, music: 'Reflections',
		kitchen: [0, 0, 0], tint: {'6-walls': 0x9c2f2a, '6-floor': 0x3b3a40, '6-doors': 0xf1dcb8},
	},
};

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const box = new THREE.Box3();
const seg = new THREE.Line3();
const ray = new THREE.Ray();

function worldPositions(meshes) {
	let count = 0;
	for (const m of meshes) count += (m.geometry.index ?? m.geometry.attributes.position).count;
	const out = new Float32Array(count * 3);
	let o = 0;
	for (const m of meshes) {
		const pos = m.geometry.attributes.position;
		const idx = m.geometry.index;
		const n = (idx ?? pos).count;
		for (let i = 0; i < n; i++) {
			v1.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld);
			out[o++] = v1.x; out[o++] = v1.y; out[o++] = v1.z;
		}
	}
	return out;
}

function meshesOf(root) {
	const list = [];
	root.updateWorldMatrix(true, true); // parents too: a stairwell's block hangs in a group that has been moved
	root.traverse(o => o.isMesh && list.push(o));
	return list;
}

/** The original joins every door into one mesh. Split it into separate kickable doors. */
function splitDoors(root) {
	const doors = [];
	for (const mesh of meshesOf(root)) {
		const p = worldPositions([mesh]);
		const tris = p.length / 9;
		const parent = Int32Array.from({length: tris}, (_, i) => i);
		const find = i => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
		const seen = new Map();
		for (let t = 0; t < tris; t++) for (let k = 0; k < 3; k++) {
			const key = [0, 1, 2].map(a => Math.round(p[t * 9 + k * 3 + a] * 200)).join();
			if (seen.has(key)) parent[find(t)] = find(seen.get(key)); else seen.set(key, t);
		}
		const parts = new Map();
		for (let t = 0; t < tris; t++) {
			const r = find(t);
			if (!parts.has(r)) parts.set(r, {tris: [], box: new THREE.Box3(), color: mesh.material.color});
			const part = parts.get(r);
			part.tris.push(t);
			for (let k = 0; k < 3; k++) part.box.expandByPoint(v1.fromArray(p, t * 9 + k * 3));
		}
		// Merge handles into the panel they touch.
		const list = [...parts.values()].sort((a, b) => b.tris.length && b.box.getSize(v2).length() - a.box.getSize(v1).length());
		const merged = [];
		for (const part of list) {
			box.copy(part.box).expandByScalar(0.04);
			const small = part.box.getSize(v1).length() < 1;
			const host = small && merged.find(m => m.p === p && m.box.intersectsBox(box));
			if (host) host.tris.push(...part.tris); else merged.push({...part, p, material: mesh.material});
		}
		doors.push(...merged);
	}
	return doors.map(d => {
		const c = d.box.getCenter(new THREE.Vector3());
		const arr = new Float32Array(d.tris.length * 9);
		d.tris.forEach((t, i) => { for (let k = 0; k < 9; k++) arr[i * 9 + k] = d.p[t * 9 + k] - [c.x, c.y, c.z][k % 3]; });
		const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(arr, 3));
		g.computeVertexNormals();
		const mat = d.material.clone();
		mat.map = null;
		mat.flatShading = true;
		const mesh = new THREE.Mesh(g, mat);
		mesh.position.copy(c);
		return {mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), state: 'shut', t: 0, rest: 0.08};
	});
}

function ceilingTexture() {
	const c = document.createElement('canvas');
	c.width = c.height = 128;
	const g = c.getContext('2d');
	g.fillStyle = '#6d655d';
	g.fillRect(0, 0, 128, 128);
	g.strokeStyle = '#4a433d';
	g.lineWidth = 3;
	g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 0, 64, 64); g.strokeRect(0, 64, 64, 64); g.strokeRect(64, 64, 64, 64);
	const t = new THREE.CanvasTexture(c);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

export function makeStars(radius = 180, count = 1800) {
	const p = new Float32Array(count * 3);
	const c = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) {
		v1.randomDirection().multiplyScalar(radius).toArray(p, i * 3);
		new THREE.Color().setHSL(0.05 + Math.random() * 0.1, 0.6, 0.5 + Math.random() * 0.5).toArray(c, i * 3);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(p, 3));
	g.setAttribute('color', new THREE.BufferAttribute(c, 3));
	const stars = new THREE.Points(g, new THREE.PointsMaterial({size: 1.1, vertexColors: true, fog: false}));
	stars.frustumCulled = false;
	return stars;
}

export class World {
	constructor() {
		this.group = new THREE.Group();
		this.doors = [];
		this.cabs = [];
		this.rooms = [];
		this.radius = 0; // >0 only in the boss arena
		this.ceiling = CEILING;
	}

	async load(id, {openSky = false, dark = false, seed = 'floor'} = {}) {
		const def = FLOORS[id];
		this.def = def;
		this.openSky = openSky;
		const names = def.floor ? [def.floor, ...def.solid] : def.solid;
		const [models, doorModel, button, kitchen] = await Promise.all([
			Promise.all(names.map(loadModel)), def.doors && loadModel(def.doors), loadModel('button-up'), def.kitchen && loadModel('kitchen'),
		]);
		const tint = (root, name) => {
			const color = def.tint?.[name];
			if (color === undefined) return;
			root.traverse(o => {
				if (!o.isMesh) return;
				o.material = o.material.clone();
				o.material.color.set(color);
			});
		};
		models.forEach((m, i) => { tint(m, names[i]); this.group.add(m); });
		const solids = (def.floor ? models.slice(1) : models).flatMap(meshesOf);
		const plan = TRACED[id];
		this.cut = plan.holes ? meshesOf(models[1]).map(m => cutHoles(m, [...plan.holes.map(holeBox), liftBox()])) : []; // solid[0] is the walls
		this.traced = buildTraced(plan);
		{
			this.group.add(this.traced.group, ...this.traced.doors.map(d => d.mesh));
			this.windows = this.traced.windows;
			solids.push(this.traced.solid);
		}
		const floorMeshes = def.floor ? meshesOf(models[0]) : [this.traced.ground];
		this.stairways = STAIRWELLS.map(buildStairs);
		for (const s of this.stairways) { this.group.add(s.group); solids.push(s.block); }
		if (def.roof) {
			this.roof = new Roof({openSky});
			this.group.add(this.roof.group, ...this.roof.doors.map(d => d.mesh));
			solids.push(...this.roof.solids);
			floorMeshes.push(this.roof.floor);
		}

		this.lifts = [];
		this.buttonMats = [];
		// Three lifts in the lobby, and lift 4 at the far end of the building, facing the other way.
		for (let i = 0; i < 4; i++) {
			const goods = i === 3;
			const z = goods ? toMetres(LIFT4).z + 7.65 : def.lift.z - i * def.lift.step;
			const x = goods ? toMetres(LIFT4).x : -0.97;
			const cab = new Lift(x, -7.65 + z, goods ? {side: -1, goods} : {});
			cab.setSign(String(id));
			this.cabs.push(cab);
			const b = button.clone();
			b.position.z = z;
			if (goods) { b.rotation.y = Math.PI; b.position.set(x - 0.925, 0, toMetres(LIFT4).z - 7.65); }
			b.traverse(o => {
				if (!o.isMesh) return;
				o.material = o.material.clone();
				o.material.emissive = new THREE.Color(0xff2200);
				this.buttonMats.push(o.material);
			});
			this.group.add(cab.group, b);
			this.lifts.push(new THREE.Vector3(x - 0.78 * cab.side, 0, -7.65 + z));
		}
		if (kitchen) {
			kitchen.position.set(...def.kitchen);
			this.group.add(kitchen);
			solids.push(...meshesOf(kitchen));
		}
		if (doorModel) {
			tint(doorModel, def.doors);
			this.doors = splitDoors(doorModel);
			for (const d of this.doors) this.group.add(d.mesh);
		}
		this.doors.push(...this.traced.doors, ...this.roof?.doors ?? []);

		this.setColliders(solids);
		this.plan = slicePlan(this.colliderGeo.attributes.position.array);
		const fgeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(worldPositions(floorMeshes), 3));
		this.floorBvh = new MeshBVH(fgeo);
		fgeo.computeBoundingBox();
		this.bounds = fgeo.boundingBox;
		if (this.roof) {
			// Keep the walking grid where it was before the roof widened it: narrow doors depend on it.
			const {x} = new THREE.Box3().setFromObject(models[0]).min;
			this.bounds.min.x = x - Math.ceil((x - this.bounds.min.x) / CELL) * CELL;
		}

		const size = this.bounds.getSize(new THREE.Vector3());
		const mid = this.bounds.getCenter(new THREE.Vector3());
		if (openSky) {
			this.group.add(makeStars());
			this.ceiling = 30;
		} else {
			const t = ceilingTexture();
			if (!this.roof) t.repeat.set(size.x / 2.4, size.z / 2.4);
			const c = this.roof ? new THREE.Mesh(ceilings(CEILING), new THREE.MeshStandardMaterial({map: t, roughness: 1, side: THREE.DoubleSide})) : new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.z), new THREE.MeshStandardMaterial({map: t, roughness: 1}));
			if (!this.roof) {
				c.rotation.x = Math.PI / 2;
				c.position.set(mid.x, CEILING, mid.z);
			}
			this.group.add(c);
		}

		this.spawn = new THREE.Vector3(def.spawn[0], 0, def.spawn[1]);
		this.spawnYaw = def.spawn[2];
		this.nav = new NavGrid(this.bounds, (x, z) => this.hasFloor(x, z) && !this.cabs.some(c => c.covers(x, z, 0.3)) && !this.blocked(x, z, 0.29, 1.5), this.spawn);
		const s = this.nav.point(this.nav.snap(def.spawn[0], def.spawn[1]));
		this.spawn.set(s.x, 0, s.z);
		this.lifts = this.lifts.map(l => { const p = this.nav.point(this.nav.snap(l.x, l.z)); return new THREE.Vector3(p.x, 0, p.z); });
		this.cabs.forEach((c, i) => this.nav.addExit((x, z) => c.covers(x, z, 0.5), this.lifts[i]));
		this.rooms = roomsOf(id, this.nav);
		this.stairs = stairsOf(STAIRWELLS, this.nav);
		this.dressing = new Dressing(this, makeRng(`${seed}/${id}/dressing`), {dark, openSky});
		this.colliderGeo.dispose();
		this.setColliders([...solids, this.dressing.colliders]);
		return this;
	}

	/** Everything in these objects blocks movement and shots. */
	setColliders(objects) {
		this.colliderGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(worldPositions(objects.flatMap(meshesOf)), 3));
		this.bvh = new MeshBVH(this.colliderGeo);
	}

	/** The rooftop that is not on the floor plan: a saucer in orbit. */
	loadArena() {
		this.radius = 26;
		this.ceiling = 200;
		this.openSky = true;
		const china = new THREE.MeshStandardMaterial({color: COLORS.cream, roughness: 0.35});
		const plate = new THREE.Mesh(new THREE.LatheGeometry([[0, -1.2], [10, -1.2], [20, -0.9], [26.6, 0.45], [27, 0.5], [27, 0.3], [21, -1.6], [11, -2.4], [0, -2.4]].map(p => new THREE.Vector2(...p)), 72), china);
		plate.material.side = THREE.DoubleSide;
		const coffee = new THREE.Mesh(new THREE.CircleGeometry(26, 72), new THREE.MeshStandardMaterial({color: 0x54280f, roughness: 0.18, metalness: 0.1}));
		coffee.rotation.x = -Math.PI / 2;
		const ring = new THREE.Mesh(new THREE.TorusGeometry(26.6, 0.28, 8, 90), new THREE.MeshStandardMaterial({color: COLORS.red, emissive: COLORS.red, emissiveIntensity: 0.5}));
		ring.rotation.x = -Math.PI / 2;
		ring.position.y = 0.3;
		this.group.add(plate, coffee, ring, makeStars());
		// Crema swirls.
		for (let i = 0; i < 5; i++) {
			const swirl = new THREE.Mesh(new THREE.RingGeometry(6 + i * 4, 6.5 + i * 4, 64, 1, i * 1.3, 4), new THREE.MeshBasicMaterial({color: COLORS.crema, transparent: true, opacity: 0.45}));
			swirl.rotation.x = -Math.PI / 2;
			swirl.position.y = 0.02 + i * 0.002;
			this.group.add(swirl);
		}
		// Planet-sized coffee beans.
		this.planets = [];
		for (let i = 0; i < 7; i++) {
			const bean = makeBean(6 + i * 1.6);
			const a = i * 0.9 + 0.4;
			bean.position.set(Math.cos(a) * (85 + i * 7), 12 + (i % 3) * 22, Math.sin(a) * (85 + i * 7));
			bean.rotation.set(i, i * 2, 0);
			this.planets.push(bean);
			this.group.add(bean);
		}
		const cab = new Lift(19, 0);
		this.cabs.push(cab);
		this.group.add(cab.group);
		this.spawn = new THREE.Vector3(17, 0, 0);
		this.spawnYaw = Math.PI / 2;
		return this;
	}

	hasFloor(x, z) {
		if (this.radius) return Math.hypot(x, z) < this.radius + 0.8;
		if (this.cabs.some(c => c.covers(x, z, 0.4))) return true;
		ray.origin.set(x, 0.5, z);
		ray.direction.set(0, -1, 0);
		return !!this.floorBvh.raycastFirst(ray, THREE.DoubleSide);
	}

	/** Is an upright capsule at x,z touching anything solid? */
	blocked(x, z, r, h, y = 0.02) {
		seg.start.set(x, y + r + 0.12, z);
		seg.end.set(x, Math.max(y + h - r, y + r + 0.13), z);
		box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(r);
		return this.bvh.shapecast({
			intersectsBounds: b => b.intersectsBox(box),
			intersectsTriangle: tri => tri.closestPointToSegment(seg, v1, v2) < r,
		});
	}

	/** Pushes a capsule (feet at pos) out of the geometry. Returns true when standing on something. */
	resolve(pos, vel, r, h) {
		let grounded = false;
		if (this.bvh) {
			const y0 = pos.y;
			seg.start.set(pos.x, pos.y + r, pos.z);
			seg.end.set(pos.x, pos.y + Math.max(h - r, r + 0.01), pos.z);
			box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(r);
			const sx = seg.start.x;
			const sy = seg.start.y;
			const sz = seg.start.z;
			this.bvh.shapecast({
				intersectsBounds: b => b.intersectsBox(box),
				intersectsTriangle: tri => {
					const d = tri.closestPointToSegment(seg, v1, v2);
					if (d < r && d > 1e-6) {
						const n = v2.sub(v1).multiplyScalar(1 / d);
						seg.start.addScaledVector(n, r - d);
						seg.end.addScaledVector(n, r - d);
					}
				},
			});
			const dx = seg.start.x - sx;
			const dy = seg.start.y - sy;
			const dz = seg.start.z - sz;
			pos.x += dx;
			pos.z += dz;
			pos.y = y0 + dy;
			if (dy > 0.0005 && dy > Math.hypot(dx, dz) * 0.5 && vel.y <= 0) { grounded = true; vel.y = 0; }
			else if (dy < -0.0005 && vel.y > 0) vel.y = 0;
		}
		for (const c of this.cabs) c.collide(pos, r);
		if (pos.y <= 0 && (!this.radius || (Math.hypot(pos.x, pos.z) < this.radius + 0.8 && pos.y > -1))) {
			pos.y = 0;
			if (vel.y < 0) vel.y = 0;
			grounded = true;
		}
		if (pos.y + h > this.ceiling && !this.roof?.outdoors(pos.x, pos.z)) { pos.y = this.ceiling - h; vel.y = Math.min(0, vel.y); }
		return grounded;
	}

	/** First hit along a ray: level geometry, ground or ceiling. */
	raycast(origin, dir, far) {
		let best = null;
		if (this.bvh) {
			ray.origin.copy(origin);
			ray.direction.copy(dir);
			const h = this.bvh.raycastFirst(ray, THREE.DoubleSide, 0, far);
			if (h) best = {point: h.point.clone(), normal: h.face.normal.clone(), distance: h.distance};
			if (best && best.normal.dot(dir) > 0) best.normal.negate();
		}
		for (const c of this.cabs) best = c.raycast(origin, dir, best?.distance ?? far) ?? best;
		for (const [y, ny] of [[0, 1], [this.ceiling, -1]]) {
			if (dir.y * ny >= 0) continue;
			const t = (y - origin.y) / dir.y;
			if (t < 0 || t > (best?.distance ?? far)) continue;
			const point = origin.clone().addScaledVector(dir, t);
			if (y === 0 && this.radius && Math.hypot(point.x, point.z) > this.radius) continue;
			if (y > 0 && (this.openSky || this.roof?.outdoors(point.x, point.z))) continue;
			best = {point, normal: new THREE.Vector3(0, ny, 0), distance: t};
		}
		return best;
	}

	canSee(a, b) {
		const dir = b.clone().sub(a);
		const d = dir.length();
		const hit = this.raycast(a, dir.normalize(), d);
		return !hit || hit.distance > d - 0.3;
	}

	/** The machine is gone: lift buttons turn green, and the gates in the stairwells roll up. */
	unlockWays() {
		this.unlocked = true;
		for (const m of this.buttonMats ?? []) { m.emissive.set(0x33ff77); m.emissiveIntensity = 0.9; }
	}

	/** Kicks any shut door near a position. Returns how many flew off. */
	kickDoors(pos, power = 1, reach = 1.15, weapon = false) {
		let n = 0;
		for (const d of this.doors) {
			if (d.state !== 'shut') continue;
			const p = d.mesh.position;
			if (Math.hypot(p.x - pos.x, p.z - pos.z) > reach || Math.abs(p.y - pos.y - 1) > 2) continue;
			d.state = 'fly';
			d.weapon = weapon;
			const dir = v1.set(p.x - pos.x, 0, p.z - pos.z).normalize();
			d.vel.set(dir.x * 7 * power, 2.5, dir.z * 7 * power);
			d.spin.set(dir.z * 5, Math.random() * 3 - 1.5, -dir.x * 5);
			n++;
		}
		return n;
	}

	update(dt, gravity) {
		for (const c of this.cabs) c.update(dt);
		this.dressing?.update(dt, this.calm);
		this.roof?.update(dt, this.calm);
		if (this.unlocked) for (const s of this.stairways ?? []) if (s.shutter.scale.y > 0.06) { s.shutter.scale.y = Math.max(0.05, s.shutter.scale.y - dt * 0.7); s.shutter.position.y = 2.95 * (1 - s.shutter.scale.y); }
		for (const d of this.doors) {
			if (d.state !== 'fly') continue;
			d.t += dt;
			d.vel.y -= gravity * dt;
			const step = v1.copy(d.vel).multiplyScalar(dt);
			const len = step.length();
			const hit = this.bvh.raycastFirst(new THREE.Ray(d.mesh.position, step.clone().normalize()), THREE.DoubleSide, 0, len + 0.3);
			if (hit) { d.vel.x *= -0.3; d.vel.z *= -0.3; } else d.mesh.position.add(step);
			d.mesh.rotation.x += d.spin.x * dt;
			d.mesh.rotation.y += d.spin.y * dt;
			d.mesh.rotation.z += d.spin.z * dt;
			if (d.mesh.position.y < 0.12) {
				d.mesh.position.y = 0.12;
				d.vel.multiplyScalar(0.4);
				d.spin.multiplyScalar(0.4);
				d.vel.y = Math.abs(d.vel.y) * 0.4;
			}
			if (d.t > 1.6) { d.state = 'sink'; d.t = 0; }
		}
		for (const d of this.doors) {
			if (d.state !== 'sink') continue;
			d.t += dt;
			d.mesh.scale.setScalar(Math.max(0.001, 1 - d.t * 1.5));
			if (d.t > 0.7) { d.state = 'gone'; d.mesh.visible = false; }
		}
		if (this.planets) for (const p of this.planets) { p.rotation.y += dt * 0.08; p.rotation.x += dt * 0.03; }
	}

	dispose() {
		this.group.removeFromParent();
		this.colliderGeo?.dispose();
		this.dressing?.dispose();
		this.traced?.dispose();
		this.roof?.dispose();
		for (const g of this.cut ?? []) g.dispose();
		for (const s of this.stairways ?? []) s.group.traverse(o => o.geometry?.dispose());
		for (const c of this.cabs) c.dispose();
		for (const d of this.doors) d.mesh.geometry.dispose();
	}
}

export function makeBean(size) {
	const g = new THREE.Group();
	const half = new THREE.SphereGeometry(size, 20, 14);
	const mat = new THREE.MeshStandardMaterial({color: 0x6b3516, roughness: 0.55});
	const body = new THREE.Mesh(half, mat);
	body.scale.set(0.72, 0.55, 1);
	const crease = new THREE.Mesh(new THREE.TorusGeometry(size * 0.86, size * 0.06, 6, 24, Math.PI), new THREE.MeshStandardMaterial({color: 0x241007}));
	crease.rotation.set(0, Math.PI / 2, 0);
	crease.scale.y = 0.64;
	g.add(body, crease);
	return g;
}
