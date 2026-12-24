import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {COLORS} from './util.js';

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const s = new THREE.Vector3();
const up = new THREE.Vector3(0, 0, 1);
const col = new THREE.Color();
const PARTICLES = 500;
const SPLATS = 260;

/** Pooled particles and coffee stains. */
export class Fx {
	constructor() {
		this.group = new THREE.Group();
		this.points = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), PARTICLES);
		this.points.frustumCulled = false;
		this.pool = Array.from({length: PARTICLES}, () => ({life: 0, max: 1, size: 0, grav: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3()}));
		this.next = 0;
		m.makeScale(0, 0, 0);
		for (let i = 0; i < PARTICLES; i++) { this.points.setMatrixAt(i, m); this.points.setColorAt(i, col.set(0xffffff)); }
		this.splats = new THREE.InstancedMesh(blob(), new THREE.MeshStandardMaterial({color: 0x2b1206, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide}), SPLATS);
		this.splats.frustumCulled = false;
		for (let i = 0; i < SPLATS; i++) this.splats.setMatrixAt(i, m);
		this.nextSplat = 0;
		this.group.add(this.points, this.splats);
	}

	emit(pos, {count = 8, color = COLORS.crema, speed = 3, size = 0.05, life = 0.6, grav = 9, vel = null} = {}) {
		for (let i = 0; i < count; i++) {
			const p = this.pool[this.next];
			p.pos.copy(pos);
			p.vel.randomDirection().multiplyScalar(speed * (0.3 + Math.random() * 0.7));
			if (vel) p.vel.add(vel);
			p.life = p.max = life * (0.6 + Math.random() * 0.6);
			p.size = size * (0.5 + Math.random());
			p.grav = grav;
			this.points.setColorAt(this.next, col.set(color));
			this.next = (this.next + 1) % PARTICLES;
		}
		this.points.instanceColor.needsUpdate = true;
	}

	splat(point, normal, size = 0.25) {
		q.setFromUnitVectors(up, normal);
		q.multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.random() * 6.28));
		s.setScalar(size * (0.6 + Math.random() * 0.8));
		m.compose(point.clone().addScaledVector(normal, 0.012), q, s);
		this.splats.setMatrixAt(this.nextSplat, m);
		this.splats.instanceMatrix.needsUpdate = true;
		this.nextSplat = (this.nextSplat + 1) % SPLATS;
	}

	clear() {
		m.makeScale(0, 0, 0);
		for (let i = 0; i < SPLATS; i++) this.splats.setMatrixAt(i, m);
		this.splats.instanceMatrix.needsUpdate = true;
		for (const p of this.pool) p.life = 0;
	}

	update(dt) {
		q.identity();
		for (let i = 0; i < PARTICLES; i++) {
			const p = this.pool[i];
			if (p.life > 0) {
				p.life -= dt;
				p.vel.y -= p.grav * dt;
				p.pos.addScaledVector(p.vel, dt);
			}
			s.setScalar(p.life > 0 ? p.size * (p.life / p.max) : 0);
			m.compose(p.pos, q, s);
			this.points.setMatrixAt(i, m);
		}
		this.points.instanceMatrix.needsUpdate = true;
	}
}

function blob() {
	const shape = new THREE.Shape();
	const n = 22;
	for (let i = 0; i <= n; i++) {
		const a = ((i % n) / n) * Math.PI * 2;
		const r = 0.75 + 0.35 * Math.sin(a * 5 + 1) * Math.sin(a * 3);
		if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
	}
	return new THREE.ShapeGeometry(shape);
}

const CaffeineShader = {
	uniforms: {tDiffuse: {value: null}, time: {value: 0}, sleepy: {value: 0}, wired: {value: 0}, drunk: {value: 0}, hurt: {value: 0}},
	vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
	fragmentShader: `
		uniform sampler2D tDiffuse; uniform float time, sleepy, wired, drunk, hurt; varying vec2 vUv;
		void main(){
			vec2 uv=vUv, c=uv-.5; float r=dot(c,c);
			uv+=drunk*.018*vec2(sin(uv.y*7.+time*2.1),cos(uv.x*6.+time*1.7));
			float ca=wired*.012*(.4+r*3.)+hurt*.012;
			vec3 col=vec3(texture2D(tDiffuse,uv+c*ca).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-c*ca).b);
			float g=dot(col,vec3(.3,.59,.11));
			col=mix(col,vec3(g)*.8,sleepy*.9);
			col*=1.+wired*.18;
			// Eyelids close from the top and bottom as you fall asleep.
			float lid=abs(c.y)*2.+sleepy*(.55+.12*sin(time*1.4));
			col*=1.-smoothstep(.92,1.18,lid)*step(.01,sleepy);
			col=mix(col,vec3(.75,.05,.03),hurt*r*1.8);
			col*=1.-r*.55;
			gl_FragColor=vec4(col,1.);
		}`,
};

const columnVertex = `
	varying float vUp; varying vec3 vAt; varying vec3 vOut;
	void main(){ vUp=uv.y; vec4 p=modelMatrix*vec4(position,1.); vAt=p.xyz; vOut=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`;
const columnFragment = `
	uniform vec3 color; uniform float strength; varying float vUp; varying vec3 vAt; varying vec3 vOut;
	void main(){
		vec3 to=cameraPosition-vAt; float far=length(to.xz);
		float round=max(0.,dot(normalize(vOut.xz),to.xz/max(far,.001)));
		// Soft at the sides, fading upwards, and gone before you walk into it.
		gl_FragColor=vec4(color,strength*round*round*pow(1.-vUp,1.6)*smoothstep(.5,2.2,far));
		#include <colorspace_fragment>
	}`;

/** A shaft of light standing on the floor, with a ring around its foot. */
export function lightColumn(color, radius, height, strength) {
	const g = new THREE.Group();
	const shaft = new THREE.Mesh(
		new THREE.CylinderGeometry(radius, radius, height, 28, 1, true).translate(0, height / 2, 0),
		new THREE.ShaderMaterial({uniforms: {color: {value: new THREE.Color(color)}, strength: {value: strength}}, vertexShader: columnVertex, fragmentShader: columnFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}),
	);
	const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.9, radius, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color, transparent: true, opacity: 0.7, depthWrite: false}));
	ring.position.y = 0.022;
	g.add(shaft, ring);
	return g;
}

export class Post {
	constructor(renderer, scene, camera) {
		this.renderer = renderer;
		this.composer = new EffectComposer(renderer);
		this.render3d = new RenderPass(scene, camera);
		this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.45, 1.1);
		this.caffeine = new ShaderPass(CaffeineShader);
		this.composer.addPass(this.render3d);
		this.composer.addPass(this.bloom);
		this.composer.addPass(this.caffeine);
		this.composer.addPass(new OutputPass());
		this.slow = 0;
		this.level = 0;
	}

	get u() { return this.caffeine.uniforms; }

	resize(w, h) {
		this.composer.setPixelRatio(this.renderer.getPixelRatio());
		this.composer.setSize(w, h);
	}

	/** Lowers quality when the frame rate stays bad. */
	tune(dt) {
		if (dt > 0.2) return;
		this.slow = this.slow * 0.98 + dt * 0.02;
		this.frames = (this.frames ?? 0) + 1;
		if (this.frames < 150 || this.slow < 1 / 38 || this.level >= 3) return;
		this.frames = 0;
		this.level++;
		if (this.level === 1) this.renderer.setPixelRatio(1);
		if (this.level === 2) this.bloom.enabled = false;
		if (this.level === 3) this.renderer.setPixelRatio(0.7);
		this.resize(innerWidth, innerHeight);
	}
}
