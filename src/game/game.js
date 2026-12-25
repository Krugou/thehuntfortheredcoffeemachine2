import * as THREE from 'three';
import {animateMachine, buildMachine, Chair, Machine, Mimic, Printer} from './actors.js';
import {audio} from './audio.js';
import {Boss} from './boss.js';
import {Fx, lightColumn, Post} from './fx.js';
import {bestRun, Ghost, Recorder} from './ghost.js';
import {Input} from './input.js';
import {drawLatte} from './latte.js';
import {loadModel, normalise} from './models.js';
import {drawPlan} from './plan.js';
import {Player} from './player.js';
import {Offer} from './recipes.js';
import {Rooms} from './specials.js';
import {BLENDS, CASE, MEDALS, MUTATORS, RECIPES, TAUNTS} from './text.js';
import {Climb, Ride} from './transit.js';
import {clamp, COLORS, damp, FESTIVE, flatDist, formatTime, makeRng, storage, todaySeed} from './util.js';
import {VrHud} from './vrhud.js';
import {makeBean, World} from './world.js';

const $ = id => document.getElementById(id);
const pickLine = list => list[Math.floor(Math.random() * list.length)];
const setRows = (el, rows) => el.replaceChildren(...rows.flatMap(row => row.map((text, i) => {
	const node = document.createElement(i ? 'dd' : 'dt');
	node.textContent = text;
	return node;
})));

const LEVELS = [
	{id: 2, name: 'Floor 2', hp: 16, chairs: 9, printers: 2, mimics: 2, cups: 16, reach: 55},
	{id: 5, name: 'Floor 5', hp: 24, chairs: 12, printers: 3, mimics: 3, cups: 16, reach: 75},
	{id: 6, name: 'Floor 6', hp: 30, chairs: 13, printers: 3, mimics: 3, cups: 16, reach: 85},
	{id: 7, name: 'Floor 7', hp: 36, chairs: 14, printers: 4, mimics: 3, cups: 13},
	{id: 8, name: 'Floor ∞', boss: true},
];
const LOOK = {
	blackout: {sky: 0x050304, ambient: 0.16, fog: 0.055, a: 0x8fa3c8, b: 0x2a1c14, torch: 14},
	disco: {sky: 0x12061c, ambient: 0.8, fog: 0.02, a: 0xff66cc, b: 0x3322aa, torch: 2.5},
	moon: {sky: 0x0a0f26, ambient: 2.6, fog: 0.004, a: 0xc4d2ff, b: 0x6b5a70, torch: 5},
	mimics: {sky: 0x1a0c06, ambient: 1.3, fog: 0.024, a: 0xffd9a8, b: 0x5a3826, torch: 6},
	flood: {sky: 0x1b130c, ambient: 1.1, fog: 0.02, a: 0xffe9c9, b: 0x5a4836, torch: 4},
	ride: {sky: 0x0a0605, ambient: 0.9, fog: 0, a: 0xffe6c8, b: 0x4a3024, torch: 2},
	stairs: {sky: 0x140b08, ambient: 0.75, fog: 0.03, a: 0xffdcb8, b: 0x3a2822, torch: 6},
	boss: {sky: 0x1c0a1e, ambient: 1.9, fog: 0, a: 0xffd8c0, b: 0x7a3038, torch: 5},
};
const up = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
const shotGeo = new THREE.IcosahedronGeometry(0.06, 1);
const shotMat = new THREE.MeshStandardMaterial({color: 0x8a4a1c, emissive: 0xa35a20, emissiveIntensity: 0.9});
const beatMat = new THREE.MeshBasicMaterial({color: 0xff5ad0});

export class Game {
	constructor(canvas) {
		this.renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
		this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
		this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
		this.renderer.toneMappingExposure = 1.15;
		this.renderer.xr.enabled = true;
		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.08, 400);
		this.player = new Player(this.camera);
		this.fx = new Fx();
		this.ambient = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
		// Two faint lights from opposite sides, so that walls meeting in a corner never have the same shade. They follow the ambient light.
		this.shade = [[0xfff0dc, 0.34, 0.8, 0.5, 0.35], [0xc8d8ff, 0.24, -0.3, -0.45, -0.9]].map(([color, part, ...at]) => {
			const l = new THREE.DirectionalLight(color, 0);
			l.position.set(...at);
			l.userData.part = part;
			this.scene.add(l);
			return l;
		});
		this.scene.add(this.player.rig, this.fx.group, this.ambient);
		this.post = new Post(this.renderer, this.scene, this.camera);
		this.discoLights = [0xff2a6d, 0x05d9e8, 0xffe14d].map(c => {
			const l = new THREE.PointLight(c, 0, 16, 1.2);
			this.scene.add(l);
			return l;
		});
		// Always in the scene: adding lights later would recompile every material.
		this.cabLight = new THREE.PointLight(0xffe2b8, 0, 12, 1.4);
		this.scene.add(this.cabLight);
		this.actors = [];
		this.shots = [];
		this.items = [];
		this.run = 0;
		this.state = 'title';
		this.token = 0;
		this.lines = [];
		this.told = new Set();
		this.recipes = new Set();
		this.clock = 0;
		this.slowmo = 1;
		this.hurt = 0;
		this.gravityScale = 1;
		this.last = performance.now();
		const params = new URLSearchParams(location.search);
		this.seed = (params.get('seed') ?? '').replace(/[^\w-]/g, '').slice(0, 24) || todaySeed();
		this.rival = clamp(Number(params.get('beat')) || 0, 0, 36000);
	}

	async boot() {
		this.input = new Input(this);
		this.vrHud = new VrHud(this.camera);
		this.bindMenus();
		addEventListener('resize', () => this.resize());
		this.resize();
		this.renderer.setAnimationLoop(() => this.frame());
		this.refreshTitle();
		try {
			await Promise.all([this.player.build(), this.buildTitleScene()]);
			this.ready = true;
			$('start').disabled = false;
			this.refreshTitle();
			if (await navigator.xr?.isSessionSupported?.('immersive-vr').catch(() => false)) $('vr').hidden = false;
		} catch (err) {
			console.error(err);
			$('start').textContent = 'Could not load. Reload the page.';
		}
	}

	bindMenus() {
		$('start').disabled = true;
		$('start').textContent = 'Heating water…';
		$('start').onclick = () => this.begin();
		$('again').onclick = () => { this.leave(); this.begin(); };
		$('resume').onclick = () => this.resume();
		$('quit').onclick = () => { this.leave(); this.show('title'); };
		$('shuffle').onclick = () => {
			this.seed = Math.random().toString(36).slice(2, 8);
			this.rival = 0;
			this.refreshTitle();
		};
		$('vr').onclick = () => this.input.enterVr();
		$('resetscores').onclick = () => {
			if (!confirm('Reset your best times and ghost runs? Commendations are kept.')) return;
			storage.set('scores', []);
			storage.set('ghosts', {});
			this.refreshTitle();
		};
		$('volume').value = audio.volume;
		$('volume').oninput = e => audio.setVolume(Number(e.target.value));
		$('sens').value = this.player.sens;
		$('sens').oninput = e => { this.player.sens = Number(e.target.value); storage.set('sens', this.player.sens); };
		$('calm').checked = this.player.calm;
		$('calm').onchange = e => { this.player.calm = e.target.checked; storage.set('calm', this.player.calm); };
		$('share').onclick = async () => {
			const url = `${location.origin}${location.pathname}?seed=${encodeURIComponent(this.seed)}&beat=${this.time.toFixed(1)}`;
			try {
				await navigator.clipboard.writeText(url);
				$('share').textContent = 'Link copied';
			} catch { prompt('Copy this link', url); }
		};
		$('save').onclick = () => {
			const a = document.createElement('a');
			a.download = `latte-art-${this.seed}.png`;
			a.href = $('latte').toDataURL('image/png');
			a.click();
		};
	}

	refreshTitle() {
		$('updated').hidden = !__UPDATE__;
		if (__UPDATE__) {
			$('updatedate').textContent = new Date(__UPDATE__.date).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});
			$('updatedate').dateTime = __UPDATE__.date;
			$('updatetext').textContent = __UPDATE__.text;
		}
		const best = bestRun(this.seed);
		$('seedline').textContent = (this.rival
			? `You have been challenged on hunt ${this.seed}. Beat ${formatTime(this.rival)}.`
			: this.seed === todaySeed() ? `Today's hunt, ${this.seed}. Everyone gets the same one.` : `Hunt ${this.seed}.`) + (best ? ` Your ghost will race you: ${formatTime(best.time)}.` : '');
		setRows($('controls'), document.body.classList.contains('touching')
			? [['Left thumb', 'move'], ['Right thumb', 'look'], ['Sniff', 'show the way']]
			: [['WASD', 'move'], ['Mouse', 'look and shoot'], ['Space', 'jump'], ['Q', 'dive in slow motion'], ['E', 'sniff out the way'], ['M', 'floor plan'], ['Shift', 'walk'], ['Esc', 'pause']]);
		if (this.ready) $('start').textContent = document.body.classList.contains('touching') ? 'Play with touch' : 'Play with keyboard and mouse';
		const won = storage.get('medals', []).filter(id => MEDALS[id]);
		$('medalcount').textContent = `Commendations: ${won.length} of ${Object.keys(MEDALS).length}`;
		$('medals').replaceChildren(...Object.entries(MEDALS).map(([id, [name, how]]) => {
			const li = document.createElement('li');
			li.className = won.includes(id) ? 'won' : '';
			const b = document.createElement('b');
			b.textContent = name;
			li.append(b, ` ${how}${won.includes(id) ? ' (done)' : ''}`);
			return li;
		}));
		const scores = storage.get('scores', []);
		$('scores').replaceChildren(...(scores.length ? scores : [null]).slice(0, 5).map(s => {
			const li = document.createElement('li');
			li.textContent = s ? `${formatTime(s.time)} on ${s.seed}` : 'None yet. The machine is winning.';
			return li;
		}));
	}

	async buildTitleScene() {
		this.titleScene = new THREE.Scene();
		this.titleScene.background = new THREE.Color(0xc91d1b);
		this.titleCam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
		const floor = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x8f100f}));
		floor.position.y = -0.01;
		const key = new THREE.DirectionalLight(0xfff0dd, 3.4);
		key.position.set(-2, 3, 4);
		this.titleBeans = Array.from({length: 14}, (_, i) => {
			const b = makeBean(0.07);
			b.userData = {a: i * 0.45, r: 0.95 + (i % 3) * 0.12, y: 0.12 + ((i * 7) % 14) * 0.025};
			return b;
		});
		const rig = await buildMachine();
		this.titleScene.add(rig.root, floor, key, new THREE.HemisphereLight(0xffe8d8, 0x8a1010, 2.2), ...this.titleBeans);
		this.titleRig = rig;
	}

	show(screen) {
		this.state = screen;
		document.body.dataset.screen = screen;
		if (screen === 'title') this.refreshTitle();
		if (screen === 'pause') $('recipes').textContent = this.recipes.size ? `Recipes: ${[...this.recipes].map(id => `${RECIPES[id].name} (${RECIPES[id].tip.toLowerCase()})`).join(', ')}` : '';
	}

	resize() {
		const w = innerWidth;
		const h = innerHeight;
		this.camera.aspect = w / h;
		this.camera.fov = w < h ? 88 : 75;
		this.camera.updateProjectionMatrix();
		if (this.renderer.xr.isPresenting) return;
		this.renderer.setSize(w, h, false);
		this.post.resize(w, h);
	}

	// ---------------------------------------------------------------- run flow

	begin() {
		if (!this.ready) return;
		audio.unlock();
		this.input.lock();
		const rng = makeRng(this.seed);
		this.plan = ['blackout', ...rng.shuffle(['disco', 'moon', 'mimics', 'flood']).slice(0, 3), 'boss'];
		this.time = 0;
		this.naps = 0;
		this.fired = 0;
		this.landed = 0;
		this.chairs = 0;
		this.orders = 0;
		this.clues = 0;
		this.printers = 0;
		this.climbs = 0;
		this.chain = 0;
		this.recipes = new Set();
		this.medals = [];
		this.recorder = new Recorder();
		this.best = bestRun(this.seed);
		this.roomsSeen = 0;
		this.beansBurst = 0;
		this.damage = 0;
		this.interlude = null;
		this.paths = [];
		this.finished = false;
		this.told = new Set();
		this.player.caffeine = 85;
		$('share').textContent = 'Copy challenge link';
		this.goTo(0);
	}

	leave() {
		this.token++;
		this.run++;
		this.interlude = null;
		this.toggleMap(false);
		this.fade(false);
		this.clearLevel();
		this.input.reset();
		audio.halted = false;
		audio.play(null);
		audio.near(null, 0);
		audio.rain(0);
		this.hush();
	}

	/** Removes the floor. `keep` is the lift the player is standing in. */
	clearLevel({keep = null} = {}) {
		this.rooms?.dispose();
		if (keep) {
			keep.group.removeFromParent();
			this.world.cabs = this.world.cabs.filter(c => c !== keep);
		}
		this.world?.dispose();
		for (const a of this.actors) a.object.removeFromParent();
		for (const i of this.items) i.object.removeFromParent();
		for (const s of this.shots) s.mesh.removeFromParent();
		this.boss?.clear();
		this.boss?.group.removeFromParent();
		this.beacon?.removeFromParent();
		this.tide?.removeFromParent();
		this.offer?.group.removeFromParent();
		this.ghost?.dispose();
		this.offer = this.ghost = null;
		this.world = this.boss = this.machine = this.beacon = this.tide = this.rooms = this.playerField = null;
		this.actors = [];
		this.items = [];
		this.shots = [];
		this.cleared = false;
		this.fx.clear();
		this.lamp(0, 0, 0, 0);
		for (const l of this.discoLights) l.intensity = 0;
	}

	get levels() { return LEVELS; }
	get level() { return LEVELS[this.levelIndex]; }

	async build(index) {
		const level = LEVELS[index];
		const world = new World();
		return level.boss ? world.loadArena() : world.load(level.id, {openSky: this.plan[index] === 'moon', dark: this.plan[index] === 'blackout', seed: this.seed});
	}

	/** Starts on a floor from its chapter card. Later floors are reached by lift or stairs. */
	async goTo(index) {
		const run = ++this.run;
		this.interlude = null;
		this.fade(false);
		this.show('lift');
		$('liftnum').textContent = LEVELS[index].boss ? '∞' : LEVELS[index].id;
		const [chapter, opening] = CASE.lift[index];
		$('chapter').textContent = chapter;
		$('lifttext').textContent = opening;
		this.hush();
		audio.say(opening, 'detective');
		this.asleep = false;
		audio.near(null, 0);
		audio.ding();
		this.vrHud.message(chapter, opening, 6);
		this.clearLevel();
		// Time to read the chapter card. Any key or click skips it.
		const shown = new Promise(r => { this.skip = r; setTimeout(r, 8500); });
		try {
			const world = await this.build(index);
			if (run !== this.run) return;
			await this.arrive(index, world, {pos: world.spawn, yaw: world.spawnYaw});
			await shown;
			if (run !== this.run) return;
			this.show('play');
			this.last = performance.now();
			this.announce();
			// Tabbed away during the chapter card: wait for the player.
			if (document.hidden && !this.renderer.xr.isPresenting) this.pause();
		} catch (err) { this.stuck(err); }
	}

	/** Puts a loaded floor around the player. Resolves to false when the run was left meanwhile. */
	async arrive(index, world, {pos, yaw}) {
		const token = ++this.token;
		const level = LEVELS[index];
		this.clearLevel();
		this.levelIndex = index;
		this.world = world;
		this.mutator = this.plan[index];
		this.gravityScale = this.mutator === 'moon' ? 0.26 : 1;
		this.scene.add(world.group);
		this.player.scale = 1;
		const {pitch} = this.player;
		this.player.teleport(pos, yaw);
		if (this.interlude) this.player.pitch = pitch;
		this.blend = null;
		this.path = [];
		if (!level.boss) { this.paths.push(this.path); this.recorder.floor(); }
		this.applyLook(this.mutator);
		if (level.boss) await this.populateArena(token);
		else await this.populate(level, makeRng(`${this.seed}/${level.id}`), token);
		if (token !== this.token) return false;
		const old = !level.boss && this.best?.floors[index];
		if (old?.path?.length) { this.ghost = new Ghost(old); this.scene.add(this.ghost.group); }
		this.player.caffeine = Math.max(this.player.caffeine, 60);
		$('floor').textContent = level.name;
		return true;
	}

	announce() {
		const level = this.level;
		this.goal(level.boss ? 'Aim for the eyes. Jump the waves.' : 'Find the red machine');
		audio.play(level.boss ? 'boss' : this.mutator === 'disco' ? 'disco' : this.world.def.music);
		if (level.boss) {
			for (const c of this.world.cabs) if (!c.gone) c.launch();
			this.banner('Floor infinity', 'This floor is not on the floor plan');
			this.narrate(CASE.scene.boss);
			this.say(pickLine(TAUNTS.boss), true, true);
		} else {
			this.banner(MUTATORS[this.mutator].name, MUTATORS[this.mutator].tip);
			this.narrate(CASE.scene[this.mutator]);
		}
	}

	/** The lift cab and the stairwell are small worlds of their own, between two floors. */
	enterInterlude(world, look) {
		this.token++;
		this.world = world;
		this.scene.add(world.group);
		this.mutator = null;
		this.gravityScale = 1;
		this.blend = null;
		this.applyLook(look);
		this.bannerTime = 0;
		audio.near(null, 0);
	}

	endInterlude() {
		this.interlude = null;
		this.announce();
	}

	lamp(x, y, z, intensity, color = 0xffe2b8) {
		this.cabLight.position.set(x, y, z);
		this.cabLight.intensity = intensity;
		this.cabLight.color.set(color);
	}

	fade(on) { $('fade').classList.toggle('on', on); }

	stuck(err) {
		console.error(err);
		this.show('lift');
		$('chapter').textContent = 'The trail went cold';
		$('lifttext').textContent = 'The next floor did not load. Check your connection and reload the page.';
	}

	applyLook(name) {
		const l = LOOK[name];
		this.scene.background = new THREE.Color(l.sky);
		this.scene.fog = l.fog ? new THREE.FogExp2(l.sky, l.fog) : null;
		this.ambient.color.set(l.a);
		this.ambient.groundColor.set(l.b);
		this.ambient.intensity = l.ambient;
		this.flashNow = 0;
		this.torchPower = l.torch;
	}

	async populate(level, rng, token) {
		const {nav, spawn} = this.world;
		const fromSpawn = nav.field(spawn.x, spawn.z);
		this.playerField = nav.field(spawn.x, spawn.z);
		const add = a => {
			if (token !== this.token) return;
			this.actors.push(a);
			this.scene.add(a.object);
		};
		// Positions are drawn synchronously so a seed always gives the same layout.
		const used = [];
		const spot = (min, max) => { const p = nav.random(rng, fromSpawn, min, max); used.push(p); return p; };
		const jobs = [Machine.create(this, spot(24, level.reach), level.hp).then(a => { add(a); if (token === this.token) this.machine = a; })];
		const mimics = this.mutator === 'mimics' ? 8 : level.mimics;
		for (let i = 0; i < mimics; i++) jobs.push(Mimic.create(this, spot(12)).then(add));
		for (let i = 0; i < level.chairs; i++) jobs.push(Chair.create(this, spot(9)).then(add));
		for (let i = 0; i < level.cups; i++) jobs.push(this.addItem('cup', spot(3)));
		// Special blends are kept in storage rooms, where the floor has them.
		const extra = makeRng(`${this.seed}/${level.id}/rooms`);
		const stores = extra.shuffle(this.world.rooms.filter(r => r.kind === 'store'));
		for (const kind of rng.shuffle(Object.keys(BLENDS)).slice(0, 3)) {
			const anywhere = spot(7);
			jobs.push(this.addItem(kind, stores.pop()?.spot ?? anywhere));
		}
		this.rooms = new Rooms(this, this.world, extra);
		this.placePrinters(level.printers, fromSpawn, [...used, ...this.world.rooms.map(r => r.spot)]).forEach(add);
		await Promise.all(jobs);
		if (token === this.token) this.world.dressing.tracks(this.machine.pos);
		if (this.mutator !== 'flood' || token !== this.token) return;
		const size = this.world.bounds.getSize(new THREE.Vector3());
		const mid = this.world.bounds.getCenter(new THREE.Vector3());
		this.tide = new THREE.Mesh(new THREE.PlaneGeometry(size.x, size.z).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({color: 0xb88a5e, transparent: true, opacity: 0.88, roughness: 0.12}));
		this.tide.position.set(mid.x, -0.3, mid.z);
		this.scene.add(this.tide);
		this.tideClock = 0;
	}

	/** Printers stand in open floor, clear of everything else. They have their own dice, and block the way until they are scrapped. */
	placePrinters(count, field, used) {
		const rng = makeRng(`${this.seed}/${this.level.id}/printers`);
		const {nav, lifts, stairs} = this.world;
		const list = [];
		for (let i = 0; i < 200 && list.length < count; i++) {
			const p = nav.random(rng, field, 14);
			if (!nav.roomy(p.x, p.z, 1) || used.some(o => flatDist(o, p) < 1.7) || [...lifts, ...stairs].some(o => flatDist(o, p) < 4) || list.some(o => flatDist(o.pos, p) < 12)) continue;
			const cells = nav.block(p.x, p.z, 0.6);
			if (!cells) continue;
			const a = new Printer(this, p);
			a.cells = cells;
			list.push(a);
		}
		return list;
	}

	async populateArena(token) {
		this.playerField = null;
		const boss = await Boss.create(this);
		if (token !== this.token) return;
		this.boss = boss;
		this.scene.add(boss.group);
		this.dropTimer = 4;
		for (let i = 0; i < 5; i++) await this.addItem('cup', {x: Math.sin(i * 1.257) * 15, z: Math.cos(i * 1.257) * 15});
	}

	async addItem(kind, pos) {
		const {token} = this;
		const object = new THREE.Group();
		const color = BLENDS[kind]?.color ?? COLORS.crema;
		if (kind === 'cup') object.add(normalise(await loadModel('redcup'), 0.34));
		else if (kind === 'bean') object.add(makeBean(0.1));
		else {
			const cup = normalise(await loadModel('cup'), 0.55);
			const mat = new THREE.MeshStandardMaterial({color, emissive: color, emissiveIntensity: 0.55});
			cup.traverse(o => { if (o.isMesh) o.material = mat; });
			object.add(cup);
		}
		if (token !== this.token) return;
		if (kind !== 'bean') {
			const halo = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.7}));
			halo.position.y = -0.3;
			object.add(halo);
		}
		const item = {kind, object, color, base: kind === 'bean' ? 0.35 : 0.42, t: Math.random() * 6, pos: new THREE.Vector3(pos.x, pos.y ?? 0, pos.z)};
		object.position.copy(item.pos).setY(item.pos.y + item.base);
		this.items.push(item);
		this.scene.add(object);
	}

	dropBeans(pos, n, y = 0) {
		for (let i = 0; i < n; i++) {
			const a = Math.random() * Math.PI * 2;
			this.addItem('bean', {y, x: pos.x + Math.cos(a) * 0.5, z: pos.z + Math.sin(a) * 0.5});
		}
	}

	async spawnChair(pos, awake) {
		const {token} = this;
		const c = await Chair.create(this, pos, awake);
		if (token !== this.token || this.finished) return;
		this.actors.push(c);
		this.scene.add(c.object);
	}

	// ---------------------------------------------------------------- events

	fire() {
		const p = this.player;
		if (this.cooldown > 0 || this.asleep) return;
		this.cooldown = 0.17;
		p.caffeine -= 0.8;
		p.recoil = 1;
		this.fired++;
		const {dir, muzzle, origin} = p.aim();
		const hit = this.world.raycast(origin, dir, 60);
		const target = origin.clone().addScaledVector(dir, hit ? Math.max(hit.distance, 2) : 40);
		const base = target.sub(muzzle).normalize();
		const onBeat = this.mutator === 'disco' && audio.pulse > 0.35;
		for (const spread of this.blend === 'ristretto' ? [-0.05, 0, 0.05] : [0]) {
			const mesh = new THREE.Mesh(shotGeo, onBeat ? beatMat : shotMat);
			mesh.position.copy(muzzle);
			// `from` starts at the eye, so a wall between eye and muzzle still stops the shot.
			this.shots.push({
				mesh, from: origin.clone(), life: 1.6, onBeat,
				vel: base.clone().applyAxisAngle(up, spread).multiplyScalar(36),
				bounces: this.recipes.has('bounce') ? 2 : 0,
				dmg: (this.blend === 'irish' ? 3 : 1) * (onBeat ? 2 : 1) * (this.recipes.has('dark') ? 1.5 : 1),
			});
			this.scene.add(mesh);
		}
		audio.shoot();
		this.input.rumble(0.25, 40);
	}

	/** A single extra shot, from the smart mug. */
	launch(from, dir, dmg) {
		const mesh = new THREE.Mesh(shotGeo, shotMat);
		mesh.position.copy(from);
		this.shots.push({mesh, from: from.clone(), life: 1, onBeat: false, ally: true, vel: dir.clone().multiplyScalar(30), dmg});
		this.scene.add(mesh);
		audio.splat();
	}

	toggleMap(on = !this.mapOpen) {
		this.mapOpen = on;
		this.mapTick = 0;
	}

	updateMap(dt) {
		document.body.classList.toggle('mapping', !!this.mapOpen);
		const show = !!this.mapOpen && !this.interlude && !!this.world?.plan;
		$('map').style.display = show ? 'block' : 'none';
		this.mapTick = (this.mapTick ?? 0) - dt;
		if (!show || this.mapTick > 0) return;
		this.mapTick = 0.12;
		const {rooms} = this;
		drawPlan($('map'), this.world, {
			title: this.level.name, player: this.player, cleared: this.cleared, clues: rooms.clues, visited: rooms.visited,
			order: rooms.delivered ? null : rooms.order, machine: rooms.seesMachine && !this.machine.dead ? this.machine.pos : null,
		});
	}

	sniff() {
		if (this.state !== 'play' || this.boss || this.interlude || !this.machine || this.sniffCool > 0) return;
		this.sniffCool = 1.5;
		audio.sniff();
		this.player.caffeine -= 2;
		const {token} = this;
		const field = this.cleared ? this.liftField : this.machine.field;
		const color = this.cleared ? 0x4dff88 : 0xff4a2a;
		let at = this.player.pos;
		for (let i = 0; i < 34; i++) {
			at = this.world.nav.next(field, at.x, at.z);
			if (!at) break;
			if (i < 3) continue; // too close to the camera
			const pos = new THREE.Vector3(at.x, 0.5 + Math.sin(i * 0.7) * 0.15, at.z);
			setTimeout(() => { if (token === this.token) this.fx.emit(pos, {count: 3, color, speed: 0.25, grav: -0.35, size: 0.1, life: 2.2}); }, i * 35);
		}
	}

	hurtPlayer(n, from) {
		if (this.safe > 0 || this.player.diving || this.state !== 'play' || this.asleep || this.finished) return;
		this.safe = 0.5;
		this.hurt = 1;
		const p = this.player;
		p.caffeine -= n * (this.recipes.has('mug') ? 0.6 : 1);
		p.shake = 1;
		const dx = p.pos.x - from.x;
		const dz = p.pos.z - from.z;
		const d = Math.hypot(dx, dz) || 1;
		p.vel.x = (dx / d) * 6;
		p.vel.z = (dz / d) * 6;
		audio.hurt();
		this.input.rumble(0.8, 160);
	}

	/** Hard landing: whoever stands where a dive ends gets hurt. */
	slam() {
		if (!this.recipes.has('slam')) return;
		const {pos} = this.player;
		audio.stomp();
		this.shake(0.6);
		this.fx.emit(pos, {count: 26, color: 0xffd34d, speed: 6, grav: 5, size: 0.08});
		for (const a of [...this.actors]) {
			if (a.dead || !a.damage || a.pos.distanceTo(pos) > 3) continue;
			if (!this.world.canSee(this.player.eye, a.pos.clone().setY(a.pos.y + 0.6))) continue;
			a.damage(2, a.pos.clone().sub(pos));
			this.marker = 0.12;
		}
	}

	/** Kills in quick succession take seconds off the clock. Not on the boss floor, where chairs never run out. */
	streak() {
		if (this.boss) return;
		this.chain = this.clock - (this.lastKill ?? -9) < 4 ? this.chain + 1 : 1;
		this.lastKill = this.clock;
		const n = this.chain;
		if (n < 3) return;
		const off = n === 3 ? 3 : 1;
		this.time = Math.max(0, this.time - off);
		audio.streak(Math.min(n, 5));
		this.banner(n === 3 ? 'Triple shot' : `${n} in a row`, n === 3 ? '3 seconds off the clock. Keep going' : 'One more second off the clock');
		this.award('streak');
	}

	/** Commendations are kept between hunts. */
	award(id) {
		const won = storage.get('medals', []);
		if (won.includes(id)) return;
		storage.set('medals', [...won, id]);
		this.medals.push(id);
	}

	shake(n) { this.player.shake = Math.max(this.player.shake, n); }

	machineDown(m) {
		this.cleared = true;
		const {nav, lifts} = this.world;
		this.world.unlockWays();
		this.fx.emit(new THREE.Vector3(m.pos.x, 1, m.pos.z), {count: 70, color: 0xffffff, speed: 6, size: 0.14, grav: -1, life: 1.3});
		this.dropBeans(m.pos, 6);
		audio.scream();
		audio.power();
		this.say(pickLine(TAUNTS.down));
		this.narrate(pickLine(CASE.down));
		this.goal('Take one recipe, then a lift or the stairs');
		this.offer = new Offer(this, m.pos);
		this.scene.add(this.offer.group);
		this.recorder.now.down = this.time;
		const lead = (this.best?.floors[this.levelIndex]?.down || this.time) - this.time;
		this.banner(Math.abs(lead) < 0.05 ? 'It got away' : `${Math.abs(lead).toFixed(1)} s ${lead > 0 ? 'ahead' : 'behind'}`, 'Take one recipe. Green light: the lifts. Amber light: the stairs, faster but dangerous');
		// Your nose leads to the nearest lift.
		nav.field(this.player.pos.x, this.player.pos.z, this.playerField);
		const walk = [1, 3].map(i => nav.distance(this.playerField, lifts[i].x, lifts[i].z));
		this.guideTo(walk[1] < walk[0] ? 3 : 1);
		this.beacon = new THREE.Group();
		for (const c of this.world.cabs) {
			const beam = lightColumn(0x4dff88, 0.5, 2.6, 0.55);
			beam.position.set(c.origin.x - 0.75 * c.side, 0, c.origin.z);
			this.beacon.add(beam);
		}
		const near = lifts[this.liftGoal];
		this.lamp(near.x, 1.8, near.z, 2.5, 0x4dff88);
		for (const c of this.world.cabs) { c.target = 1; c.setScreen(CASE.lift[this.levelIndex + 1][0]); }
		for (const s of this.world.stairs) {
			const door = lightColumn(0xffb347, 0.7, 2.8, 0.75);
			door.position.set(s.x, 0, s.z);
			const sign = this.rooms.sign(`Stairwell ${s.id}`, '#ffb347', 1.9);
			sign.position.set(s.x, 1.9, s.z);
			this.beacon.add(door, sign);
		}
		this.scene.add(this.beacon);
	}

	guideTo(index) {
		const l = this.world.lifts[index];
		this.liftGoal = index;
		this.liftField = this.world.nav.field(l.x, l.z);
	}

	bossDown() {
		this.finished = true;
		audio.play(null);
		audio.win();
		audio.burst();
		this.gravityScale = 1;
		for (const a of this.actors) {
			this.fx.emit(a.pos, {count: 12, color: 0x2f5cff, speed: 5});
			a.object.removeFromParent();
		}
		this.actors = [];
		this.say(TAUNTS.beaten);
		this.narrate(CASE.won);
		this.goal('Drink');
		const {token} = this;
		setTimeout(() => { if (token === this.token) this.finish(); }, 8500);
	}

	finish() {
		const time = formatTime(this.time);
		drawLatte($('latte'), this.paths.reduce((a, b) => (b.length > a.length ? b : a), []), this.seed, time);
		$('endtime').textContent = time;
		this.award('closed');
		if (this.time < 240) this.award('fast');
		if (!this.naps) this.award('awake');
		if (!this.recipes.size) this.award('black');
		if (this.clues >= 12) this.award('clues');
		if (this.orders >= 4) this.award('orders');
		if (this.chairs >= 30) this.award('chairs');
		if (this.printers >= 6) this.award('printers');
		if (this.climbs >= 4) this.award('climber');
		if (this.recorder.save(this.seed, this.time)) this.award('ghost');
		$('won').textContent = this.medals.length ? `New commendation${this.medals.length > 1 ? 's' : ''}: ${this.medals.map(id => MEDALS[id][0]).join(', ')}.` : '';
		setRows($('stats'), [
			['Hunt', this.seed], ['Accuracy', `${this.fired ? Math.min(100, Math.round((this.landed / this.fired) * 100)) : 0}%`],
			['Chairs retired', this.chairs], ['Printers scrapped', this.printers], ['Coffees delivered', `${this.orders} of 4`], ['Clues found', `${this.clues} of 12`], ['Rooms searched', this.roomsSeen], ['Property damage', `${this.damage.toLocaleString('en')} euros`], ['Naps at work', this.naps],
		]);
		const scores = storage.get('scores', []);
		const record = !scores.length || this.time < scores[0].time;
		scores.push({time: this.time, seed: this.seed});
		scores.sort((a, b) => a.time - b.time);
		storage.set('scores', scores.slice(0, 10));
		const art = `${CASE.verdict} The latte art is the route I took.`;
		$('verdict').textContent = !this.rival ? (record ? `${CASE.record} ${art}` : art)
			: this.time < this.rival ? `Challenge won by ${(this.rival - this.time).toFixed(1)} seconds.`
				: `Challenge lost by ${(this.time - this.rival).toFixed(1)} seconds. Decaf for you.`;
		this.vrHud.message('Case closed', `Your time: ${time}. Pull the trigger to hunt again`, 9999);
		this.hush();
		audio.say(CASE.verdict, 'detective');
		this.vrWait = 1.5;
		this.show('end');
		this.input.reset();
		document.exitPointerLock?.();
	}

	fallAsleep() {
		if (this.asleep) return;
		this.asleep = true;
		this.naps++;
		this.fade(true);
		this.hush();
		this.narrate(CASE.nap);
		this.banner('Asleep', 'The nap costs you 20 seconds');
		const {token} = this;
		setTimeout(() => {
			if (token !== this.token) return;
			this.fade(false);
			this.asleep = false;
			this.time += 20;
			this.player.caffeine = 75;
			this.player.teleport(this.world.spawn, this.world.spawnYaw);
			this.safe = 2.5;
			for (const a of this.actors) if (a.state === 'charge') a.state = 'sit';
		}, 1600);
	}

	/** The machine speaks. Chatter gives way to whoever is talking; `queue` waits for its turn. */
	say(text, important = true, queue = false) {
		if (this.line && !important) return;
		if (this.line && (queue || this.line.who === 'detective')) this.lines = [{text, who: 'machine'}, ...this.lines].slice(0, 2);
		else this.speak({text, who: 'machine'});
	}

	/** The detective thinks out loud, after the current line. */
	narrate(text) {
		const line = {text, who: 'detective'};
		if (this.line) this.lines = [...this.lines, line].slice(-2);
		else this.speak(line);
	}

	/** A thought the detective has once per hunt, and only when nobody is talking. */
	think(key) {
		if (this.told.has(key) || this.line) return;
		this.told.add(key);
		this.narrate(Array.isArray(CASE[key]) ? pickLine(CASE[key]) : CASE[key]);
	}

	speak(line) {
		this.line = line;
		this.lineTime = 1.4 + line.text.length * 0.058;
		const el = $('subtitle');
		el.className = line.who;
		el.textContent = line.text;
		this.vrHud.caption(line.text, this.lineTime);
		audio.say(line.text, line.who);
	}

	hush() {
		this.line = null;
		this.lines = [];
		$('subtitle').textContent = '';
		window.speechSynthesis?.cancel();
		window.speechSynthesis?.resume();
	}

	goal(text) { $('goal').textContent = text; }

	banner(title, sub) {
		const b = $('banner');
		b.children[0].textContent = title;
		b.children[1].textContent = sub;
		b.classList.add('on');
		this.bannerTime = 4.2;
		this.vrHud.message(title, sub, 4);
	}

	pause() {
		if (this.state !== 'play') return;
		this.show('pause');
		this.input.reset();
		audio.pause(true);
		window.speechSynthesis?.pause();
	}

	resume() {
		if (this.state !== 'pause') return;
		audio.pause(false);
		window.speechSynthesis?.resume();
		this.input.lock();
		this.last = performance.now();
		this.show('play');
	}

	// ---------------------------------------------------------------- frame

	frame() {
		const now = performance.now();
		const raw = (now - this.last) / 1000;
		this.last = now;
		const dt = Math.min(raw, 0.05);
		this.input.poll(dt);
		if (this.state === 'play') this.update(dt);
		for (const l of this.shade) l.intensity = this.ambient.intensity * l.userData.part;
		this.vrHud.update(dt, this);
		if (this.renderer.xr.isPresenting) this.renderer.render(this.scene, this.camera);
		else if (this.state === 'title') this.renderTitle(now / 1000, dt);
		else if (this.world && this.state !== 'lift') {
			this.updatePost(dt);
			this.post.composer.render(dt);
			if (this.state === 'play') this.post.tune(raw);
		}
	}

	renderTitle(t, dt) {
		const r = this.titleRig;
		if (!r) return;
		const wide = innerWidth > innerHeight * 1.05;
		animateMachine(r, t, 1.1 + Math.sin(t * 0.7));
		r.root.rotation.y = damp(r.root.rotation.y, this.input.mouse.x * 0.6 - (wide ? 0.25 : 0), 5, dt);
		r.torso.rotation.x = damp(r.torso.rotation.x, this.input.mouse.y * 0.2, 5, dt);
		for (const b of this.titleBeans) {
			const d = b.userData;
			b.position.set(Math.cos(t * 0.5 + d.a) * d.r, d.y + Math.sin(t + d.a) * 0.08, Math.sin(t * 0.5 + d.a) * d.r);
			b.rotation.set(t + d.a, t * 0.7, 0);
		}
		const cam = this.titleCam;
		cam.aspect = innerWidth / innerHeight;
		cam.position.set(0, 1.05, wide ? 4.3 : 10.5);
		cam.lookAt(0, wide ? 0.85 : 1.7, 0);
		if (wide) cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.25, 0, innerWidth, innerHeight);
		else cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.28, 0, innerWidth, innerHeight);
		cam.updateProjectionMatrix();
		this.renderer.render(this.titleScene, cam);
	}

	updatePost(dt) {
		const {u} = this.post;
		const {caffeine, calm} = this.player;
		u.time.value = this.clock;
		u.sleepy.value = damp(u.sleepy.value, clamp((28 - caffeine) / 28, 0, 1), 4, dt);
		u.wired.value = damp(u.wired.value, clamp((caffeine - 105) / 40, 0, 1) * (calm ? 0.3 : 1), 4, dt);
		u.drunk.value = damp(u.drunk.value, this.blend === 'irish' && !calm ? 1 : 0, 3, dt);
		this.hurt = damp(this.hurt, 0, 5, dt);
		u.hurt.value = this.hurt;
	}

	update(real) {
		const p = this.player;
		// Over 110 mg the world slows down, but you do not.
		const wired = p.caffeine > 110;
		this.slowmo = damp(this.slowmo, p.diving ? 0.25 : wired ? 0.5 : 1, p.diving ? 16 : 6, real);
		const dt = real * this.slowmo;
		this.clock += real;
		this.cooldown = (this.cooldown ?? 0) - real;
		this.safe = (this.safe ?? 0) - real;
		this.sniffCool = (this.sniffCool ?? 0) - real;
		if (!this.finished) {
			this.time += real;
			if (!this.interlude?.rest) p.caffeine -= real * (wired ? 2.4 : 0.55) * (this.recipes.has('drip') ? 0.55 : 1);
		}
		p.caffeine = Math.min(p.caffeine, 150);
		if (this.blend && (this.blendTime -= real) <= 0) this.blend = null;

		if (!this.asleep) p.update(real, this);
		// `tapped` keeps clicks that start and end between two frames.
		if ((p.firing || p.tapped) && !this.finished) this.fire();
		p.tapped = false;
		const lastStep = this.path.at(-1);
		if (this.interlude) this.interlude.update(real);
		else if (!lastStep || Math.hypot(lastStep[0] - p.pos.x, lastStep[1] - p.pos.z) > 0.9) this.path.push([p.pos.x, p.pos.z]);
		if (!this.interlude && !this.boss && this.recorder.now) this.recorder.update(real, p);
		if (!this.interlude) { this.ghost?.update(real, p); this.offer?.update(real); }
		if (this.world.radius && p.pos.y < -14) {
			// A geyser returns you to the saucer.
			const a = Math.atan2(p.pos.x, p.pos.z);
			p.pos.set(Math.sin(a) * 21, 6, Math.cos(a) * 21);
			p.vel.set(0, 2, 0);
			this.safe = 0;
			this.hurtPlayer(15, {x: Math.sin(a) * 30, z: Math.cos(a) * 30});
			this.say(TAUNTS.fall);
		}

		this.fieldTimer = (this.fieldTimer ?? 0) - real;
		if (this.playerField && this.fieldTimer < 0) {
			this.fieldTimer = 0.3;
			this.world.nav.field(p.pos.x, p.pos.z, this.playerField);
		}
		if (!this.asleep && !this.interlude?.rest && !(this.rooms?.power > 0)) {
			for (const a of [...this.actors]) if (!a.dead) a.update(dt);
			if (this.boss && !this.boss.dead) this.boss.update(dt);
		}
		if (this.finished) this.celebrate(real);
		this.updateShots(dt);
		this.updateItems(real);
		this.actors = this.actors.filter(a => {
			if (a.dead) a.object.removeFromParent();
			return !a.dead;
		});
		this.world.calm = p.calm;
		this.world.update(dt, 12 * this.gravityScale);
		this.fx.update(dt);
		this.updateMutator(real);
		this.doorHits();
		this.weather();
		if (!this.interlude) this.rooms?.update(real);
		if (p.caffeine <= 0) {
			p.caffeine = 0;
			if (!this.finished) this.fallAsleep();
		}
		this.updateHud(real);
		audio.update();
		if (this.interlude) return;
		const {cabs, stairs} = this.world;
		if (!this.cleared) {
			// The doors shut behind you, never on you.
			for (const c of cabs) if (!c.gone && c.contains(p.pos, 0)) c.target = 1; // Stepped back in while they closed.
			else if (c.target && !c.gone && !c.contains(p.pos, -0.6) && Math.hypot(c.origin.x - p.pos.x, c.origin.z - p.pos.z) > 1.7) c.target = 0;
			return;
		}
		const cab = cabs.findIndex(c => c.contains(p.pos));
		if (cab >= 0) this.interlude = new Ride(this, cabs[cab], this.levelIndex + 1, cab);
		else {
			const well = stairs.find(s => flatDist(s, p.pos) < 0.9);
			if (well) { this.climbs++; this.interlude = new Climb(this, this.levelIndex + 1, well.id); }
		}
	}

	/** A door you kicked in hits whoever stood behind it. */
	doorHits() {
		for (const d of this.world.doors) {
			if (d.state !== 'fly' || !d.weapon || d.t > 0.7) continue;
			const at = d.mesh.position;
			const a = this.actors.find(o => !o.dead && o.damage && o !== d.last && flatDist(o.pos, at) < 1.15 && Math.abs(o.pos.y + 0.8 - at.y) < 1.4);
			if (!a) continue;
			d.last = a;
			audio.hit(true);
			this.fx.emit(at, {count: 16, color: 0x7a4b28, speed: 5, size: 0.09});
			a.damage(3, d.vel);
			this.marker = 0.12;
		}
	}

	/** Rain and lightning by the roof of floor 6. */
	weather() {
		const {roof} = this.world;
		const level = roof?.rainAt(this.player.pos.x, this.player.pos.z) ?? 0;
		audio.rain(FESTIVE ? level * 0.15 : level); // snow is quiet
		if (roof?.struck) { roof.struck = false; if (level) audio.thunder(0.3 + Math.random() * 1.2); }
		// Added on top of whatever light the floor has, and taken away again.
		const flash = level === 1 && !this.player.calm ? roof.flash * 2.2 : 0;
		this.ambient.intensity += flash - (this.flashNow ?? 0);
		this.flashNow = flash;
	}

	celebrate(dt) {
		const {boss} = this;
		boss.object.scale.setScalar(damp(boss.object.scale.x, 1, 1.6, dt));
		boss.light.intensity = 20;
		animateMachine(boss.rig, this.clock, 0);
		if (Math.random() < 0.4) this.fx.emit(tmp.set((Math.random() - 0.5) * 20, 9, (Math.random() - 0.5) * 20), {count: 5, color: pickLine([COLORS.red, COLORS.cream, COLORS.crema]), speed: 3, grav: 3, size: 0.12, life: 2});
	}

	updateShots(dt) {
		this.shots = this.shots.filter(s => {
			const next = s.mesh.position.clone().addScaledVector(s.vel, dt);
			s.vel.y -= 5 * dt;
			const dir = next.clone().sub(s.from);
			const len = dir.length();
			const hit = this.world.raycast(s.from, dir.normalize(), len);
			const end = hit ? hit.point : next;
			const {boss} = this;
			const target = this.actors.find(a => !a.dead && a.hitTest(s.from, end)) ?? (boss && !boss.dead && boss.hitTest(s.from, end) ? boss : null);
			if (target) {
				if (!s.ally) this.landed++;
				audio.hit(s.onBeat || target.crit);
				this.fx.emit(end, {count: target.crit ? 18 : 9, color: target.crit ? 0xffffff : COLORS.crema, speed: 4});
				target.damage(s.dmg, s.vel);
				this.marker = 0.12;
			} else if (hit && s.bounces > 0) {
				s.bounces--;
				audio.bounce();
				this.fx.emit(hit.point, {count: 4, color: 0x7fd4ff, speed: 2});
				this.world.dressing?.hit(hit.point, this);
				s.vel.reflect(hit.normal).multiplyScalar(0.9);
				s.mesh.position.copy(hit.point).addScaledVector(hit.normal, 0.03);
				s.from.copy(s.mesh.position);
				s.life -= dt;
				this.world?.kickDoors({x: end.x, y: 0, z: end.z}, 0.8, 0.6) && audio.door();
				return true;
			} else if (hit) {
				audio.splat();
				this.world.dressing?.hit(hit.point, this);
				this.fx.splat(hit.point, hit.normal);
				this.fx.emit(hit.point, {count: 5, color: 0x6b3516, speed: 2.5});
			}
			if (this.world?.kickDoors({x: end.x, y: 0, z: end.z}, 0.8, 0.6)) audio.door();
			s.life -= dt;
			s.from.copy(next);
			s.mesh.position.copy(next);
			if (!target && !hit && s.life > 0) return true;
			s.mesh.removeFromParent();
			return false;
		});
	}

	updateItems(dt) {
		const p = this.player;
		this.items = this.items.filter(i => {
			i.t += dt;
			const d = flatDist(i.pos, p.pos);
			const pull = this.recipes.has('magnet') ? 6 : i.kind === 'bean' ? 2.2 : 0;
			if (d < pull && Math.abs(p.pos.y - i.pos.y) < 1.6) {
				i.pos.x = damp(i.pos.x, p.pos.x, 7, dt);
				i.pos.z = damp(i.pos.z, p.pos.z, 7, dt);
			}
			i.object.position.set(i.pos.x, i.pos.y + i.base + Math.sin(i.t * 2.4) * 0.06, i.pos.z);
			i.object.rotation.y = i.t * 1.5;
			if (d > 0.85 || Math.abs(p.pos.y - i.pos.y) > 1.6) return true;
			i.object.removeFromParent();
			this.fx.emit(i.object.position, {count: 10, color: i.color, speed: 2.5});
			const blend = BLENDS[i.kind];
			p.caffeine += blend ? 12 : i.kind === 'cup' ? 32 : 5;
			if (blend) {
				this.blend = i.kind;
				this.blendTime = blend.time;
				audio.power();
				this.banner(blend.name, blend.tip);
			} else audio.pickup();
			return false;
		});
		if (!this.boss || this.finished) return;
		this.dropTimer -= dt;
		if (this.dropTimer > 0 || this.items.length > 8) return;
		this.dropTimer = 4.5;
		const a = Math.random() * Math.PI * 2;
		const r = 9 + Math.random() * 13;
		this.addItem(Math.random() < 0.28 ? pickLine(['ristretto', 'irish', 'nitro']) : 'cup', {x: Math.cos(a) * r, z: Math.sin(a) * r});
	}

	updateMutator(dt) {
		const p = this.player;
		// Dim the torch at close range, like eyes adjusting, so near walls do not burn out.
		const {origin, dir} = p.aim();
		const near = this.world.raycast(origin, dir, 8)?.distance ?? 8;
		p.torch.intensity = damp(p.torch.intensity, this.torchPower * clamp(near / 7, 0.12, 1), 9, dt);
		if (this.mutator === 'disco') {
			this.discoLights.forEach((l, i) => {
				const a = this.clock * 1.3 + i * 2.1;
				l.position.set(p.pos.x + Math.cos(a) * 5, 2.5, p.pos.z + Math.sin(a) * 5);
				l.intensity = p.calm ? 8 : 3 + audio.pulse * 13;
			});
			this.ambient.color.setHSL((Math.floor(audio.beat / (p.calm ? 8 : 1)) * 0.13) % 1, 0.8, 0.65);
			this.ambient.intensity = p.calm ? 0.8 : 0.45 + audio.pulse * 0.4;
		}
		if (!this.tide) return;
		const before = this.tideClock;
		this.tideClock = (before + dt) % 24;
		if (before < 13 && this.tideClock >= 13) {
			audio.siren();
			this.banner('Decaf incoming', 'Get on a desk');
		}
		const high = this.tideClock > 16 && this.tideClock < 21.5;
		this.tide.position.y = damp(this.tide.position.y, high ? 0.42 : -0.3, high ? 1.8 : 3, dt);
		if (p.pos.y < this.tide.position.y - 0.1) {
			p.caffeine -= 6 * dt;
			this.hurt = Math.max(this.hurt, 0.25);
		}
	}

	updateHud(dt) {
		const p = this.player;
		const c = Math.ceil(p.caffeine);
		$('clock').textContent = formatTime(this.time);
		$('cafnum').textContent = c;
		$('cafbar').style.transform = `scaleX(${clamp(c / 150, 0, 1)})`;
		$('caffeine').className = c < 28 ? 'low' : c > 110 ? 'wired' : '';
		this.marker = (this.marker ?? 0) - dt;
		$('cross').className = this.marker > 0 ? 'hit' : '';
		$('cross').style.transform = this.mutator === 'disco' ? `scale(${1 + audio.pulse * 0.9})` : '';
		$('blend').textContent = this.blend ? `${BLENDS[this.blend].name} ${Math.ceil(this.blendTime)}` : '';
		if (this.line && (this.lineTime -= dt) < 0) {
			this.line = null;
			$('subtitle').textContent = '';
			if (this.lines.length) this.speak(this.lines.shift());
		}
		if (c < 28) this.think('low');
		else if (c > 110) this.think('wired');
		this.bannerTime = (this.bannerTime ?? 0) - dt;
		if (this.bannerTime < 0) $('banner').classList.remove('on');
		this.updateMap(dt);
		const {here, order, delivered} = this.rooms ?? {};
		$('room').textContent = here && !this.interlude ? `${here.no} ${here.name}` : '';
		$('order').textContent = order && !delivered && !this.interlude ? `Side job: coffee to ${order.no} ${order.name}` : '';
		const foe = this.boss ?? this.machine;
		if (!foe) {
			$('target').className = '';
			$('nose').style.display = 'none';
			$('noseword').textContent = '';
			return;
		}
		$('target').className = this.boss || (!foe.dead && foe.hp < foe.max) ? 'on' : '';
		$('targetname').textContent = this.boss ? 'The Red Coffee Machine, extra large' : 'The Red Coffee Machine';
		$('targetbar').style.transform = `scaleX(${clamp(foe.hp / foe.max, 0, 1)})`;
		$('nose').style.display = this.boss ? 'none' : '';
		if (this.boss) return;
		const d = this.world.nav.distance(this.cleared ? this.liftField : this.machine.field, p.pos.x, p.pos.z);
		$('nosebar').style.clipPath = `inset(0 ${100 - clamp(1 - d / 70, 0.03, 1) * 100}% 0 0)`;
		$('noseword').textContent = this.cleared ? `Lift: ${Math.round(d)} m` : d < 8 ? 'Scalding' : d < 20 ? 'Steaming' : d < 40 ? 'Lukewarm' : 'Cold brew';
		if (this.cleared) { audio.near(null, 0); return; }
		tmp.set(this.machine.pos.x, 1, this.machine.pos.z).sub(p.eye);
		const dist = tmp.length();
		const right = new THREE.Vector3(1, 0, 0).transformDirection(this.camera.matrixWorld);
		audio.near(dist, clamp(tmp.normalize().dot(right), -1, 1) * 0.8);
	}
}
