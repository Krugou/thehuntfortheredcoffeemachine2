import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {toMetres} from './rooms.js';

const LANDING = 2; // the half landing at the far end
const STEPS = 10;
const HALF = 1.51; // height of one flight

/**
 * The two stairwells on every plan. gate: middle of the foot of the stairs, spot: where the climb starts,
 * into: the way the flights run, out: which way to face when you arrive. Same place on every floor.
 */
export const STAIRWELLS = [
	{id: 'D', gate: [718, 395], spot: [732, 397], into: [-1, 0], width: 5, run: 4.55, out: Math.PI},
	{id: 'E', gate: [692, 1159], spot: [692, 1147], into: [0, 1], width: 4.5, run: 4.45, out: -Math.PI / 2},
];

/** Two flights behind a roller gate. The gate only goes up once the machine has fled upstairs. */
export function buildStairs({id, gate, into: [dx, dz], width, run}) {
	const group = new THREE.Group();
	const at = toMetres(gate);
	group.position.set(at.x, 0, at.z);
	group.rotation.y = Math.atan2(dx, dz); // local +z runs into the stairs
	const lane = width / 2 - 0.12;
	const tread = run / STEPS;
	const concrete = [];
	const rails = [];
	const slab = (list, w, h, d, x, y, z) => list.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
	for (let i = 0; i < STEPS; i++) {
		const up = ((i + 1) * HALF) / STEPS;
		slab(concrete, lane, up, tread, -width / 4, up / 2, (i + 0.5) * tread);
		slab(concrete, lane, 0.3, tread, width / 4, HALF + up - 0.15, run - (i + 0.5) * tread);
		slab(rails, 0.05, 0.9, 0.05, -0.1, up + 0.45, (i + 0.5) * tread);
		slab(rails, 0.05, 0.9, 0.05, 0.1, Math.min(HALF + up + 0.45, 2.55), run - (i + 0.5) * tread);
	}
	slab(concrete, width, 0.2, LANDING, 0, HALF - 0.1, run + LANDING / 2);
	const add = (list, mat, parent = group) => { const m = new THREE.Mesh(mergeGeometries(list), mat); for (const g of list) g.dispose(); parent.add(m); return m; };
	add(concrete, new THREE.MeshStandardMaterial({color: 0x9c9088, roughness: 0.95}));
	add(rails, new THREE.MeshStandardMaterial({color: 0xc91d1b, roughness: 0.5}));
	const bars = [];
	for (let x = -width / 2 + 0.1; x < width / 2; x += 0.24) slab(bars, 0.035, 2.95, 0.035, x, 1.48, -0.06);
	for (let y = 0.1; y < 3; y += 0.7) slab(bars, width, 0.05, 0.05, 0, y, -0.06);
	const shutter = add(bars, new THREE.MeshStandardMaterial({color: 0x57504a, roughness: 0.6, metalness: 0.3}));
	// One block for collisions: nobody climbs here on foot, the climb is a place of its own.
	const block = new THREE.Mesh(new THREE.BoxGeometry(width, 3, run + LANDING).translate(0, 1.5, (run + LANDING) / 2));
	block.visible = false;
	group.add(block);
	return {id, group, block, shutter};
}
