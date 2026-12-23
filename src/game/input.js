import {audio} from './audio.js';
import {clamp} from './util.js';

const $ = id => document.getElementById(id);

/** Keyboard + mouse, touch, gamepad and WebXR controllers, all feeding the same Player. */
export class Input {
	constructor(game) {
		this.game = game;
		this.canvas = game.renderer.domElement;
		this.mouse = {x: 0, y: 0};
		this.touch = false;
		if (matchMedia('(pointer: coarse)').matches) this.enableTouch();
		const {player} = game;
		const inVr = () => game.renderer.xr.isPresenting;

		addEventListener('keydown', e => {
			if (e.repeat || game.state !== 'play') return;
			if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); game.toggleMap(); return; }
			if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
			player.keys.add(e.code);
			if (e.code === 'KeyQ') player.dive(game);
			if (e.code === 'KeyE' || e.code === 'KeyF') game.sniff();
			if ((e.code === 'Escape' && !this.locked) || e.code === 'KeyP') {
				document.exitPointerLock?.();
				game.pause();
			}
		});
		const skip = () => { if (game.state === 'lift') game.skip?.(); };
		addEventListener('keydown', skip);
		addEventListener('pointerdown', skip);
		addEventListener('keyup', e => player.keys.delete(e.code));
		addEventListener('blur', () => { this.reset(); if (!inVr()) game.pause(); });
		document.addEventListener('visibilitychange', () => { if (document.hidden && !inVr()) game.pause(); });
		document.addEventListener('pointerlockchange', () => {
			const was = this.locked;
			this.locked = document.pointerLockElement === this.canvas;
			if (was && !this.locked && !inVr()) game.pause();
		});
		addEventListener('mousemove', e => {
			this.mouse.x = (e.clientX / innerWidth) * 2 - 1;
			this.mouse.y = (e.clientY / innerHeight) * 2 - 1;
			// Without pointer lock (some embedded browsers) dragging still looks around.
			if (game.state === 'play' && !this.touch && (this.locked || e.buttons)) player.look(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250));
		});
		this.canvas.addEventListener('mousedown', e => {
			if (this.touch || game.state !== 'play') return;
			audio.unlock();
			if (!this.locked) this.lock();
			if (e.button === 0) player.firing = player.tapped = true;
			if (e.button === 1) { e.preventDefault(); player.dive(game); }
			if (e.button === 2) game.sniff();
		});
		addEventListener('mouseup', () => { if (!this.touch) player.firing = false; });
		this.canvas.addEventListener('contextmenu', e => e.preventDefault());
		addEventListener('touchstart', () => this.enableTouch(), {passive: true});
		// Laptops with a touchscreen: touching the mouse or keyboard switches straight back.
		addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') this.disableTouch(); }, {capture: true});
		addEventListener('keydown', () => this.disableTouch(), {capture: true});
		this.bindTouch();
		this.bindVr();
	}

	enableTouch() {
		if (this.touch) return;
		this.touch = true;
		document.body.classList.add('touching');
		// On a phone these share one column with the goals, so that nothing can cover anything.
		document.querySelector('.corner').append($('caffeine'), $('blend'));
		this.game.refreshTitle();
	}

	disableTouch() {
		if (!this.touch) return;
		this.touch = false;
		this.reset();
		document.body.classList.remove('touching');
		$('hud').append($('blend'), $('caffeine'));
		this.game.refreshTitle();
	}

	lock() {
		if (this.touch || this.game.renderer.xr.isPresenting) return;
		try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look instead */ }
	}

	reset() {
		const p = this.game.player;
		p.keys.clear();
		p.firing = false;
		p.move.x = p.move.y = 0;
		this.stick = this.looker = null;
		$('stick').style.display = 'none';
	}

	// ------------------------------------------------------------------ touch

	bindTouch() {
		const {game} = this;
		const {player} = game;
		const ring = $('stick');
		const knob = ring.firstElementChild;
		this.canvas.addEventListener('pointerdown', e => {
			if (e.pointerType !== 'touch' || game.state !== 'play') return;
			if (e.clientX < innerWidth / 2 && !this.stick) {
				this.stick = {id: e.pointerId, x: e.clientX, y: e.clientY};
				Object.assign(ring.style, {display: 'block', left: `${e.clientX}px`, top: `${e.clientY}px`});
			} else this.looker ??= {id: e.pointerId, x: e.clientX, y: e.clientY};
		});
		addEventListener('pointermove', e => {
			if (e.pointerId === this.stick?.id) {
				const dx = e.clientX - this.stick.x;
				const dy = e.clientY - this.stick.y;
				const k = Math.min(1, 50 / Math.max(1, Math.hypot(dx, dy)));
				player.move.x = (dx * k) / 50;
				player.move.y = (-dy * k) / 50;
				knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
			} else if (e.pointerId === this.looker?.id) {
				player.look((e.clientX - this.looker.x) * 2.6, (e.clientY - this.looker.y) * 2.6);
				this.looker.x = e.clientX;
				this.looker.y = e.clientY;
			}
		});
		const end = e => {
			if (e.pointerId === this.stick?.id) {
				this.stick = null;
				player.move.x = player.move.y = 0;
				ring.style.display = 'none';
				knob.style.transform = '';
			}
			if (e.pointerId === this.looker?.id) this.looker = null;
			if (e.pointerId === this.trigger) { this.trigger = null; player.firing = false; }
		};
		addEventListener('pointerup', end);
		addEventListener('pointercancel', end);
		// Holding Fire also aims, so one thumb can do both.
		$('t-fire').addEventListener('pointerdown', e => {
			this.trigger = e.pointerId;
			player.firing = true;
			this.looker = {id: e.pointerId, x: e.clientX, y: e.clientY};
		});
		$('t-jump').addEventListener('pointerdown', () => player.jump(game));
		$('t-dive').addEventListener('pointerdown', () => player.dive(game));
		$('t-sniff').addEventListener('pointerdown', () => game.sniff());
		$('t-map').addEventListener('click', () => game.toggleMap());
		$('t-pause').addEventListener('click', () => game.pause());
	}

	// ------------------------------------------------------------------ WebXR

	bindVr() {
		const {game} = this;
		const {xr} = game.renderer;
		this.hands = [0, 1].map(i => {
			const c = xr.getController(i);
			game.player.rig.add(c);
			c.addEventListener('connected', e => { c.userData.source = e.data; this.assignHands(); });
			c.addEventListener('disconnected', () => { c.userData.source = null; });
			c.addEventListener('selectstart', () => {
				if (game.state === 'lift') { game.skip?.(); return; }
				if (game.state === 'end' && game.vrWait < 0) { game.leave(); game.begin(); return; }
				if (c === this.right) game.player.firing = true; else game.sniff();
			});
			c.addEventListener('selectend', () => { if (c === this.right) game.player.firing = false; });
			c.addEventListener('squeezestart', () => (c === this.right ? game.player.jump(game) : game.player.dive(game)));
			return c;
		});
		xr.addEventListener('sessionend', () => {
			game.player.toFlat();
			game.resize();
			game.pause();
		});
	}

	assignHands() {
		if (!this.game.renderer.xr.isPresenting || !this.game.player.gun) return;
		this.right = this.hands.find(c => c.userData.source?.handedness === 'right') ?? this.hands.find(c => c.userData.source) ?? this.hands[0];
		this.left = this.hands.find(c => c !== this.right);
		this.game.player.toXr(this.right, this.left);
	}

	async enterVr() {
		const {game} = this;
		if (!game.ready) return;
		try {
			audio.unlock();
			const session = await navigator.xr.requestSession('immersive-vr', {optionalFeatures: ['local-floor', 'bounded-floor']});
			await game.renderer.xr.setSession(session);
			this.assignHands();
			game.begin();
		} catch (err) {
			console.error(err);
			$('seedline').textContent = 'VR did not start. Check that your headset is connected.';
		}
	}

	rumble(strength, ms) {
		if (!this.game.renderer.xr.isPresenting) return;
		this.right?.userData.source?.gamepad?.hapticActuators?.[0]?.pulse?.(strength, ms);
	}

	// ------------------------------------------------------------------ polled devices

	poll(dt) {
		const {game} = this;
		game.vrWait = (game.vrWait ?? 0) - dt;
		if (game.renderer.xr.isPresenting) this.pollVr(); else this.pollPad(dt);
	}

	pollVr() {
		const {game} = this;
		const {player} = game;
		for (const c of this.hands) {
			const pad = c.userData.source?.gamepad;
			if (!pad) continue;
			const x = pad.axes[2] ?? pad.axes[0] ?? 0;
			const y = pad.axes[3] ?? pad.axes[1] ?? 0;
			if (c === this.left) {
				player.move.x = Math.abs(x) > 0.15 ? x : 0;
				player.move.y = Math.abs(y) > 0.15 ? -y : 0;
				continue;
			}
			if (Math.abs(x) > 0.7 && !this.snapped) { this.snapped = true; player.yaw -= Math.sign(x) * (Math.PI / 6); }
			if (Math.abs(x) < 0.3) this.snapped = false;
			if (pad.buttons[4]?.pressed && game.state === 'play') player.jump(game);
		}
	}

	pollPad(dt) {
		const {game} = this;
		const {player} = game;
		const pad = navigator.getGamepads?.().find(g => g?.connected && g.mapping === 'standard');
		if (!pad || this.touch || game.state !== 'play') return;
		const dead = v => (Math.abs(v) > 0.16 ? v : 0);
		if (pad.axes.some(dead) || pad.buttons.some(b => b.pressed)) this.usingPad = true;
		if (!this.usingPad) return;
		player.move.x = dead(pad.axes[0]);
		player.move.y = -dead(pad.axes[1]);
		player.look(dead(pad.axes[2]) * dt * 1300, dead(pad.axes[3]) * dt * 1000);
		const fire = !!pad.buttons[7]?.pressed;
		if (fire !== this.padFire) { player.firing = fire; this.padFire = fire; }
		if (pad.buttons[0]?.pressed) player.jump(game);
		if (pad.buttons[1]?.pressed) player.dive(game);
		if (pad.buttons[2]?.pressed) game.sniff();
		const map = !!pad.buttons[8]?.pressed;
		if (map && !this.padMap) game.toggleMap();
		this.padMap = map;
	}
}
