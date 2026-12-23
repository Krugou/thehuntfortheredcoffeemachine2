import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setPath('./models/').setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

/** Loads a model once; every call resolves to a fresh clone sharing its geometry. */
export async function loadModel(name) {
	if (!cache.has(name)) {
		cache.set(name, loader.loadAsync(`${name}.glb`).then(gltf => {
			gltf.scene.traverse(o => {
				if (!o.isMesh) return;
				if (!o.geometry.attributes.normal) o.material.flatShading = true;
				o.material.side = THREE.DoubleSide;
				if (o.material.transmission) {
					// Transmission needs an extra scene pass; plain glass looks fine here.
					o.material.transmission = 0;
					o.material.transparent = true;
					o.material.opacity = 0.55;
				}
				o.material.metalness = Math.min(o.material.metalness, 0.35);
			});
			return gltf.scene;
		}).catch(err => { cache.delete(name); throw err; }));
	}
	return (await cache.get(name)).clone();
}

/** Wraps a model so that it stands on y=0, centred, `height` metres tall. */
export function normalise(model, height) {
	model.updateMatrixWorld(true);
	const box = new THREE.Box3().setFromObject(model, true);
	const size = box.getSize(new THREE.Vector3());
	const centre = box.getCenter(new THREE.Vector3());
	const wrap = new THREE.Group();
	const s = height / size.y;
	const inner = new THREE.Group();
	inner.scale.setScalar(s);
	inner.position.set(-centre.x * s, -box.min.y * s, -centre.z * s);
	inner.add(model);
	wrap.add(inner);
	return wrap;
}

export function ownMaterials(root) {
	const map = new Map();
	root.traverse(o => {
		if (!o.isMesh) return;
		if (!map.has(o.material)) map.set(o.material, o.material.clone());
		o.material = map.get(o.material);
	});
	return [...map.values()];
}
