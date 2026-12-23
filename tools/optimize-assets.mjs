// Shrinks the original game's ~200 MB of glTF into web-sized .glb files.
// Usage: npm run assets [path/to/thehuntfortheredcoffeemachine]
import fs from 'node:fs';
import path from 'node:path';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, meshopt, prune, simplify, textureCompress, weld} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';

const original = process.argv[2] ?? '../thehuntfortheredcoffeemachine';
const src = path.join(original, 'thegame/3d-assets');
const out = 'public/models';
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
	.registerDependencies({'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder});

// [source, output name, triangle ratio, max error relative to the mesh's size]
const jobs = [
	['floors/2ndfloor/2thfloor', '2-floor'], ['floors/2ndfloor/2thwalls', '2-walls'],
	['floors/2ndfloor/2thdoors', '2-doors'], ['floors/2ndfloor/2thlockers', '2-lockers'],
	['floors/2ndfloor/2thpillars', '2-pillars'], ['floors/2ndfloor/2thOutsideDoors', '2-outside'],
	['floors/2ndfloor/2thtuolit', '2-chairs', 0.15, 0.002],
	['objects/sohva/sohva', '2-sofa', 0.04, 0.004], ['objects/bigdesk/bigdesk', '2-desk'],
	['floors/5thfloor/5thfloor', '5-floor'], ['floors/5thfloor/5thwalls', '5-walls'],
	['floors/5thfloor/5thfurnituregroup', '5-furniture', 0.1, 0.02],
	['floors/6thfloor/6thfloor', '6-floor'], ['floors/6thfloor/6thwalls', '6-walls'],
	['floors/6thfloor/6thdoors', '6-doors'],
	['floors/6thfloor/smalldeskAndChairgroup1', '6-desks', 0.08, 0.0006],
	['floors/7thfloor/smalldeskAndChairgroup1', '7-desks', 0.08, 0.0006],
	['floors/7thfloor/smalldeskAndChairgroup2', '7-desks2', 0.08, 0.0006],
	['objects/coffeemachine/coffeemachinetable', '7-table'],
	['objects/kitchen/kitchen', 'kitchen'], ['objects/hissi/hissi', 'elevator'],
	['objects/hissi/hissiup', 'button-up'],
	['objects/low_poly_coffee_machine/scene', 'machine'],
	['objects/tuoli/tuolisizecorrected', 'chair', 0.2, 0.02],
	['redcup/scene', 'redcup', 0.06, 0.02], ['cup/scene', 'cup'], ['flashlight/scene', 'flashlight'],
];
fs.mkdirSync(out, {recursive: true});
for (const [from, to, ratio, error] of jobs) {
	const doc = await io.read(path.join(src, `${from}.gltf`));
	// Hard-edge normals and UVs stop the simplifier from merging vertices. The furniture is
	// untextured, so drop them; three.js flat-shades meshes that have no normals.
	if (ratio) for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives())
		for (const s of p.listSemantics()) if (s !== 'POSITION') p.setAttribute(s, null);
	await doc.transform(
		dedup(), weld(),
		...(ratio ? [simplify({simplifier: MeshoptSimplifier, ratio, error})] : []),
		prune(),
		textureCompress({encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 78}),
		meshopt({encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16}),
	);
	await io.write(`${out}/${to}.glb`, doc);
	let tris = 0;
	for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3;
	console.log(to.padEnd(12), Math.round(tris), 'tris', (fs.statSync(`${out}/${to}.glb`).size / 1024).toFixed(0), 'kB');
}
