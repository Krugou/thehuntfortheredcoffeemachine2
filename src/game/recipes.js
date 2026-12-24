import * as THREE from 'three';
import {audio} from './audio.js';
import {lightColumn} from './fx.js';
import {textTexture} from './plan.js';
import {RECIPES} from './text.js';
import {flatDist, makeRng} from './util.js';

/** Three upgrades that the beaten machine leaves behind. Take one and the others are gone. It lasts the whole hunt. */
export class Offer {
	constructor(game, at) {
		this.game = game;
		this.group = new THREE.Group();
		this.t = 0;
		this.cards = [];
		const left = Object.keys(RECIPES).filter(id => !game.recipes.has(id));
		const ids = makeRng(`${game.seed}/${game.level.id}/recipes`).shuffle(left).slice(0, 3);
		for (const spot of this.places(at, ids.length)) {
			const id = ids[this.cards.length];
			const {name, tip, color} = RECIPES[id];
			const object = new THREE.Group();
			const card = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.03), new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: 0.6}));
			card.position.y = 0.95;
			const tex = textTexture([name, tip], {w: 760, h: 200, size: 62, sub: 0.95, color: '#1b0f0a', back: `#${color.toString(16).padStart(6, '0')}`});
			game.rooms.textures.push(tex); // freed with the floor
			const sign = new THREE.Sprite(new THREE.SpriteMaterial({map: tex}));
			sign.scale.set(1.8, 0.474, 1);
			sign.position.y = 1.75;
			object.add(card, sign, lightColumn(color, 0.4, 2.4, 0.4));
			object.position.set(spot.x, 0, spot.z);
			this.group.add(object);
			this.cards.push({id, object, card, x: spot.x, z: spot.z});
		}
	}

	/** Open floor near the machine: apart from each other, and not under the player's feet. */
	places(at, count) {
		const {game} = this;
		const {nav} = game.world;
		const field = nav.field(at.x, at.z);
		const near = nav.cells.filter(i => field[i] < 40).sort((a, b) => field[a] - field[b]).map(i => nav.point(i));
		const spots = [];
		for (const apart of [1.9, 1.2, 0.5]) for (const p of near) {
			if (spots.length === count) return spots;
			if (flatDist(p, game.player.pos) > 1.5 && spots.every(s => flatDist(s, p) >= apart)) spots.push(p);
		}
		return spots;
	}

	update(dt) {
		this.t += dt;
		const p = this.game.player;
		for (const c of this.cards) {
			c.card.rotation.y = this.t * 1.6;
			if (flatDist(c, p.pos) < 0.8 && p.pos.y < 1.4) { this.take(c); return; }
		}
	}

	take(c) {
		const {game} = this;
		const {name, tip, color} = RECIPES[c.id];
		game.recipes.add(c.id);
		for (const o of this.cards) game.fx.emit(new THREE.Vector3(o.x, 1, o.z), {count: o === c ? 30 : 8, color: o === c ? color : 0x888888, speed: 3.5});
		this.cards = [];
		this.group.visible = false;
		audio.power();
		game.banner(name, `${tip}. Yours for the rest of the hunt`);
		game.goal('Take a lift, or the stairs');
		game.think('recipe');
	}
}
