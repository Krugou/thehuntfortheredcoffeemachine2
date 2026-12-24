// Dev-only: contact sheets for finding visual bugs. Each tile is one view; pixels that change when only the depth precision changes flicker in play and are painted magenta.
//   const S = await import('/tools/sheet.js'); await S.rooms(hunt, 0, 0)   // floor index, page
import * as L from './look.js';
const TW = 480, TH = 300, COLS = 3, ROWS = 3;
let sheet;
function grab(game, near) {
	const {renderer: r, scene, camera: c} = game;
	const old = c.near;
	c.near = near ?? old;
	c.updateProjectionMatrix();
	for (const l of game.shade) l.intensity = game.ambient.intensity * l.userData.part;
	r.setRenderTarget(null);
	r.render(scene, c);
	c.near = old;
	c.updateProjectionMatrix();
	const k = document.createElement('canvas');
	k.width = TW; k.height = TH;
	const g = k.getContext('2d', {willReadFrequently: true});
	g.imageSmoothingEnabled = false;
	g.drawImage(r.domElement, 0, 0, TW, TH);
	return g;
}
export function begin() {
	sheet ??= document.body.appendChild(document.createElement('canvas'));
	sheet.width = TW * COLS; sheet.height = TH * ROWS;
	sheet.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9999';
	sheet.hidden = false;
	sheet.n = 0;
}
export function hide() { if (sheet) sheet.style.display = 'none'; }
export function tile(game, label) {
	const c = game.camera;
	c.aspect = TW / TH;
	const a = grab(game);
	const image = a.getImageData(0, 0, TW, TH);
	const same = grab(game).getImageData(0, 0, TW, TH).data;
	let bad = 0;
	for (const near of [0.0826, 0.086]) {
		const b = grab(game, near).getImageData(0, 0, TW, TH).data;
		for (let i = 0; i < b.length; i += 4) {
			const d = Math.max(Math.abs(b[i] - image.data[i]), Math.abs(b[i + 1] - image.data[i + 1]), Math.abs(b[i + 2] - image.data[i + 2]));
			if (d > 14 && same[i] === image.data[i] && image.data[i + 1] !== 1) { image.data[i] = 255; image.data[i + 1] = 1; image.data[i + 2] = 255; bad++; }
		}
	}
	const g = sheet.getContext('2d');
	const x = (sheet.n % COLS) * TW, y = Math.floor(sheet.n / COLS) * TH;
	g.putImageData(image, x, y);
	g.font = '20px sans-serif';
	g.fillStyle = '#000'; g.fillRect(x, y, 190, 26);
	g.fillStyle = '#fff'; g.fillText(`${label} ${bad || ''}`, x + 5, y + 20);
	sheet.n++;
	return bad;
}
/** A page of rooms, seen from the far corner with the lights up. Returns the flickering pixels per room. */
export async function rooms(game, index, page = 0, light = 2.2) {
	if (game.levelIndex !== index || game.state !== 'play') await L.floor(game, index);
	begin();
	const out = {};
	const list = game.world.rooms.slice(page * 9, page * 9 + 9);
	for (const r of list) {
		L.room(game, r.no);
		const old = game.ambient.intensity;
		game.ambient.intensity = Math.max(old, light);
		out[r.no] = tile(game, r.no);
		game.ambient.intensity = old;
	}
	return JSON.stringify([Math.ceil(game.world.rooms.length / 9), out]);
}
/** Flicker count for every room on a floor, looking four ways, without pictures. */
export async function flicker(game, index) {
	await L.floor(game, index);
	begin();
	const out = [];
	for (const r of game.world.rooms) {
		L.room(game, r.no);
		game.ambient.intensity = 2.2;
		const yaw = game.player.yaw;
		for (let k = 0; k < 4; k++) {
			game.player.yaw = yaw + k * Math.PI / 2;
			L.step(game, 0.02);
			sheet.n = 0;
			const bad = tile(game, r.no);
			if (bad > 25) out.push([`${r.no}/${k}`, bad]);
		}
	}
	hide();
	return out.sort((a, b) => b[1] - a[1]).map(o => o.join(' ')).join(', ');
}
/** The whole floor from above, cut at y = `cut`, in two halves. Shows gaps between room floors and walls. */
export async function above(game, index, cut = 1.9, zoom = null) {
	if (game.levelIndex !== index || game.state !== 'play') await L.floor(game, index);
	begin();
	const {OrthographicCamera} = await import('three');
	const {min, max} = game.world.bounds;
	const w = max.x - min.x, l = max.z - min.z;
	const g = sheet.getContext('2d');
	const r = game.renderer;
	const old = game.ambient.intensity, fog = game.scene.fog;
	game.ambient.intensity = 5; game.scene.fog = null;
	const parts = zoom ? [zoom] : [[min.x, min.z, max.x, min.z + l / 2], [min.x, min.z + l / 2, max.x, max.z]];
	parts.forEach(([x0, z0, x1, z1], i) => {
		// long side (z) across the screen
		const cw = r.domElement.width, ch = r.domElement.height;
		let hw = (z1 - z0) / 2, hh = (x1 - x0) / 2;
		const boxH = parts.length > 1 ? 450 : 900;
		if (hw / hh > 1440 / boxH) hh = hw * boxH / 1440; else hw = hh * 1440 / boxH;
		const c = new OrthographicCamera(-hw, hw, hh, -hh, 0.01, cut + 1);
		c.position.set((x0 + x1) / 2, cut, (z0 + z1) / 2);
		c.up.set(1, 0, 0);
		c.lookAt(c.position.x, 0, c.position.z);
		r.setRenderTarget(null);
		r.render(game.scene, c);
		g.drawImage(r.domElement, 0, 0, cw, ch, 0, i * 450, 1440, boxH);
	});
	game.ambient.intensity = old; game.scene.fog = fog;
	return [min.x, min.z, max.x, max.z].map(v => v.toFixed(1)).join();
}
/** Named views on one sheet: [['D606', 1], ...] is room and quarter turn, as `flicker` prints them. */
export async function views(game, index, list, lit = true) {
	if (game.levelIndex !== index || game.state !== 'play') await L.floor(game, index);
	begin();
	const out = [];
	for (const [no, k = 0] of list) {
		L.room(game, no);
		game.player.yaw += k * Math.PI / 2;
		L.step(game, 0.02);
		if (lit) game.ambient.intensity = 2.2;
		out.push(`${no}/${k} ${tile(game, `${no}/${k}`)} at ${game.player.pos.x.toFixed(1)},${game.player.pos.z.toFixed(1)}`);
	}
	return out.join('; ');
}
export {L};
