// Prints world-space bounds of the optimised models. Usage: node tools/survey.mjs
import fs from 'node:fs';
import {NodeIO, getBounds} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder} from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder': MeshoptDecoder});
for (const f of fs.readdirSync('public/models')) {
	const doc = await io.read(`public/models/${f}`);
	const b = getBounds(doc.getRoot().listScenes()[0]);
	console.log(f.padEnd(18), b.min.map(v => v.toFixed(2)).join(' '), ' → ', b.max.map(v => v.toFixed(2)).join(' '),
		doc.getRoot().listMaterials().map(m => `${m.getName()}:${m.getBaseColorFactor().slice(0, 3).map(v => v.toFixed(2))}`).join(' | ').slice(0, 260));
}
