import {clamp} from './util.js';

const CELL = 0.5;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Walkable grid flood-filled from the spawn point, so everything placed on it is reachable. */
export class NavGrid {
	constructor(bounds, isFree, start) {
		this.minX = bounds.min.x;
		this.minZ = bounds.min.z;
		this.w = Math.ceil((bounds.max.x - bounds.min.x) / CELL);
		this.h = Math.ceil((bounds.max.z - bounds.min.z) / CELL);
		this.open = new Uint8Array(this.w * this.h);
		this.exits = new Map(); // closed cells with a known way out, such as lift cabs
		const seen = new Uint8Array(this.w * this.h);
		const queue = [this.index(start.x, start.z)];
		seen[queue[0]] = 1;
		this.cells = [];
		for (let q = 0; q < queue.length; q++) {
			const i = queue[q];
			const p = this.point(i);
			if (q > 0 && !isFree(p.x, p.z)) continue;
			this.open[i] = 1;
			this.cells.push(i);
			const x = i % this.w;
			const z = (i / this.w) | 0;
			for (let d = 0; d < 4; d++) {
				const nx = x + DIRS[d][0];
				const nz = z + DIRS[d][1];
				if (nx < 0 || nz < 0 || nx >= this.w || nz >= this.h) continue;
				const n = nz * this.w + nx;
				if (!seen[n]) { seen[n] = 1; queue.push(n); }
			}
		}
		this.queue = new Int32Array(this.w * this.h);
	}

	index(x, z) {
		return clamp(Math.floor((z - this.minZ) / CELL), 0, this.h - 1) * this.w + clamp(Math.floor((x - this.minX) / CELL), 0, this.w - 1);
	}

	point(i) {
		return {x: this.minX + ((i % this.w) + 0.5) * CELL, z: this.minZ + (((i / this.w) | 0) + 0.5) * CELL};
	}

	isOpen(x, z) { return this.open[this.index(x, z)] === 1; }

	/** Everybody inside this area leaves it at `door`, not through the nearest wall. */
	addExit(inside, door) {
		const to = this.snap(door.x, door.z);
		for (let i = 0; i < this.open.length; i++) {
			const p = this.point(i);
			if (!this.open[i] && inside(p.x, p.z)) this.exits.set(i, to);
		}
	}

	/** Nearest open cell; actors can be nudged slightly off the grid. */
	snap(x, z) {
		const i = this.index(x, z);
		if (this.open[i]) return i;
		if (this.exits.has(i)) return this.exits.get(i);
		const cx = i % this.w;
		const cz = (i / this.w) | 0;
		for (let r = 1; r < 14; r++) {
			let best = -1;
			let bestD = Infinity;
			for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
				if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
				const nx = cx + dx;
				const nz = cz + dz;
				if (nx < 0 || nz < 0 || nx >= this.w || nz >= this.h) continue;
				const d = dx * dx + dz * dz;
				if (this.open[nz * this.w + nx] && d < bestD) { bestD = d; best = nz * this.w + nx; }
			}
			if (best >= 0) return best;
		}
		return this.cells[0];
	}

	/** Breadth-first distance (in cells) from a position to everywhere. */
	field(x, z, out = new Uint16Array(this.w * this.h)) {
		out.fill(65535);
		const {queue, open, w} = this;
		let head = 0;
		let tail = 0;
		const s = this.snap(x, z);
		out[s] = 0;
		queue[tail++] = s;
		while (head < tail) {
			const i = queue[head++];
			const d = out[i] + 1;
			const cx = i % w;
			if (cx > 0 && open[i - 1] && out[i - 1] > d) { out[i - 1] = d; queue[tail++] = i - 1; }
			if (cx < w - 1 && open[i + 1] && out[i + 1] > d) { out[i + 1] = d; queue[tail++] = i + 1; }
			if (i >= w && open[i - w] && out[i - w] > d) { out[i - w] = d; queue[tail++] = i - w; }
			if (i + w < open.length && open[i + w] && out[i + w] > d) { out[i + w] = d; queue[tail++] = i + w; }
		}
		return out;
	}

	distance(field, x, z) {
		const d = field[this.snap(x, z)];
		return d === 65535 ? Infinity : d * CELL;
	}

	/** Next waypoint downhill on a field, or null when already there. */
	next(field, x, z) {
		const i = this.snap(x, z);
		if (!this.open[this.index(x, z)]) return this.point(i);
		const cx = i % this.w;
		let best = field[i];
		let bi = -1;
		for (const [dx, dz] of DIRS) {
			const nx = cx + dx;
			if (nx < 0 || nx >= this.w) continue;
			const n = i + dx + dz * this.w;
			if (n < 0 || n >= this.open.length || !this.open[n]) continue;
			if (dx && dz && !(this.open[i + dx] && this.open[i + dz * this.w])) continue;
			const cost = field[n] + (dx && dz ? 0.4 : 0);
			if (cost < best) { best = cost; bi = n; }
		}
		return bi < 0 ? null : this.point(bi);
	}

	/** Random open cell at least `min` metres of walking away from the field's origin. */
	random(rng, field, min = 0, max = Infinity) {
		for (let t = 0; t < 300; t++) {
			const i = this.cells[Math.floor(rng() * this.cells.length)];
			const d = field[i] * CELL;
			if (field[i] !== 65535 && d >= min && d <= max) return this.point(i);
		}
		return this.point(rng.pick ? rng.pick(this.cells) : this.cells[Math.floor(rng() * this.cells.length)]);
	}
}
