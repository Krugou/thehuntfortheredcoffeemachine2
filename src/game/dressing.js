import * as THREE from 'three';
import {audio} from './audio.js';
import {leftovers, patch} from './fill.js';
import {KIND_COLORS, slicePlan} from './plan.js';
import {BOARDS, NEON, POSTERS} from './text.js';
import {COLORS} from './util.js';

const INK = '#1b0f0a';
const CREAM = '#f6e7cf';
const RED = '#c91d1b';
const cache = new Map();

/** Canvas textures are made once and shared by every floor. */
function paint(key, w, h, draw, tile = 0) {
	if (cache.has(key)) return cache.get(key);
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d');
	// A fixed random sequence keeps a texture the same on every visit.
	let n = 7;
	draw(g, w, h, () => { n = (n * 16807) % 2147483647; return n / 2147483647; });
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 4;
	if (tile) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / tile, 1 / tile); }
	cache.set(key, t);
	return t;
}

function write(g, text, x, y, size, width, color = INK, font = '"Bowlby One", sans-serif', line = 1.05) {
	g.fillStyle = color;
	g.font = `${size}px ${font}`;
	const rows = [''];
	for (const word of text.split(' ')) {
		const row = `${rows.at(-1)} ${word}`.trim();
		if (g.measureText(row).width > width && rows.at(-1)) rows.push(word); else rows[rows.length - 1] = row;
	}
	rows.forEach((row, i) => g.fillText(row, x, y + i * size * line));
	return y + rows.length * size * line;
}

// ---------------------------------------------------------------- floors

const checks = (a, b, n) => (g, w, h) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect((x * w) / n, (y * h) / n, w / n + 1, h / n + 1); } };
const carpet = (base, dots) => (g, w, h, r) => {
	g.fillStyle = base; g.fillRect(0, 0, w, h);
	g.globalAlpha = 0.5;
	for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? dots : INK; g.fillRect(r() * w, r() * h, 2, 2); }
	g.globalAlpha = 0.35; g.fillStyle = INK;
	g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
	g.fillStyle = dots; g.fillRect(w / 2, h / 2, w / 2, h / 2); g.fillRect(0, 0, w / 2, h / 2);
};
const FLOORS = {
	wc: [checks('#cfe3da', '#86b3a6', 8), 1.6],
	pantry: [checks(RED, '#ead9bd', 2), 1.2],
	mop: [checks('#7f9c93', '#a9c2b8', 6), 1.8],
	power: [(g, w, h) => { g.fillStyle = '#39342f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e0b02e'; g.lineWidth = w / 7; for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * w, h); g.lineTo((i + 1) * w, 0); g.stroke(); } }, 0.9],
	servers: [(g, w, h) => { g.fillStyle = '#4c5358'; g.fillRect(0, 0, w, h); g.fillStyle = '#23282b'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc((x + 0.5) * w / 8, (y + 0.5) * h / 8, w / 28, 0, 7); g.fill(); } g.strokeStyle = '#8b959b'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); }, 0.8],
	store: [(g, w, h, r) => { g.fillStyle = '#77706a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? '#877f78' : '#665f59'; g.fillRect(r() * w, r() * h, 3, 3); } g.strokeStyle = '#4b4540'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h * 0.3); g.lineTo(w * 0.4, h * 0.42); g.lineTo(w * 0.55, h * 0.8); g.lineTo(w, h * 0.9); g.stroke(); }, 2.4],
	vr: [(g, w, h) => { g.fillStyle = '#150b1e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff8fd0'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); g.strokeStyle = '#6a3a80'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.strokeRect(0, 0, (w * i) / 4, h); g.strokeRect(0, 0, w, (h * i) / 4); } }, 2],
	iot: [(g, w, h, r) => { g.fillStyle = '#123026'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#4fae76'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { const x = Math.floor(r() * 8) * w / 8 + 9; const y = Math.floor(r() * 8) * h / 8 + 9; const l = (1 + Math.floor(r() * 3)) * w / 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.lineTo(x + l + 14, y + 14); g.stroke(); g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }, 2],
	rest: [(g, w, h, r) => { g.fillStyle = '#26345e'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9d4ff'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill(); } }, 2.4],
	vent: [(g, w, h) => { g.fillStyle = '#4d5356'; g.fillRect(0, 0, w, h); g.strokeStyle = '#737b7f'; g.lineWidth = 5; for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { const s = (i + k) % 2 ? 9 : -9; g.beginPath(); g.moveTo(i * 32 + 16 - s, k * 32 + 7); g.lineTo(i * 32 + 16 + s, k * 32 + 25); g.stroke(); } }, 1.2],
	hall: [(g, w, h, r) => { g.fillStyle = '#6d6259'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = [CREAM, RED, '#3a2c25', '#c98a45'][Math.floor(r() * 4)]; g.beginPath(); g.ellipse(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2.5, r() * 3, 0, 7); g.fill(); } }, 1.6],
	wood: [(g, w, h, r) => { for (let i = 0; i < 8; i++) { g.fillStyle = ['#7a4b28', '#87552f', '#6c4122', '#8f5d36'][Math.floor(r() * 4)]; g.fillRect(0, (i * h) / 8, w, h / 8); g.fillStyle = '#40240f'; g.fillRect(0, (i * h) / 8, w, 2); g.fillRect(r() * w, (i * h) / 8, 2, h / 8); } }, 1.4],
	carpetA: [carpet('#4a2320', '#8f3a2e'), 1],
	carpetB: [carpet('#24403d', '#3f7a6e'), 1],
	carpetC: [carpet('#2c2f4a', '#565d96'), 1],
	carpetD: [carpet('#4d3a1d', '#94712f'), 1],
};

function floorOf(room, i) {
	if (FLOORS[room.kind]) return room.kind;
	if (room.kind === 'cameras') return 'wood';
	if (/lobby|hall|Corridor|stairs/i.test(room.name)) return 'hall';
	if (/Meeting|office/i.test(room.name)) return 'wood';
	return `carpet${'ABCD'[i % 4]}`;
}

// ---------------------------------------------------------------- things on walls

const poster = i => paint(`poster${i}`, 256, 360, (g, w, h, r) => {
	const [top, bottom, art, back] = POSTERS[i];
	const light = back === 'cream';
	g.fillStyle = light ? CREAM : back === 'red' ? RED : '#1f2a33';
	g.fillRect(0, 0, w, h);
	const fg = light ? INK : CREAM;
	g.textAlign = 'center';
	write(g, top, w / 2, 46, 34, w - 20, fg);
	g.save();
	g.translate(w / 2, 185);
	g.fillStyle = light ? RED : CREAM;
	if (art === 'machine') { g.fillRect(-48, -50, 96, 100); g.fillStyle = INK; g.fillRect(-34, -14, 68, 46); g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 20, -52, 17, 0, 7); g.fill(); } g.fillStyle = INK; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 17, -50, 8, 0, 7); g.fill(); g.fillRect(s * 24 - 5, 50, 10, 32); } }
	if (art === 'cup') { g.fillRect(-42, -30, 78, 74); g.lineWidth = 11; g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(40, 4, 20, -1.5, 1.5); g.stroke(); g.lineWidth = 6; for (const x of [-22, 0, 22]) { g.beginPath(); g.moveTo(x, -42); g.quadraticCurveTo(x + 12, -56, x, -72); g.stroke(); } }
	if (art === 'chair') { g.fillRect(-34, -58, 68, 58); g.fillRect(-42, 6, 84, 17); g.fillRect(-5, 23, 10, 34); g.fillRect(-40, 57, 80, 9); g.fillStyle = '#ffc21a'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 14, -32, 7, 0, 7); g.fill(); } }
	if (art === 'eye') { g.beginPath(); g.ellipse(0, 0, 76, 40, 0, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 28, 0, 7); g.fill(); g.fillStyle = RED; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); }
	if (art === 'city') { for (let k = 0; k < 9; k++) { const t = 40 + r() * 90; g.fillStyle = light ? INK : '#0c1116'; g.fillRect(-120 + k * 27, 80 - t, 25, t); g.fillStyle = '#ffcf7a'; for (let m = 0; m < 5; m++) if (r() < 0.5) g.fillRect(-115 + k * 27 + (m % 2) * 9, 88 - t + m * 14, 5, 7); } g.fillStyle = CREAM; g.beginPath(); g.arc(62, -48, 22, 0, 7); g.fill(); }
	g.restore();
	write(g, bottom, w / 2, 302, 23, w - 26, fg, '"Barlow Condensed", sans-serif');
	g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
});

const whiteboard = i => paint(`board${i}`, 640, 320, (g, w, h) => {
	g.fillStyle = '#ecebe4'; g.fillRect(0, 0, w, h);
	g.textAlign = 'left';
	const [title, ...rows] = BOARDS[i];
	write(g, title, 34, 62, 40, w - 60, RED);
	rows.forEach((row, k) => write(g, row, 40, 118 + k * 46, 36, w - 70, k % 2 ? '#1d3f8a' : INK, '"Barlow Condensed", sans-serif'));
	g.strokeStyle = '#8d8a83'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
});

/** Every detective has one of these: photos, notes, and too much red string. */
const caseBoard = () => paint('case', 900, 520, (g, w, h, r) => {
	g.fillStyle = '#a9743f'; g.fillRect(0, 0, w, h);
	for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? '#94622f' : '#bb8650'; g.fillRect(r() * w, r() * h, 3, 3); }
	const notes = [['Who took the milk?', 90, 70], ['Floor 4: on a break?', 640, 60], ['It was red', 390, 210], ['Decaf = motive', 110, 330], ['The chairs know', 660, 320], ['Lift 4?', 410, 400], ['Nobody saw it. Everybody drank it.', 370, 40]];
	const pins = [];
	notes.forEach(([text, x, y], i) => {
		g.save();
		g.translate(x + 70, y + 50);
		g.rotate((r() - 0.5) * 0.2);
		g.fillStyle = i % 3 === 2 ? '#fff' : '#f3e27a';
		g.fillRect(-75, -46, 160, 104);
		g.textAlign = 'center';
		write(g, text, 5, -8, 27, 142, INK, '"Barlow Condensed", sans-serif');
		g.restore();
		pins.push([x + 70, y + 10]);
	});
	g.strokeStyle = RED; g.lineWidth = 4;
	pins.forEach((a, i) => { for (const k of [2, 3]) { const b = pins[(i + k) % pins.length]; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } });
	g.fillStyle = RED;
	for (const p of pins) { g.beginPath(); g.arc(...p, 9, 0, 7); g.fill(); }
	g.strokeStyle = '#4b2c14'; g.lineWidth = 18; g.strokeRect(0, 0, w, h);
});

const neon = i => paint(`neon${i}`, 640, 180, (g, w, h) => {
	const [text, color] = NEON[i];
	g.textAlign = 'center';
	g.font = '92px "Bowlby One", sans-serif';
	g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 26; g.lineWidth = 7; g.lineJoin = 'round';
	g.strokeText(text, w / 2, 122, w - 50);
	g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth = 2;
	g.strokeText(text, w / 2, 122, w - 50);
});

const clock = () => paint('clock', 128, 128, (g) => {
	g.fillStyle = INK; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill();
	g.fillStyle = CREAM; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
	g.strokeStyle = INK; g.lineCap = 'round';
	for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = 5; g.beginPath(); g.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42); g.lineTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48); g.stroke(); }
	// Five past midnight, for ever.
	g.lineWidth = 8; g.beginPath(); g.moveTo(64, 64); g.lineTo(66, 34); g.stroke();
	g.lineWidth = 5; g.strokeStyle = RED; g.beginPath(); g.moveTo(64, 64); g.lineTo(84, 26); g.stroke();
});

// ---------------------------------------------------------------- marks on the floor

const blinds = () => paint('blinds', 256, 384, (g, w, h) => {
	for (let i = 0; i < 9; i++) {
		const y = 22 + i * 40;
		const a = Math.sin(((i + 0.5) / 9) * Math.PI);
		const f = g.createLinearGradient(0, 0, w, 0);
		f.addColorStop(0, 'rgba(170,200,255,0)'); f.addColorStop(0.2, `rgba(170,200,255,${0.75 * a})`); f.addColorStop(0.8, `rgba(170,200,255,${0.75 * a})`); f.addColorStop(1, 'rgba(170,200,255,0)');
		g.fillStyle = f;
		g.beginPath(); g.moveTo(0, y + 14); g.lineTo(w, y - 14); g.lineTo(w, y + 8); g.lineTo(0, y + 36); g.fill();
	}
});
const chalk = () => paint('chalk', 512, 512, (g, w, h, r) => {
	g.strokeStyle = '#ffffff'; g.lineCap = 'round';
	for (let k = 0; k < 3; k++) {
		g.lineWidth = 9 - k * 3;
		g.globalAlpha = 0.6;
		const j = () => (r() - 0.5) * 8;
		// The victim: one mug, face down, handle at an unnatural angle.
		g.beginPath();
		g.moveTo(140 + j(), 150 + j()); g.lineTo(330 + j(), 130 + j()); g.lineTo(350 + j(), 350 + j()); g.lineTo(165 + j(), 372 + j()); g.closePath(); g.stroke();
		g.beginPath(); g.arc(352 + j(), 232 + j(), 58, -1.4, 1.5); g.stroke();
	}
	g.globalAlpha = 0.95; g.fillStyle = '#6b3a17';
	g.beginPath();
	for (let i = 0; i <= 30; i++) { const a = (i / 30) * 6.283; const d = 62 + Math.sin(a * 5) * 17 + Math.sin(a * 3) * 13; g.lineTo(235 + Math.cos(a) * d * 1.3, 410 + Math.sin(a) * d * 0.7); }
	g.fill();
});
const tape = () => paint('tape', 1024, 64, (g, w, h) => {
	g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h);
	g.fillStyle = INK; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
	g.textAlign = 'center';
	write(g, 'Coffee scene  Do not sip', w * 0.25, 45, 34, w, INK); write(g, 'Coffee scene  Do not sip', w * 0.75, 45, 34, w, INK);
});
const papers = () => paint('papers', 512, 512, (g, w, h, r) => {
	for (let i = 0; i < 11; i++) {
		g.save();
		g.translate(70 + r() * 370, 70 + r() * 370);
		g.rotate(r() * 6);
		g.fillStyle = r() < 0.2 ? '#f3e27a' : '#eee7da'; g.fillRect(-32, -44, 64, 88);
		g.fillStyle = '#8b8378'; for (let k = 0; k < 6; k++) g.fillRect(-23, -32 + k * 11, 24 + r() * 24, 3);
		if (r() < 0.5) { g.strokeStyle = '#7a4218'; g.lineWidth = 4; g.beginPath(); g.arc(8, 14, 15, 0, 7); g.stroke(); }
		g.restore();
	}
});
const shoe = () => paint('shoe', 64, 128, (g) => { g.fillStyle = '#9a6231'; g.beginPath(); g.ellipse(32, 42, 19, 34, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(32, 104, 14, 18, 0, 0, 7); g.fill(); });

// ---------------------------------------------------------------- furniture. x: along the wall, y: up, z: out of the wall

const PALETTE = [0x8a4b32, 0xc98a45, 0x5c7f79, 0xd9c9ae, 0x7a2a22, 0x44546b];
const FURNITURE = {
	rack: {w: 0.8, d: 0.6, h: 2.1, bits: 0x7fd4ff, cost: 900, build(b) {
		b.box(0, 1.05, 0.3, 0.8, 2.1, 0.6, 0x1c2125);
		for (let i = 0; i < 9; i++) { b.box(0, 0.25 + i * 0.21, 0.605, 0.7, 0.15, 0.02, 0x343c42); b.led(-0.28 + b.r() * 0.1, 0.25 + i * 0.21, 0.62, b.r() < 0.7 ? 0x4dff88 : 0xff5a3c); b.led(-0.12, 0.25 + i * 0.21, 0.62, 0x7fd4ff); }
	}},
	shelf: {w: 1.5, d: 0.45, h: 2, bits: 0xb98a55, cost: 80, build(b) {
		for (const s of [-1, 1]) b.box(s * 0.73, 1, 0.22, 0.05, 2, 0.42, 0x3d3a38);
		for (let i = 0; i < 4; i++) {
			b.box(0, 0.12 + i * 0.55, 0.22, 1.46, 0.04, 0.42, 0x5a5552);
			for (let x = -0.58; x < 0.6; x += 0.29 + b.r() * 0.14) { const h = 0.16 + b.r() * 0.24; if (b.r() < 0.82) b.box(x, 0.14 + i * 0.55 + h / 2, 0.22, 0.24, h, 0.3, PALETTE[Math.floor(b.r() * 6)]); }
		}
	}},
	files: {w: 0.95, d: 0.5, h: 1.3, bits: 0xeee7da, cost: 40, build(b) {
		for (const x of [-0.24, 0.24]) { b.box(x, 0.65, 0.24, 0.46, 1.3, 0.48, 0x6b7068); for (let i = 0; i < 4; i++) { b.box(x, 0.18 + i * 0.32, 0.49, 0.4, 0.28, 0.02, 0x858b81); b.box(x, 0.22 + i * 0.32, 0.51, 0.14, 0.03, 0.03, 0x2a2826); } }
		b.box(0.1, 1.38, 0.24, 0.3, 0.16, 0.24, 0xeee7da);
	}},
	vending: {w: 1.05, d: 0.7, h: 2, bits: 0xff5a3c, cost: 1500, build(b) {
		b.box(0, 1, 0.34, 1.05, 2, 0.68, 0x9c1c1a);
		b.glow(-0.13, 1.15, 0.69, 0.66, 1.3, 0.01, 0xffe2b0, 0.55);
		for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) b.box(-0.37 + x * 0.16, 0.62 + y * 0.26, 0.71, 0.1, 0.17, 0.04, PALETTE[(x * 3 + y * 5) % 6]);
		b.glow(0.37, 1.35, 0.69, 0.18, 0.12, 0.02, 0x4dff88, 1.2); b.box(0, 0.25, 0.69, 0.8, 0.2, 0.02, 0x160d0a);
	}},
	cooler: {w: 0.45, d: 0.42, h: 1.45, bits: 0x9fd8ff, cost: 120, build(b) {
		b.box(0, 0.5, 0.21, 0.36, 1, 0.36, 0xe8e2d6); b.can(0, 1.22, 0.21, 0.15, 0.42, 0x6fb7e0); b.box(-0.07, 0.78, 0.4, 0.05, 0.07, 0.05, 0x3f7fd0); b.box(0.07, 0.78, 0.4, 0.05, 0.07, 0.05, RED);
	}},
	fridge: {w: 0.75, d: 0.68, h: 1.9, bits: 0xffffff, cost: 600, build(b) {
		b.box(0, 0.95, 0.33, 0.75, 1.9, 0.66, 0xd8d3c8); b.box(0, 1.25, 0.665, 0.73, 0.02, 0.02, 0x55514b); b.box(0.28, 1.55, 0.69, 0.04, 0.4, 0.04, 0x55514b); b.box(0.28, 0.8, 0.69, 0.04, 0.5, 0.04, 0x55514b); b.box(-0.12, 1.5, 0.67, 0.16, 0.2, 0.01, 0xf3e27a); b.box(-0.05, 1, 0.67, 0.14, 0.1, 0.01, RED);
	}},
	plant: {w: 0.6, d: 0.6, h: 1.4, bits: 0x3f7a4c, cost: 25, build(b) {
		b.can(0, 0.2, 0.3, 0.19, 0.4, 0xa9502f);
		for (let i = 0; i < 11; i++) { const a = i * 2.4; const k = 0.1 + (i % 3) * 0.05; b.leaf(Math.cos(a) * k, 0.72 + (i % 4) * 0.13, 0.3 + Math.sin(a) * k, 0.55, a, 0.5, i % 2 ? 0x3f7a4c : 0x2c5a3a); }
	}},
	sinks: {w: 1.5, d: 0.5, h: 0.95, bits: 0xffffff, cost: 200, build(b) {
		b.box(0, 0.82, 0.24, 1.5, 0.09, 0.48, 0xe6dfd2); for (const x of [-0.4, 0.4]) { b.can(x, 0.86, 0.25, 0.17, 0.03, 0x8fa9a4); b.box(x, 0.98, 0.08, 0.04, 0.2, 0.04, 0xb8b2a8); b.glow(x, 1.6, 0.02, 0.5, 0.7, 0.02, 0x9fbfc4, 0.35); b.box(x, 0.4, 0.2, 0.07, 0.8, 0.07, 0xb8b2a8); }
	}},
	toilet: {w: 0.6, d: 0.75, h: 0.9, bits: 0xffffff, cost: 180, build(b) {
		b.box(0, 0.62, 0.1, 0.44, 0.5, 0.18, 0xeee9df); b.can(0, 0.22, 0.42, 0.18, 0.42, 0xeee9df); b.can(0, 0.45, 0.42, 0.22, 0.05, 0x4a4540);
	}},
	robots: {w: 1.4, d: 0.45, h: 1.3, bits: 0x6fdc8c, cost: 700, build(b) {
		b.box(0, 0.4, 0.22, 1.4, 0.8, 0.44, 0x4b5a55);
		for (const x of [-0.45, 0, 0.45]) { b.box(x, 0.93, 0.22, 0.24, 0.26, 0.2, 0xd9c9ae); b.box(x, 1.14, 0.22, 0.2, 0.15, 0.18, 0x6fdc8c); b.led(x - 0.05, 1.15, 0.32, 0xffffff); b.led(x + 0.05, 1.15, 0.32, 0xffffff); b.box(x, 1.26, 0.22, 0.02, 0.1, 0.02, 0x222222); }
	}},
	bunk: {w: 1.9, d: 0.8, h: 1.7, bits: 0xf6e7cf, cost: 300, build(b) {
		for (const x of [-0.92, 0.92]) for (const z of [0.05, 0.75]) b.box(x, 0.85, z, 0.06, 1.7, 0.06, 0x5b2b14);
		for (const y of [0.4, 1.3]) { b.box(0, y, 0.4, 1.86, 0.14, 0.74, 0x9fb8ff); b.box(-0.65, y + 0.13, 0.4, 0.42, 0.12, 0.5, 0xf6e7cf); b.box(0.3, y + 0.09, 0.4, 1.2, 0.05, 0.76, 0x7a2a22); }
	}},
};

Object.assign(FURNITURE, {
	desk: {w: 1.5, d: 1.25, h: 0.76, bits: 0xd9c9ae, cost: 220, build(b) {
		b.box(0, 0.74, 0.36, 1.5, 0.04, 0.7, 0xd9c9ae);
		for (const x of [-0.68, 0.68]) b.box(x, 0.36, 0.36, 0.05, 0.72, 0.6, 0x3d3a38);
		b.box(0.1, 0.79, 0.3, 0.5, 0.03, 0.06, 0x222222); b.box(0.1, 0.98, 0.28, 0.56, 0.34, 0.03, 0x222222); b.glow(0.1, 0.98, 0.3, 0.5, 0.28, 0.01, 0x8fb4ff, 0.4 + b.r() * 0.3);
		b.box(0, 0.46, 0.92, 0.46, 0.06, 0.44, 0x2f55c8); b.box(0, 0.75, 1.14, 0.44, 0.5, 0.05, 0x2f55c8); b.box(0, 0.22, 0.92, 0.06, 0.44, 0.06, 0x3d3a38); b.box(0, 0.03, 0.92, 0.46, 0.05, 0.46, 0x3d3a38);
	}},
	books: {w: 2, d: 0.6, h: 2, bits: 0xeee7da, cost: 340, build(b) {
		b.box(0, 1, 0.3, 2, 2, 0.05, 0x5b2b14);
		for (const x of [-0.99, 0.99]) b.box(x, 1, 0.3, 0.05, 2, 0.6, 0x5b2b14);
		for (let i = 0; i < 5; i++) {
			b.box(0, 0.08 + i * 0.4, 0.3, 1.96, 0.04, 0.58, 0x7a4b28);
			for (const z of [0.15, 0.45]) for (let x = -0.86; x < 0.8; x += 0.24) if (b.r() < 0.85) { const h = 0.2 + b.r() * 0.1; b.box(x, 0.1 + i * 0.4 + h / 2, z, 0.2, h, 0.2, PALETTE[Math.floor(b.r() * 6)]); }
		}
	}},
	locker: {w: 1.6, d: 0.5, h: 1.9, bits: 0x5c7f79, cost: 150, build(b) {
		b.box(0, 0.95, 0.24, 1.6, 1.9, 0.48, 0x44625d);
		for (let i = 0; i < 4; i++) { b.box(-0.6 + i * 0.4, 0.97, 0.49, 0.36, 1.78, 0.02, 0x5c7f79); b.box(-0.48 + i * 0.4, 1, 0.51, 0.03, 0.14, 0.03, 0x222222); }
	}},
});

const SETS = {
	servers: ['rack', 'rack', 'rack'], store: ['shelf', 'shelf', 'shelf', 'files'], pantry: ['vending', 'cooler', 'fridge'], wc: ['sinks', 'toilet', 'toilet'], mop: ['shelf'],
	power: ['rack'], vent: ['rack', 'files'], vr: ['rack', 'robots', 'plant'], iot: ['robots', 'rack', 'robots', 'plant'], rest: ['bunk', 'bunk', 'plant'], cameras: ['files', 'plant'],
};

function setOf(room) {
	if (SETS[room.kind]) return SETS[room.kind];
	if (/Changing/.test(room.name)) return ['locker', 'locker', 'locker', 'locker', 'locker'];
	if (/Exhibition/.test(room.name)) return ['plant', 'cooler', 'plant'];
	if (/office/i.test(room.name)) return ['files', 'plant'];
	if (/lobby|hall/i.test(room.name)) return ['vending', 'plant', 'cooler', 'plant'];
	if (/Meeting/i.test(room.name)) return ['cooler', 'plant', 'shelf'];
	if (/Corridor|stairs/i.test(room.name)) return ['plant', 'cooler'];
	return ['shelf', 'plant', 'files', 'plant'];
}

// ----------------------------------------------------------------

const m4 = new THREE.Matrix4();
const col = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** Collects simple shapes and draws each kind in one go. */
class Batch {
	constructor(rng) {
		this.r = rng;
		this.lists = {box: [], can: [], leaf: [], glow: [], led: []};
		this.base = new THREE.Matrix4();
	}

	put(kind, x, y, z, w, h, d, color, k = 1, turn = null) {
		m4.compose(new THREE.Vector3(x, y, z), turn ?? new THREE.Quaternion(), new THREE.Vector3(w, h, d));
		this.lists[kind].push([new THREE.Matrix4().multiplyMatrices(this.base, m4), new THREE.Color(color).multiplyScalar(k)]);
	}

	box(x, y, z, w, h, d, color) { this.put('box', x, y, z, w, h, d, color); }
	can(x, y, z, r, h, color) { this.put('can', x, y, z, r, h, r, color); }
	leaf(x, y, z, h, yaw, tilt, color) { this.put('leaf', x, y, z, 0.09, h, 0.03, color, 1, new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * Math.sin(yaw), 0, -tilt * Math.cos(yaw)))); }
	glow(x, y, z, w, h, d, color, k) { this.put('glow', x, y, z, w, h, d, color, k); }
	led(x, y, z, color) { this.put('led', x, y, z, 0.035, 0.035, 0.02, color, 1.5); }

	build(group) {
		const cube = new THREE.BoxGeometry(1, 1, 1);
		const solid = new THREE.MeshLambertMaterial();
		const kinds = {box: [cube, solid], can: [new THREE.CylinderGeometry(1, 0.85, 1, 12), solid], leaf: [new THREE.SphereGeometry(1, 6, 5).scale(1, 0.5, 1), solid], glow: [cube, new THREE.MeshBasicMaterial()], led: [cube, new THREE.MeshBasicMaterial()]};
		const out = {};
		for (const [kind, list] of Object.entries(this.lists)) {
			if (!list.length) continue;
			const [geo, mat] = kinds[kind];
			const mesh = new THREE.InstancedMesh(geo, mat, list.length);
			list.forEach(([m, c], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); });
			group.add(mesh);
			out[kind] = mesh;
		}
		return out;
	}
}

/** Furniture, signs, light and dirt for one floor. All of it follows from the room names on the floor plan. */
export class Dressing {
	constructor(world, rng, {dark = false, openSky = false} = {}) {
		Object.assign(this, {world, rng, dark, openSky, t: 0});
		this.group = new THREE.Group();
		this.colliders = new THREE.Group();
		this.breakables = [];
		// Windows and lift doors stay clear.
		this.taken = [...(world.windows ?? []), ...world.cabs.map(c => ({p: c.origin, n: new THREE.Vector3(-c.side, 0, 0), w: 2.4}))];
		this.neons = [];
		this.fans = [];
		this.batch = new Batch(rng);
		const {nav, rooms, spawn, lifts, stairs} = world;
		this.keep = [spawn, ...stairs, ...lifts, ...rooms.map(r => r.spot)];
		for (const r of rooms) r.cells = nav.cells.map(i => nav.point(i)).filter(p => r.has(p.x, p.z));
		// The roof looks after itself.
		rooms.forEach((r, i) => r.kind !== 'roof' && this.layFloor(r, i));
		this.fillGaps();
		rooms.forEach((r, i) => r.kind !== 'roof' && this.furnish(r, i));
		this.crimeScene();
		this.guideLines();
		this.lamps();
		if (openSky || world.roof) this.skyline();
		this.meshes = this.batch.build(this.group);
		this.leds = this.meshes.led;
		world.group.add(this.group);
	}

	flat(tex, w, h, x, z, yaw, y, opts = {}) {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...opts}));
		m.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
		m.position.set(x, y, z);
		this.group.add(m);
		return m;
	}

	/** The largest of a few sizes at which a decal stays inside the room, or 0. */
	fit(room, w, h, p, yaw, sizes = [1, 0.7, 0.5]) {
		const c = Math.cos(yaw);
		const s = Math.sin(yaw);
		return sizes.find(k => [-0.5, 0, 0.5].every(u => [-0.5, 0, 0.5].every(v => {
			const x = u * w * k;
			const z = v * h * k;
			return room.has(p.x + x * c + z * s, p.z - x * s + z * c);
		}))) ?? 0;
	}

	/** A decal somewhere in the room. It never runs under a wall into the next room. */
	scatter(room, spots, tex, w, h, y, opts) {
		for (let t = 0; t < 10; t++) {
			const p = this.rng.pick(spots);
			const yaw = this.rng() * 6;
			const k = this.fit(room, w, h, p, yaw);
			if (k) return this.flat(tex, w * k, h * k, p.x, p.z, yaw, y, opts);
		}
		return null;
	}

	/** Lays the floor that no room on the drawing covers: strips along the walls, and unnamed corridors. */
	fillGaps() {
		const {rooms, bounds, doors, plan} = this.world;
		const shut = doors.flatMap(({mesh}) => {
			mesh.updateMatrixWorld();
			const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
			return slicePlan(g.applyMatrix4(mesh.matrixWorld).attributes.position.array, 1.4);
		});
		const hall = rooms.findIndex((r, i) => r.kind !== 'roof' && floorOf(r, i) === 'hall');
		const {under, over} = leftovers(bounds, rooms, plan, shut, (x, z) => this.world.hasFloor(x, z));
		for (const [map, y] of [[under, 0.002], [over, 0.0075]]) for (const [k, rects] of map) {
			const i = k === 'hall' ? hall : k;
			if (rects.length && rooms[i] && rooms[i].kind !== 'roof') this.group.add(patch(rects, this.floorMat(rooms[i], i), y));
		}
	}

	floorMat(room, i) {
		const kind = floorOf(room, i);
		const [draw, size] = FLOORS[kind];
		return new THREE.MeshLambertMaterial({map: paint(`floor-${kind}`, 256, 256, draw, size), polygonOffset: true, polygonOffsetFactor: -1, side: THREE.DoubleSide});
	}

	layFloor(room, i) {
		const shape = new THREE.Shape(room.poly.map(p => new THREE.Vector2(p.x, -p.z)));
		const m = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), this.floorMat(room, i));
		m.position.y = 0.004 + (i % 3) * 0.001;
		this.group.add(m);
	}

	/** A flat stretch of wall, `w` wide, seen from inside the room. Doors and existing furniture rule a spot out. */
	wall(room, w, heights, d = 0) {
		const {world, rng} = this;
		for (let t = 0; t < 26; t++) {
			if (!room.cells.length) return null;
			const from = rng.pick(room.cells);
			const a = rng() * Math.PI * 2;
			const eye = new THREE.Vector3(from.x, 1.5, from.z);
			const hit = world.raycast(eye, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), 9);
			if (!hit || Math.abs(hit.normal.y) > 0.1 || Math.abs(hit.point.y - 1.5) > 0.01) continue;
			const n = hit.normal.setY(0).normalize();
			const side = new THREE.Vector3(n.z, 0, -n.x);
			const back = n.clone().negate();
			const fits = [-0.5, -0.25, 0, 0.25, 0.5].every(k => heights.every(y => {
				const o = hit.point.clone().addScaledVector(n, 0.45).addScaledVector(side, k * w).setY(y);
				const h = world.raycast(o, back, 0.8);
				return h && Math.abs(h.distance - 0.45) < 0.05;
			}));
			const p = hit.point.clone().setY(0);
			const q = p.clone().addScaledVector(n, d + 0.4);
			if (!fits || !world.nav.isOpen(q.x, q.z)) continue;
			if (this.taken.some(o => o.n.dot(n) > 0.5 && Math.hypot(o.p.x - p.x, o.p.z - p.z) < (o.w + w) / 2 + 0.15)) continue;
			return {p, n, w, yaw: Math.atan2(n.x, n.z)};
		}
		return null;
	}

	hang(room, tex, w, h, y, opts = {}) {
		const s = this.wall(room, w, [y - h / 2, y, y + h / 2]);
		if (!s) return null;
		this.taken.push(s);
		const mat = opts.glow ? new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false}) : new THREE.MeshLambertMaterial({map: tex, transparent: !!opts.alpha});
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
		m.position.copy(s.p).addScaledVector(s.n, 0.03).setY(y);
		m.rotation.y = s.yaw;
		this.group.add(m);
		return m;
	}

	/** Puts furniture against a wall, unless it would cut off part of the floor. */
	place(room, name) {
		const f = FURNITURE[name];
		const heights = [0.2, 0.9, Math.min(f.h, 1.9)];
		for (let t = 0; t < 4; t++) {
			const s = this.wall(room, f.w, heights, f.d);
			if (!s) return false;
			const c = s.p.clone().addScaledVector(s.n, f.d / 2);
			if (this.keep.some(k => Math.hypot(k.x - c.x, k.z - c.z) < 1.25 + f.w / 2)) continue;
			const side = new THREE.Vector3(s.n.z, 0, -s.n.x);
			const near = (x, z) => Math.abs((x - c.x) * side.x + (z - c.z) * side.z) < f.w / 2 + 0.3 && Math.abs((x - c.x) * s.n.x + (z - c.z) * s.n.z) < f.d / 2 + 0.3;
			if (!this.world.nav.tryClose(near, c.x, c.z, 3)) continue;
			this.stand(f, name, s);
			return true;
		}
		return false;
	}

	/** Builds furniture with its back at s.p, facing s.n. */
	stand(f, name, s) {
			const c = s.p.clone().addScaledVector(s.n, f.d / 2);
			this.taken.push(s);
			this.batch.base.compose(s.p, new THREE.Quaternion().setFromAxisAngle(UP, s.yaw), new THREE.Vector3(1, 1, 1));
			const {lists} = this.batch;
			const from = Object.fromEntries(Object.keys(lists).map(k => [k, lists[k].length]));
			f.build(this.batch);
			const parts = Object.keys(lists).map(k => [k, from[k], lists[k].length]);
			const block = new THREE.Mesh(new THREE.BoxGeometry(f.w, f.h, f.d));
			block.position.copy(c).setY(f.h / 2);
			block.rotation.y = s.yaw;
			this.colliders.add(block);
			this.breakables.push({name, pos: c.clone().setY(f.h * 0.6), n: s.n, reach: Math.max(f.w, f.h) * 0.62, bits: f.bits, cost: f.cost, left: 3, parts});
	}

	/** Rows of desks or bookcases across the middle of a room, along its longest wall. */
	rows(room, name, dx, dz, most) {
		const f = FURNITURE[name];
		let side = null;
		let long = 0;
		room.poly.forEach((a, i) => {
			const b = room.poly[(i + 1) % room.poly.length];
			const l = Math.hypot(b.x - a.x, b.z - a.z);
			if (l > long) { long = l; side = new THREE.Vector3((b.x - a.x) / l, 0, (b.z - a.z) / l); }
		});
		const n = new THREE.Vector3(-side.z, 0, side.x);
		const spots = [];
		for (let i = -9; i <= 9; i++) for (let k = -9; k <= 9; k++) spots.push([i * dx, k * dz]);
		let left = most;
		for (const [u, v] of this.rng.shuffle(spots)) {
			if (!left) return;
			const c = new THREE.Vector3(room.mid.x, 0, room.mid.z).addScaledVector(side, u).addScaledVector(n, v);
			const clear = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => { const x = c.x + (side.x * a * f.w + n.x * b * f.d) * 0.6; const z = c.z + (side.z * a * f.w + n.z * b * f.d) * 0.6; return room.has(x, z) && this.world.nav.isOpen(x, z); });
			if (!clear || this.keep.some(k => Math.hypot(k.x - c.x, k.z - c.z) < 1.3 + f.w / 2)) continue;
			const near = (x, z) => Math.abs((x - c.x) * side.x + (z - c.z) * side.z) < f.w / 2 + 0.3 && Math.abs((x - c.x) * n.x + (z - c.z) * n.z) < f.d / 2 + 0.3;
			if (!this.world.nav.tryClose(near, c.x, c.z, 3)) continue;
			this.stand(f, name, {p: c.clone().addScaledVector(n, -f.d / 2), n, w: f.w, yaw: Math.atan2(n.x, n.z)});
			left--;
		}
	}

	furnish(room, i) {
		const {rng} = this;
		const big = room.cells.length > 60;
		const set = setOf(room);
		for (const name of big && !SETS[room.kind] ? [...set, ...set] : set) this.place(room, name);
		if (this.world.traced?.ground) {
			if (room.name === 'Library') this.rows(room, 'books', 3.2, 2.4, 22);
			else if (/Classroom|studio|Media lab/i.test(room.name)) this.rows(room, 'desk', 2.6, 2.3, 16);
			else if (/office|Exam|Meeting/i.test(room.name)) this.rows(room, 'desk', 2.6, 2.3, 3);
		}
		const teach = /Classroom|studio|lab/i.test(room.name);
		if (teach) this.hang(room, whiteboard((i + Math.floor(rng() * BOARDS.length)) % BOARDS.length), 2.2, 1.1, 1.6);
		if (/Meeting|Service|Recording/i.test(room.name)) this.hang(room, caseBoard(), 2.3, 1.33, 1.6);
		const hall = /lobby|hall|Corridor/i.test(room.name);
		for (let k = 0; k < (hall ? 5 : big ? 3 : 1); k++) this.hang(room, poster(Math.floor(rng() * POSTERS.length)), 0.72, 1.01, 1.62);
		if (hall || room.kind === 'pantry' || room.kind === 'vr' || rng() < 0.12) {
			const pick = Math.floor(rng() * NEON.length);
			const m = this.hang(room, neon(pick), 1.9, 0.53, 2.3, {glow: true});
			if (m) this.neons.push({m, seed: rng() * 9, bad: rng() < 0.4});
		}
		if (hall || big) this.hang(room, clock(), 0.42, 0.42, 2.45, {alpha: true});
		const spots = room.cells.filter(p => this.keep.every(q => Math.hypot(p.x - q.x, p.z - q.z) > 1.6));
		if (!spots.length) return;
		if (big || rng() < 0.3) {
			for (let k = 0; k < (big ? 2 : 1); k++) this.scatter(room, spots, blinds(), 2.6, 3.9, 0.0105, {emissive: 0xaac8ff, emissiveMap: blinds(), emissiveIntensity: 0.5, blending: THREE.AdditiveBlending});
		}
		if (/office|Classroom|Storage|Meeting/i.test(room.name) && rng() < 0.6) this.scatter(room, spots, papers(), 1.8, 1.8, 0.0115);
		if (!this.openSky && this.fans.length < 6 && (room.kind === 'pantry' || (big && rng() < 0.5)) && this.fit(room, 2.2, 2.2, room.spot, 0, [1])) this.fan(room.spot);
	}

	fan(p) {
		const g = new THREE.Group();
		const dark = new THREE.MeshLambertMaterial({color: 0x3a2418});
		for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.02, 0.17), dark); b.position.set(Math.cos(i * 1.571) * 0.58, 0, -Math.sin(i * 1.571) * 0.58); b.rotation.y = i * 1.571; g.add(b); }
		const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 12), dark);
		hub.position.y = 0.12;
		g.add(hub);
		g.position.set(p.x, 2.72, p.z);
		this.fans.push(g);
		this.group.add(g);
	}

	/** One room per floor has a chalk outline, evidence markers and yellow tape. */
	crimeScene() {
		const {rng, world} = this;
		const rooms = world.rooms.filter(r => r.kind === 'plain' && r.cells.length > 25);
		let room;
		let free = [];
		while (rooms.length && !free.length) {
			room = rooms.splice(Math.floor(rng() * rooms.length), 1)[0];
			free = room.cells.filter(p => Math.hypot(p.x - room.spot.x, p.z - room.spot.z) > 2 && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([x, z]) => world.nav.isOpen(p.x + x, p.z + z)));
		}
		if (!free.length) return;
		const p = this.scene = rng.pick(free);
		const turn = rng() * 6;
		const size = 2 * (this.fit(room, 2, 2, p, turn) || 0.5);
		this.flat(chalk(), size, size, p.x, p.z, turn, 0.0125);
		for (let i = 0; i < 5; i++) {
			const a = i * 1.257 + rng() * 0.6;
			const x = p.x + Math.cos(a) * 1.35;
			const z = p.z + Math.sin(a) * 1.35;
			if (!world.nav.isOpen(x, z)) continue;
			this.batch.base.makeTranslation(x, 0, z);
			this.batch.put('box', 0, 0.09, 0, 0.13, 0.19, 0.02, 0xf2c230, 1, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, a, 0, 'YXZ')));
			this.batch.put('glow', 0, 0.1, 0, 0.05, 0.07, 0.03, 0x1b0f0a, 1, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, a, 0, 'YXZ')));
		}
		for (let k = 0; k < 2; k++) this.hang(room, tape(), 3.2, 0.2, 1.05 + k * 0.35);
	}

	/** Coffee footprints from the crime scene towards wherever the machine is hiding. */
	tracks(target) {
		if (!this.scene) return;
		const {nav} = this.world;
		const field = nav.field(target.x, target.z);
		const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({map: shoe(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3}), 44);
		let at = this.scene;
		let n = 0;
		for (let i = 0; i < 44; i++) {
			const to = nav.next(field, at.x, at.z);
			if (!to) break;
			const yaw = Math.atan2(at.x - to.x, at.z - to.z);
			const s = i % 2 ? 0.11 : -0.11;
			m4.compose(new THREE.Vector3(to.x + Math.cos(yaw) * s, 0.013, to.z - Math.sin(yaw) * s), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new THREE.Vector3(1, 1, 1));
			mesh.setMatrixAt(n++, m4);
			at = to;
		}
		mesh.count = n;
		this.group.add(mesh);
	}

	/** Painted lines on the floor, as in a hospital: follow a colour from the lifts to its special room. */
	guideLines() {
		const {nav, lifts, rooms} = this.world;
		const seen = new Set();
		const goals = rooms.filter(r => KIND_COLORS[r.kind] && !seen.has(r.kind) && seen.add(r.kind));
		const pos = [];
		const color = [];
		goals.forEach((room, k) => {
			const field = nav.field(room.spot.x, room.spot.z);
			let pts = [lifts[1]];
			for (let i = 0; i < 400; i++) { const p = nav.next(field, pts.at(-1).x, pts.at(-1).z); if (!p) break; pts.push(p); }
			for (let s = 0; s < 4; s++) pts = pts.map((p, i) => (i && i < pts.length - 1 ? {x: (pts[i - 1].x + p.x * 2 + pts[i + 1].x) / 4, z: (pts[i - 1].z + p.z * 2 + pts[i + 1].z) / 4} : p));
			col.set(KIND_COLORS[room.kind]);
			const off = (k - (goals.length - 1) / 2) * 0.1;
			const edge = pts.map((p, i) => {
				const a = pts[Math.max(0, i - 1)];
				const b = pts[Math.min(pts.length - 1, i + 1)];
				const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
				const nx = -(b.z - a.z) / l;
				const nz = (b.x - a.x) / l;
				return [p.x + nx * (off - 0.03), p.z + nz * (off - 0.03), p.x + nx * (off + 0.03), p.z + nz * (off + 0.03)];
			});
			for (let i = 1; i < edge.length; i++) {
				const [ax, az, bx, bz] = edge[i - 1];
				const [cx, cz, dx, dz] = edge[i];
				pos.push(ax, 0, az, bx, 0, bz, cx, 0, cz, cx, 0, cz, bx, 0, bz, dx, 0, dz);
				for (let v = 0; v < 6; v++) color.push(col.r, col.g, col.b);
			}
		});
		if (!pos.length) return;
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
		geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
		const lines = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2}));
		lines.position.y = 0.0095;
		this.group.add(lines);
	}

	/** Ceiling panels. Some are dead, and all of them are off in a blackout, until somebody finds the fuse box. */
	lamps() {
		if (this.openSky) return;
		const spots = [];
		for (const r of this.world.rooms) if (r.kind !== 'roof') for (const p of r.cells) if (Math.round(p.x / 0.5) % 7 === 0 && Math.round(p.z / 0.5) % 7 === 0 && this.fit(r, 1.1, 0.55, p, 0, [1])) spots.push(p);
		this.panels = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.04, 0.55), new THREE.MeshBasicMaterial(), spots.length);
		spots.forEach((p, i) => { this.panels.setMatrixAt(i, m4.makeTranslation(p.x, 3, p.z)); this.panels.setColorAt(i, col.set(0xffedc8).multiplyScalar(this.rng() < 0.3 ? 0.12 : 0.85)); });
		this.group.add(this.panels);
		this.lights(!this.dark);
	}

	lights(on) { this.panels?.material.color.setScalar(on ? 1 : 0.06); }

	/** With the ceiling gone you can see the city. It never sleeps either. */
	skyline() {
		const {rng} = this;
		const windows = paint('windows', 128, 256, (g, w, h, r) => { g.fillStyle = '#0b0f1d'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.fillStyle = r() < 0.4 ? ['#ffcf7a', '#ffe9b8', '#8fb4ff'][Math.floor(r() * 3)] : '#151b30'; g.fillRect(x * 16 + 4, y * 16 + 4, 8, 9); } });
		const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({map: windows, fog: false}), 90);
		for (let i = 0; i < 90; i++) {
			const a = (i / 90) * Math.PI * 2;
			const d = 110 + rng() * 60;
			const h = 50 + rng() * 60;
			m4.compose(new THREE.Vector3(Math.cos(a) * d, h / 2 - 45, Math.sin(a) * d), new THREE.Quaternion().setFromAxisAngle(UP, rng() * 3), new THREE.Vector3(9 + rng() * 9, h, 9 + rng() * 9));
			mesh.setMatrixAt(i, m4);
		}
		const moon = new THREE.Mesh(new THREE.SphereGeometry(16, 32, 20), new THREE.MeshBasicMaterial({color: 0xf6e7cf, fog: false}));
		moon.position.set(-95, 85, -100);
		this.group.add(mesh, moon);
	}

	/** Shots wreck furniture: it spits out beans, and somebody will get the bill. */
	hit(point, game) {
		const b = this.breakables.find(o => o.left > 0 && o.pos.distanceTo(point) < o.reach);
		if (!b) return;
		b.left--;
		game.fx.emit(point, {count: 9, color: b.bits, speed: 3.5, size: 0.06});
		if (b.left) return;
		game.damage += b.cost;
		this.wreck(b);
		game.fx.emit(b.pos, {count: 26, color: b.bits, speed: 5, size: 0.09, life: 0.9});
		game.dropBeans(b.pos.clone().addScaledVector(b.n, 0.8), b.name === 'vending' ? 5 : 1);
		audio.burst();
		game.think('wreck');
	}

	/** Lights out, scorched, and every piece knocked out of place. */
	wreck(b) {
		const turn = new THREE.Quaternion();
		const spin = new THREE.Matrix4();
		const at = new THREE.Vector3();
		const size = new THREE.Vector3();
		for (const [kind, from, to] of b.parts) {
			const mesh = this.meshes[kind];
			if (!mesh || from === to) continue;
			for (let i = from; i < to; i++) {
				mesh.getColorAt(i, col);
				mesh.setColorAt(i, col.multiplyScalar(kind === 'glow' || kind === 'led' ? 0.03 : 0.3));
				mesh.getMatrixAt(i, m4);
				m4.decompose(at, turn, size);
				const small = Math.max(size.x, size.y, size.z) < 0.5;
				const k = small ? 0.5 : 0.07;
				turn.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k)));
				if (small) at.y = Math.max(0.06, at.y - Math.random() * 0.12);
				mesh.setMatrixAt(i, spin.compose(at, turn, size));
			}
			mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
		}
	}

	update(dt, calm) {
		this.t += dt;
		for (const f of this.fans) f.rotation.y += dt * 2.2;
		if (this.leds) this.leds.material.color.setScalar(calm || Math.sin(this.t * 7) + Math.sin(this.t * 11.3) > -0.6 ? 1 : 0.25);
		for (const n of this.neons) n.m.material.color.setScalar(!calm && n.bad && Math.sin(this.t * 23 + n.seed) * Math.sin(this.t * 3.1 + n.seed) > 0.55 ? 0.35 : 1.5);
	}

	dispose() {
		this.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.dispose?.(); } });
	}
}
