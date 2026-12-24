import * as THREE from 'three';

const CELL = 0.125;
const FREE = -1;
const WALL = -2;
const DOOR = -3;
const SLIVER = 4; // m²
const POCKET = 14; // m²: smaller leftovers belong to the room beside them, larger ones are corridors

/**
 * Room shapes come from the drawings and never quite reach the walls. This finds the floor that no room covers,
 * and returns it as rectangles in metres: Map(room index or 'hall' → [[x0, z0, x1, z1], ...]).
 * `over` is the same for slivers of a room that stick through a wall: they get the floor of the room they ended up in.
 * walls, doors: lines as [ax, az, bx, bz]. hasFloor: is there any floor at x, z?
 */
export function leftovers({min, max}, rooms, walls, doors, hasFloor) {
	const w = Math.ceil((max.x - min.x) / CELL) + 4;
	const h = Math.ceil((max.z - min.z) / CELL) + 4;
	const ox = min.x - 2 * CELL;
	const oz = min.z - 2 * CELL;
	const grid = new Int16Array(w * h).fill(FREE);
	rooms.forEach((r, i) => {
		const xs = r.poly.map(p => p.x);
		const zs = r.poly.map(p => p.z);
		for (let z = Math.max(0, Math.floor((Math.min(...zs) - oz) / CELL)); z <= Math.min(h - 1, (Math.max(...zs) - oz) / CELL); z++) {
			for (let x = Math.max(0, Math.floor((Math.min(...xs) - ox) / CELL)); x <= Math.min(w - 1, (Math.max(...xs) - ox) / CELL); x++) {
				if (r.has(ox + (x + 0.5) * CELL, oz + (z + 0.5) * CELL)) grid[z * w + x] = i;
			}
		}
	});
	const through = new Map(); // wall cell → the wall lines in it
	for (const [mark, lines] of [[DOOR, doors], [WALL, walls]]) for (const [ax, az, bx, bz] of lines) {
		const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL / 3)) || 1;
		for (let i = 0; i <= n; i++) {
			const x = Math.floor((ax + ((bx - ax) * i) / n - ox) / CELL);
			const z = Math.floor((az + ((bz - az) * i) / n - oz) / CELL);
			if (x < 0 || z < 0 || x >= w || z >= h) continue;
			grid[z * w + x] = mark;
			if (mark !== WALL) continue;
			const list = through.get(z * w + x) ?? [];
			if (!list.length) through.set(z * w + x, list);
			if (list.at(-1)?.[0] !== ax || list.at(-1)[1] !== az || list.at(-1)[2] !== bx || list.at(-1)[3] !== bz) list.push([ax, az, bx, bz]);
		}
	}
	const around = [1, -1, w, -w];
	const out = new Int16Array(w * h).fill(FREE); // room index, or rooms.length for corridors
	const seen = new Uint8Array(w * h);
	for (let start = w + 1; start < grid.length - w - 1; start++) {
		if (grid[start] !== FREE || seen[start]) continue;
		const cells = [start];
		const edge = [];
		let outside = false;
		seen[start] = 1;
		for (let k = 0; k < cells.length; k++) {
			const c = cells[k];
			const x = c % w;
			if (x < 1 || x > w - 2 || c < w || c >= grid.length - w) { outside = true; continue; }
			for (const d of around) {
				const n = c + d;
				if (grid[n] === FREE && !seen[n]) { seen[n] = 1; cells.push(n); }
				else if (grid[n] >= 0 && out[c] === FREE) { out[c] = grid[n]; edge.push(c); }
			}
		}
		if (outside) { for (const c of cells) out[c] = FREE; continue; }
		if (edge.length && cells.length * CELL * CELL < POCKET) {
			const votes = new Map();
			for (const c of edge) votes.set(out[c], (votes.get(out[c]) ?? 0) + 1);
			const [best] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a));
			for (const c of cells) out[c] = best; // one owner, so that no ragged seam runs through it
		} else for (const c of cells) out[c] = rooms.length;
	}
	// A few steps further under doors, and one under the face of the wall and under the edge of the room floors, which lie on top.
	const ring = [...around, w + 1, w - 1, 1 - w, -w - 1];
	let grown = out;
	const edges = [];
	for (let c = w + 1; c < out.length - w - 1; c++) if (grid[c] !== FREE && out[c] === FREE) edges.push(c);
	const shut = edges.filter(c => grid[c] === DOOR);
	for (const list of [edges, shut, shut]) {
		const from = grown;
		grown = from.slice();
		for (const c of list) {
			if (from[c] !== FREE) continue;
			let v = FREE;
			for (const d of ring) { v = from[c + d] !== FREE ? from[c + d] : grid[c] < 0 && grid[c + d] >= 0 ? grid[c + d] : FREE; if (v !== FREE) break; }
			grown[c] = v;
		}
	}
	// Slivers: pieces of a room cut off from the rest of it by a wall, with another room's floor right beside them.
	const patches = new Int16Array(w * h).fill(FREE);
	const trims = new Map(); // room → small rectangles up to the face of the wall
	seen.fill(0);
	for (let start = w + 1; start < grid.length - w - 1; start++) {
		const id = grid[start];
		if (id < 0 || seen[start]) continue;
		const cells = [start];
		const votes = new Map();
		seen[start] = 1;
		for (let k = 0; k < cells.length; k++) for (const d of around) {
			const n = cells[k] + d;
			if (grid[n] === id) { if (!seen[n]) { seen[n] = 1; cells.push(n); } continue; }
			const v = grid[n] >= 0 ? grid[n] : grid[n] === FREE ? out[n] : FREE;
			if (v !== FREE && v !== id) votes.set(v, (votes.get(v) ?? 0) + 1);
		}
		if (!votes.size || cells.length * CELL * CELL > SLIVER) continue;
		const {spot} = rooms[id];
		const home = Math.floor((spot.z - oz) / CELL) * w + Math.floor((spot.x - ox) / CELL);
		if (cells.includes(home)) continue;
		const [best] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a));
		if (!trims.has(best)) trims.set(best, []);
		for (const c of cells) {
			patches[c] = best;
			const cx = ox + ((c % w) + 0.5) * CELL;
			const cz = oz + (Math.floor(c / w) + 0.5) * CELL;
			for (const d of ring) {
				const lines = through.get(c + d);
				if (!lines) continue;
				const x0 = ox + ((c + d) % w) * CELL;
				const z0 = oz + Math.floor((c + d) / w) * CELL;
				const q = CELL / 4;
				for (let i = 0; i < 16; i++) {
					const x = x0 + (i % 4) * q;
					const z = z0 + (i >> 2) * q;
					if (!lines.some(l => crosses(cx, cz, x + q / 2, z + q / 2, l))) trims.get(best).push([x, z, x + q, z + q]);
				}
			}
		}
	}
	const merge = cells => rectangles(cells, w, h, ox, oz, rooms.length, hasFloor);
	const over = merge(patches);
	for (const [v, list] of trims) { const id = v === rooms.length ? 'hall' : v; over.set(id, [...over.get(id) ?? [], ...list]); }
	return {under: merge(grown), over};
}

/** Does the way from a to b cross this line? */
function crosses(ax, az, bx, bz, [cx, cz, dx, dz]) {
	const side = (px, pz, qx, qz, x, z) => (qx - px) * (z - pz) - (qz - pz) * (x - px);
	return side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) <= 0 && side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) <= 0;
}

/** Joins equal cells into as few rectangles as rows allow. */
function rectangles(grown, w, h, ox, oz, hall, hasFloor) {
	const found = new Map();
	const open = new Map(); // runs of the row above that can still grow
	for (let z = 0; z < h; z++) {
		const row = new Map();
		for (let x = 0; x < w;) {
			const v = grown[z * w + x];
			let e = x + 1;
			while (e < w && grown[z * w + e] === v) e++;
			if (v !== FREE) {
				const key = `${v}/${x}/${e}`;
				const rect = open.get(key) ?? [ox + x * CELL, oz + z * CELL, ox + e * CELL, 0];
				rect[3] = oz + (z + 1) * CELL;
				row.set(key, rect);
				if (!open.has(key)) { const id = v === hall ? 'hall' : v; if (!found.has(id)) found.set(id, []); found.get(id).push(rect); }
			}
			x = e;
		}
		open.clear();
		for (const [k, r] of row) open.set(k, r);
	}
	for (const [k, list] of found) found.set(k, list.filter(([x0, z0, x1, z1]) => [0.1, 0.5, 0.9].some(f => hasFloor(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f))));
	return found;
}

/** The rectangles as one mesh, mapped like the room floors, so that patterns run on without a seam. */
export function patch(rects, material, y) {
	const pos = [];
	const uv = [];
	const normal = [];
	for (const [x0, z0, x1, z1] of rects) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z0], [x0, z1], [x1, z1]]) { pos.push(x, y, z); uv.push(x, -z); normal.push(0, 1, 0); }
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
	return new THREE.Mesh(g, material);
}
