import * as THREE from 'three';

/**
 * Cuts box-shaped holes out of a mesh. The original walls are one closed model, so this is how they get new doorways.
 * Each triangle is split along the sides of the box, and whatever is left inside is dropped.
 */
export function cutHoles(mesh, boxes) {
	mesh.updateMatrixWorld(true);
	const {index, attributes: {position}} = mesh.geometry;
	let tris = [];
	// The models store positions as small integers, so they are moved to metres one by one, not in place.
	for (let i = 0; i < (index ?? position).count; i += 3) tris.push([0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld)));
	const bounds = new THREE.Box3();
	for (const box of boxes) {
		const next = [];
		for (const tri of tris) {
			if (!bounds.setFromPoints(tri).intersectsBox(box)) { next.push(tri); continue; }
			let rest = tri;
			for (const axis of ['x', 'y', 'z']) for (const [limit, sign] of [[box.min[axis], 1], [box.max[axis], -1]]) {
				const inner = [];
				const outer = [];
				rest.forEach((a, i) => {
					const b = rest[(i + 1) % rest.length];
					const da = (a[axis] - limit) * sign;
					const db = (b[axis] - limit) * sign;
					(da >= 0 ? inner : outer).push(a);
					if (da >= 0 !== db >= 0) { const p = a.clone().lerp(b, da / (da - db)); inner.push(p); outer.push(p); }
				});
				for (let i = 2; i < outer.length; i++) next.push([outer[0], outer[i - 1], outer[i]]);
				rest = inner;
				if (rest.length < 3) break;
			}
		}
		tris = next;
	}
	const out = new THREE.BufferGeometry().setFromPoints(tris.flat());
	out.applyMatrix4(mesh.matrixWorld.clone().invert());
	out.computeVertexNormals();
	mesh.geometry = out;
	return out;
}
