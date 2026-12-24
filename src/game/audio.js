import {storage} from './util.js';

const BPM = 126;
/** All sound effects and the disco/boss music are synthesised; floor music is the original's. */
class Audio2 {
	constructor() {
		this.volume = storage.get('volume', 0.7);
		this.ctx = null;
		this.mode = null;
		this.step = 0;
		this.music = null;
	}

	unlock() {
		if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
		const Ctx = window.AudioContext ?? window.webkitAudioContext;
		if (!Ctx) return;
		this.ctx = new Ctx();
		this.out = this.ctx.createGain();
		this.out.gain.value = this.volume;
		const comp = this.ctx.createDynamicsCompressor();
		this.out.connect(comp).connect(this.ctx.destination);
		const n = this.ctx.sampleRate;
		this.noise = this.ctx.createBuffer(1, n, n);
		const d = this.noise.getChannelData(0);
		for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
		// The machine's gurgle: panned and louder when close.
		const src = this.ctx.createBufferSource();
		src.buffer = this.noise;
		src.loop = true;
		const f = this.ctx.createBiquadFilter();
		f.type = 'bandpass'; f.frequency.value = 340; f.Q.value = 7;
		const lfo = this.ctx.createOscillator();
		const lg = this.ctx.createGain();
		lfo.frequency.value = 7; lg.gain.value = 170;
		lfo.connect(lg).connect(f.frequency);
		lfo.start();
		this.gurgle = this.ctx.createGain();
		this.gurgle.gain.value = 0;
		this.pan = this.ctx.createStereoPanner?.() ?? this.ctx.createGain();
		src.connect(f).connect(this.gurgle).connect(this.pan).connect(this.out);
		src.start();
	}

	setVolume(v) {
		this.volume = v;
		storage.set('volume', v);
		if (this.out) this.out.gain.value = v;
		if (this.music) this.music.volume = v * 0.35;
	}

	tone(freq, to, dur, {type = 'square', gain = 0.12, at = 0} = {}) {
		if (!this.ctx) return;
		const t = this.ctx.currentTime + at;
		const o = this.ctx.createOscillator();
		const g = this.ctx.createGain();
		o.type = type;
		o.frequency.setValueAtTime(freq, t);
		o.frequency.exponentialRampToValueAtTime(Math.max(to, 1), t + dur);
		g.gain.setValueAtTime(gain, t);
		g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		o.connect(g).connect(this.out);
		o.start(t);
		o.stop(t + dur);
	}

	hiss(freq, dur, {gain = 0.2, type = 'bandpass', at = 0, to = freq} = {}) {
		if (!this.ctx) return;
		const t = this.ctx.currentTime + at;
		const s = this.ctx.createBufferSource();
		const f = this.ctx.createBiquadFilter();
		const g = this.ctx.createGain();
		s.buffer = this.noise;
		s.loop = true;
		f.type = type;
		f.frequency.setValueAtTime(freq, t);
		f.frequency.exponentialRampToValueAtTime(to, t + dur);
		g.gain.setValueAtTime(gain, t);
		g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		s.connect(f).connect(g).connect(this.out);
		s.start(t, Math.random() * 0.5);
		s.stop(t + dur);
	}

	shoot() { this.hiss(1800, 0.09, {to: 500, gain: 0.22}); this.tone(420, 120, 0.09, {type: 'triangle', gain: 0.16}); }
	splat() { this.hiss(600, 0.07, {to: 200, gain: 0.09}); }
	hit(beat) { this.tone(beat ? 990 : 520, 180, 0.12, {gain: 0.09}); this.hiss(2500, 0.06, {gain: 0.12}); }
	hurt() { this.tone(170, 50, 0.3, {type: 'sawtooth', gain: 0.2}); }
	door() { this.hiss(300, 0.3, {to: 80, gain: 0.5, type: 'lowpass'}); this.tone(120, 40, 0.25, {gain: 0.18}); }
	pickup() { this.tone(520, 540, 0.07, {type: 'triangle'}); this.tone(780, 800, 0.12, {type: 'triangle', at: 0.07}); }
	power() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 0.14, {at: i * 0.07, gain: 0.09})); }
	burst() { this.hiss(900, 0.5, {to: 90, gain: 0.5, type: 'lowpass'}); this.tone(200, 30, 0.4, {type: 'sawtooth', gain: 0.18}); }
	wake() { this.tone(90, 320, 0.4, {type: 'sawtooth', gain: 0.1}); }
	scream() { this.tone(500, 1500, 0.35, {type: 'sawtooth', gain: 0.1}); this.hiss(3200, 0.7, {gain: 0.25}); }
	stomp() { this.tone(90, 28, 0.5, {type: 'sine', gain: 0.6}); this.hiss(200, 0.3, {gain: 0.4, type: 'lowpass'}); }
	siren() { for (let i = 0; i < 3; i++) this.tone(440, 700, 0.4, {type: 'sine', gain: 0.12, at: i * 0.45}); }
	jump() { this.tone(180, 360, 0.12, {type: 'triangle', gain: 0.1}); }
	sniff() { this.hiss(1200, 0.18, {to: 2600, gain: 0.12}); this.hiss(1200, 0.25, {to: 2800, gain: 0.14, at: 0.22}); }
	ding() { this.tone(1320, 1320, 0.7, {type: 'sine', gain: 0.2}); this.tone(1056, 1056, 1, {type: 'sine', gain: 0.18, at: 0.25}); }
	lift() { this.tone(62, 58, 4, {type: 'sine', gain: 0.22}); this.hiss(170, 3.5, {type: 'lowpass', gain: 0.1}); }
	roll() { this.hiss(130, 0.9, {to: 260, type: 'lowpass', gain: 0.3}); }
	win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, f, 0.3, {type: 'triangle', at: i * 0.13, gain: 0.15})); }

	printer() { [880, 740, 880, 620].forEach((f, i) => this.tone(f, f, 0.07, {gain: 0.05, at: i * 0.09})); }
	sheet() { this.hiss(4200, 0.16, {to: 1400, gain: 0.2}); }
	bounce() { this.tone(700, 1100, 0.06, {type: 'triangle', gain: 0.07}); }
	streak(n) { [523, 659, 784, 988, 1175].slice(0, n).forEach((f, i) => this.tone(f, f, 0.12, {type: 'triangle', at: i * 0.05, gain: 0.12})); }
	dive() { this.hiss(2400, 0.7, {to: 160, gain: 0.3}); this.tone(260, 60, 0.7, {type: 'sine', gain: 0.2}); }
	clue() { [330, 415, 494].forEach((f, i) => this.tone(f, f, 0.5, {type: 'triangle', at: i * 0.12, gain: 0.1})); }
	thunder(at) { this.hiss(420, 2.6, {type: 'lowpass', to: 45, gain: 0.7, at}); this.hiss(900, 0.5, {type: 'lowpass', to: 200, gain: 0.35, at: at + 0.25}); }

	/** 0 indoors and far away, 1 out in the rain. */
	rain(level) {
		if (!this.ctx || (!level && !this.drizzle)) return;
		if (!this.drizzle) {
			const src = this.ctx.createBufferSource();
			const f = this.ctx.createBiquadFilter();
			this.drizzle = this.ctx.createGain();
			this.drizzle.gain.value = 0;
			src.buffer = this.noise;
			src.loop = true;
			f.type = 'highpass';
			f.frequency.value = 1900;
			src.connect(f).connect(this.drizzle).connect(this.out);
			src.start();
		}
		this.drizzle.gain.setTargetAtTime(level * 0.07, this.ctx.currentTime, 0.25);
	}

	near(distance, pan) {
		if (!this.gurgle) return;
		const g = distance === null ? 0 : Math.max(0, 0.9 * (1 - distance / 22)) ** 2;
		this.gurgle.gain.setTargetAtTime(g, this.ctx.currentTime, 0.1);
		if (this.pan.pan) this.pan.pan.setTargetAtTime(pan, this.ctx.currentTime, 0.05);
	}

	/** mode: a file name from public/sounds, 'disco', 'boss' or null. */
	play(mode) {
		if (this.mode === mode) return;
		this.mode = mode;
		this.music?.pause();
		this.music = null;
		this.step = Math.ceil(this.beat * 4);
		if (!mode || mode === 'disco' || mode === 'boss') return;
		this.music = new window.Audio(`./sounds/${mode}.mp3`);
		this.music.loop = true;
		this.music.volume = this.volume * 0.35;
		this.music.play().catch(() => {});
	}

	pause(on) {
		if (on) { this.music?.pause(); this.near(null, 0); this.rain(0); this.halted = true; } else { this.music?.play().catch(() => {}); this.halted = false; this.step = Math.ceil(this.beat * 4); }
	}

	/** Music position in beats; keeps running on the wall clock when audio is blocked. */
	get beat() { return ((this.ctx?.state === 'running' ? this.ctx.currentTime : performance.now() / 1000) * BPM) / 60; }

	/** 1 right on the beat, 0 between beats. */
	get pulse() { const p = this.beat % 1; return Math.max(0, 1 - Math.min(p, 1 - p) * 4); }

	update() {
		if (this.halted || (this.mode !== 'disco' && this.mode !== 'boss') || this.ctx?.state !== 'running') return;
		const boss = this.mode === 'boss';
		if (this.step < this.beat * 4 - 2) this.step = Math.ceil(this.beat * 4);
		while (this.step < this.beat * 4 + 0.6) {
			const at = Math.max(0, ((this.step / 4 - this.beat) * 60) / BPM);
			const i = this.step % 16;
			const bar = Math.floor(this.step / 16) % 4;
			if (i % 4 === 0) this.tone(150, 38, 0.2, {type: 'sine', gain: 0.5, at});
			if (i % 4 === 2) this.hiss(8000, 0.05, {type: 'highpass', gain: 0.12, at});
			if (i % 8 === 4) this.hiss(1800, 0.14, {gain: 0.22, at});
			const root = (boss ? [55, 55, 65.4, 51.9] : [65.4, 77.8, 58.3, 87.3])[bar];
			const line = boss ? [1, 0, 1, 1.5, 0, 1, 0, 1.19] : [1, 0, 2, 0, 1, 2, 0, 1.5];
			const n = line[i % 8];
			if (n) this.tone(root * n, root * n, 0.13, {type: 'sawtooth', gain: 0.13, at});
			if (!boss && [2, 6, 7, 10, 14].includes(i)) this.tone(root * 6, root * 6, 0.1, {gain: 0.035, at});
			if (boss && bar === 3 && i % 2 === 0) this.tone(root * (8 - i / 4), root * 4, 0.1, {gain: 0.04, at});
			this.step++;
		}
	}

	say(text, who = 'machine') {
		if (!this.volume || !window.speechSynthesis) return;
		speechSynthesis.cancel();
		const u = new SpeechSynthesisUtterance(text);
		u.lang = 'en-GB';
		// The detective is slow and low; the machine rasps. A male English voice suits both, if there is one.
		const voices = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'));
		u.voice = voices.find(v => /\b(guy|david|mark|daniel|ryan|george|male)\b/i.test(v.name)) ?? voices[0] ?? null;
		if (u.voice) u.lang = u.voice.lang;
		u.pitch = who === 'detective' ? 0.6 : 0.1;
		u.rate = who === 'detective' ? 0.98 : 1.1;
		u.volume = this.volume * 0.8;
		speechSynthesis.speak(u);
	}
}
export const audio = new Audio2();
