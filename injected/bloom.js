(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || R.module('bloom')) return;

	let ctx = null;
	let THREE = null;
	let gfx = null;
	let broken = false;
	const stats = (R.saberBloomStats = {frames: 0});

	const cfg = () => R.settings.visuals.sabers;

	function enabled() {
		const s = cfg();
		return !broken && R.active() && s.style === 'custom' && !!(s.bloom && s.bloom.enabled) && !!R.saberGlow && R.saberGlow.count() > 0;
	}

	function setup(width, height) {
		const w = Math.max(1, Math.round(width / 2));
		const h = Math.max(1, Math.round(height / 2));
		if (!gfx) {
			const target = new THREE.WebGLRenderTarget(w, h, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat});
			const pass = new THREE.UnrealBloomPass(new THREE.Vector2(w, h), 1, 0.5, 0);
			pass.renderToScreen = false;
			const copy = THREE.CopyShader;
			const material = new THREE.ShaderMaterial({
				uniforms: THREE.UniformsUtils.clone(copy.uniforms),
				vertexShader: copy.vertexShader,
				fragmentShader: copy.fragmentShader,
				blending: THREE.AdditiveBlending,
				depthTest: false,
				depthWrite: false,
				transparent: true,
			});
			const quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), material);
			quad.frustumCulled = false;
			const scene = new THREE.Scene();
			scene.add(quad);
			gfx = {target, pass, material, scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), w, h};
		} else if (gfx.w !== w || gfx.h !== h) {
			gfx.target.setSize(w, h);
			gfx.pass.setSize(w, h);
			gfx.w = w;
			gfx.h = h;
		}
		return gfx;
	}

	function apply(camera) {
		if (!enabled() || !camera) return false;
		const renderer = ctx.renderer;
		const scene = ctx.scene.object3D;
		const size = renderer.getDrawingBufferSize();
		const g = setup(size.width, size.height);
		const s = cfg().bloom;
		const clearColor = renderer.getClearColor().clone();
		const clearAlpha = renderer.getClearAlpha();
		const mask = camera.layers.mask;
		const background = scene.background;
		const autoClearColor = renderer.autoClearColor;
		try {
			renderer.autoClearColor = true;
			renderer.setClearColor(0x000000, 0);
			scene.background = null;
			camera.layers.set(R.saberGlow.layer);
			renderer.render(scene, camera, g.target, true);
			g.pass.strength = 1.5 * (Number(s.strength) || 0) / 100;
			g.pass.radius = Math.min(1, Math.max(0, (Number(s.size) || 0) / 100));
			g.pass.threshold = Math.min(1, Math.max(0, (Number(s.threshold) || 0) / 100));
			g.pass.render(renderer, null, g.target, 0, false);
			g.material.uniforms.tDiffuse.value = g.pass.renderTargetsHorizontal[0].texture;
			g.material.uniforms.opacity.value = 1;
			renderer.render(g.scene, g.camera, undefined, false);
			stats.frames++;
			return true;
		} catch (e) {
			broken = true;
			R.log.warn('saber bloom disabled', e);
			return false;
		} finally {
			camera.layers.mask = mask;
			scene.background = background;
			renderer.setClearColor(clearColor, clearAlpha);
			renderer.autoClearColor = autoClearColor;
		}
	}

	function hookMainRender() {
		const scene = ctx.scene;
		const main = scene.mainRenderer;
		if (!main || main.__blpBloom || typeof main.render !== 'function') return;
		if (!THREE.UnrealBloomPass || !THREE.CopyShader || !THREE.LuminosityHighPassShader) {
			broken = true;
			R.log.warn('this replayer build has no UnrealBloomPass: saber bloom unavailable');
			return;
		}
		const render = main.render;
		main.render = function (object, camera, renderTarget, forceClear, cameraData) {
			const out = render.apply(this, arguments);
			if (!renderTarget && camera === scene.camera) apply(camera);
			return out;
		};
		main.__blpBloom = true;
	}

	R.saberBloom = {apply, enabled, target: () => (gfx ? gfx.target : null), pass: () => (gfx ? gfx.pass : null)};

	R.register({
		name: 'bloom',
		init(c) {
			ctx = c;
			THREE = c.THREE;
			hookMainRender();
		},
		maintain() {
			hookMainRender();
		},
	});
})();
