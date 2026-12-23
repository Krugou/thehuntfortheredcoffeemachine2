import * as THREE from 'three';
import {BLENDS} from './text.js';
import {formatTime} from './util.js';

/** The DOM is invisible inside a headset, so the essentials are repeated on two canvas panels. */
export class VrHud {
	constructor(camera) {
		this.group = new THREE.Group();
		camera.add(this.group);
		this.status = panel(512, 160, 0.42);
		this.status.mesh.position.set(0, -0.36, -1);
		this.status.mesh.rotation.x = -0.35;
		this.big = panel(1024, 300, 1.1);
		this.big.mesh.position.set(0, 0.2, -1.6);
		this.group.add(this.status.mesh, this.big.mesh);
		this.group.visible = false;
		this.time = 0;
		this.tick = 0;
	}

	message(title, sub, seconds) {
		this.title = title;
		this.sub = sub;
		this.time = seconds;
		this.dirty = true;
	}

	caption(text, seconds = 3) { if (this.time <= 0) this.message('', text, seconds); }

	update(dt, game) {
		this.group.visible = game.renderer.xr.isPresenting;
		if (!this.group.visible) return;
		this.time -= dt;
		this.big.mesh.visible = this.time > 0;
		if (this.dirty) {
			this.dirty = false;
			this.big.draw(g => {
				g.textAlign = 'center';
				g.font = '90px "Bowlby One", sans-serif';
				g.fillText(this.title, 512, 120, 980);
				g.font = '600 50px "Barlow Condensed", sans-serif';
				// Noir runs to two or three lines.
				const rows = [''];
				for (const word of this.sub.split(' ')) {
					const row = `${rows.at(-1)} ${word}`.trim();
					if (g.measureText(row).width > 960) rows.push(word); else rows[rows.length - 1] = row;
				}
				rows.slice(0, 3).forEach((row, i) => g.fillText(row, 512, (this.title ? 180 : 100) + i * 52));
			});
		}
		this.status.mesh.visible = game.state === 'play';
		this.tick -= dt;
		if (this.tick > 0 || game.state !== 'play') return;
		this.tick = 0.2;
		const c = Math.max(0, Math.ceil(game.player.caffeine));
		this.status.draw(g => {
			g.font = '600 40px "Barlow Condensed", sans-serif';
			g.fillStyle = c < 28 ? '#ff6d5c' : c > 110 ? '#8fd3bd' : '#f6e7cf';
			g.fillText(`${c} mg`, 20, 52);
			g.fillRect(20, 68, (Math.min(c, 150) / 150) * 472, 18);
			g.fillStyle = '#f6e7cf';
			g.textAlign = 'right';
			g.fillText(formatTime(game.time), 492, 52);
			g.textAlign = 'left';
			const line = game.blend ? `${BLENDS[game.blend].name} ${Math.ceil(game.blendTime)}`
				: game.boss ? `Machine: ${Math.ceil(game.boss.hp)}` : document.getElementById('noseword').textContent;
			g.fillText(line, 20, 135, 470);
		});
	}
}

function panel(w, h, width) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d');
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, (width * h) / w), new THREE.MeshBasicMaterial({map: tex, transparent: true, depthTest: false, fog: false, toneMapped: false}));
	mesh.renderOrder = 999;
	const draw = fn => {
		g.clearRect(0, 0, w, h);
		g.fillStyle = '#1b0f0ab0';
		g.beginPath();
		g.roundRect(0, 0, w, h, 24);
		g.fill();
		g.fillStyle = '#f6e7cf';
		g.textAlign = 'left';
		fn(g);
		tex.needsUpdate = true;
	};
	return {mesh, draw};
}
