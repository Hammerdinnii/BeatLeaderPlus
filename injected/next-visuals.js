(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || !R.viewer || R.module('visuals')) return;
	const U = window.BLP.utils;
	const t = (k, v) => R.t(k, v);

	const MAX_PARTICLES = 600;
	const PARTICLE_SIZE = 0.05;
	const DISC = [0, 1];

	let ctx = null;
	const st = {particles: [], markers: []};
	const vis = () => R.settings.visuals;

	function hitColor(hand) {
		const c = R.official.get(hand === 1 ? 'saberBColor' : 'saberAColor');
		return U.mixColors(U.isHexColor(c) ? c : '#ffffff', '#ffffff', 0.35);
	}

	function accuracyColor(score) {
		const h = vis().accuracyHeat;
		return score >= 115 ? h.c115 : score >= 110 ? h.c110 : score >= 105 ? h.c105 : score >= 100 ? h.c100 : h.low;
	}

	const accuracyParticles = () => vis().accuracyHeat.enabled && vis().accuracyHeat.target !== 'notes';

	function hitBurst({note, hand}) {
		const fx = vis().effects;
		const mode = accuracyParticles() ? 'accuracy' : fx.particleColorMode;
		const color = mode === 'custom' ? fx.particleColor : mode === 'accuracy' ? accuracyColor(note.score) : hitColor(hand);
		const count = Math.round(14 * U.clamp((Number(fx.particleIntensity) || 100) / 100, 0.1, 4));
		for (let i = 0; i < count; i++) {
			const life = 0.35 + Math.random() * 0.35;
			st.particles.push({
				at: note.cutPoint.slice(),
				v: [(Math.random() - 0.5) * 2.2, Math.random() * 1.6, (Math.random() - 0.5) * 2.2],
				color,
				life,
				max: life,
			});
		}
		if (st.particles.length > MAX_PARTICLES) st.particles.splice(0, st.particles.length - MAX_PARTICLES);
	}

	function moveParticles(dt) {
		st.particles = st.particles.filter(p => {
			p.life -= dt;
			p.v[1] -= 1.8 * dt;
			p.v[0] *= 0.97;
			p.v[2] *= 0.97;
			for (let k = 0; k < 3; k++) p.at[k] += p.v[k] * dt;
			return p.life > 0;
		});
	}

	function particleQuads(out) {
		if (!st.particles.length) return;
		const [, , , x, y, z, w] = ctx.bsr.player.camera_state();
		const right = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)].map(v => v * PARTICLE_SIZE);
		const down = [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)].map(v => -v * PARTICLE_SIZE);
		for (const p of st.particles) {
			out.push(R.hud.quad({kind: R.hud.KIND.ring, at: p.at.map((v, k) => v - (right[k] + down[k]) / 2), right, down, opacity: p.life / p.max, color: p.color, params: DISC}));
		}
	}

	function addMarker(note, color) {
		const {markerStyle, markerLifetime} = vis().effects;
		if (!markerStyle || markerStyle === 'none') return;
		const life = Number(markerLifetime) || 1.5;
		const turn = R.hud.turner(R.hud.yaw());
		const at = note.position ? note.position.slice() : turn([0, 1.2, 1]);
		st.markers.push({style: markerStyle, at, turn, color, life, max: life});
	}

	function bar(m, dy, length, thickness, angle, opacity) {
		const along = m.turn([Math.cos(angle) * length, Math.sin(angle) * length, 0]);
		const across = m.turn([Math.sin(angle) * thickness, -Math.cos(angle) * thickness, 0]);
		const at = m.at.map((v, k) => v + (k === 1 ? dy : 0) - (along[k] + across[k]) / 2);
		return R.hud.quad({kind: R.hud.KIND.plain, at, right: along, down: across, opacity, color: m.color});
	}

	function markerQuads(out) {
		for (const m of st.markers) {
			const left = m.life / m.max;
			const size = 1 + (1 - left) * 0.4;
			const opacity = 0.95 * left;
			if (m.style === 'ring') {
				const d = 0.46 * size;
				const right = m.turn([d, 0, 0]);
				out.push(R.hud.quad({kind: R.hud.KIND.ring, at: m.at.map((v, k) => v - right[k] / 2 + (k === 1 ? d / 2 : 0)), right, down: [0, -d, 0], opacity, color: m.color, params: [0.546, 1]}));
			} else if (m.style === 'cross') {
				out.push(bar(m, 0, 0.45 * size, 0.06 * size, Math.PI / 4, opacity), bar(m, 0, 0.45 * size, 0.06 * size, -Math.PI / 4, opacity));
			} else out.push(bar(m, 1.5 - m.at[1], 3, 0.07 * size, Math.PI / 2, opacity));
		}
	}

	function animate(dt) {
		moveParticles(dt);
		st.markers = st.markers.filter(m => (m.life -= dt) > 0);
		const quads = [];
		markerQuads(quads);
		particleQuads(quads);
		R.hud.setEffects(quads);
	}

	function clear() {
		st.particles = [];
		st.markers = [];
		R.hud.setEffects([]);
	}

	function flash(hex) {
		let el = document.getElementById('blp-r-flash');
		if (!el) {
			el = R.ui.h('div', {id: 'blp-r-flash', class: 'blp-r-flash'});
			document.body.appendChild(el);
		}
		const intensity = U.clamp((Number(vis().effects.flashIntensity) || 35) / 100, 0.05, 1);
		el.style.transition = 'none';
		el.style.background = `radial-gradient(ellipse at center, transparent 35%, ${U.withAlpha(hex, intensity)} 100%)`;
		el.style.opacity = '1';
		void el.offsetWidth;
		el.style.transition = 'opacity 0.45s ease-out';
		el.style.opacity = '0';
	}

	function onNote(evt) {
		if (!R.active()) return;
		const fx = vis().effects;
		if (evt.kind === 'good') {
			if (fx.hitParticles || accuracyParticles()) hitBurst(evt);
			return;
		}
		const mistake = {miss: [fx.missFlash, fx.missColor], bad: [fx.badCutFlash, fx.badCutColor], bomb: [fx.bombFlash, fx.bombColor]}[evt.kind];
		if (!mistake) return;
		const [flashes, color] = mistake;
		if (flashes) flash(color);
		addMarker(evt.note, color);
	}

	R.pictureFilter = function () {
		if (!ctx || !R.active()) return '';
		const p = vis().picture;
		return Object.entries({brightness: 'brightness', contrast: 'contrast', saturation: 'saturate'})
			.map(([key, fn]) => [fn, U.clamp(Number(p[key]), 0, 300)])
			.filter(([, v]) => isFinite(v) && v !== 100)
			.map(([fn, v]) => `${fn}(${v / 100})`)
			.join(' ');
	};

	const set = (path, value) => R.setPath('visuals.' + path, value);

	function renderEffects(body) {
		const ui = R.ui;
		const fx = vis().effects;
		for (const key of ['missFlash', 'badCutFlash', 'bombFlash']) body.appendChild(ui.toggle(t('f.visuals.effects.' + key), fx[key], v => set('effects.' + key, v)));
		const markers = ['none', 'ring', 'cross', 'pillar'].map(v => ({value: v, label: t('marker.' + v)}));
		body.appendChild(ui.select(t('f.visuals.effects.markerStyle'), markers, fx.markerStyle, v => set('effects.markerStyle', v)));
		body.appendChild(ui.toggle(t('f.visuals.effects.hitParticles'), fx.hitParticles, v => set('effects.hitParticles', v)));
	}

	function renderPicture(body) {
		const ui = R.ui;
		const p = vis().picture;
		for (const key of ['brightness', 'contrast', 'saturation']) {
			const [min, max] = key === 'saturation' ? [0, 200] : [50, 150];
			body.appendChild(ui.range(t('f.visuals.picture.' + key), {min, max, step: 5, value: p[key], unit: '%'}, v => set('picture.' + key, v)));
		}
		if (R.pictureFilter()) body.appendChild(ui.row(ui.button(t('common.reset'), () => set('picture', {brightness: 100, contrast: 100, saturation: 100}))));
	}

	R.register({
		name: 'visuals',
		init(c) {
			ctx = c;
			R.on('note', onNote);
			R.ui.addSettingsSection({id: 'effects', order: 30, title: () => t('r.sect.effects'), render: renderEffects});
			R.ui.addSettingsSection({id: 'picture', order: 45, title: () => t('r.sect.picture'), render: renderPicture});
		},
		onSettings() {
			if (!ctx) return;
			ctx.canvas.style.filter = R.pictureFilter();
			if (!R.active()) clear();
		},
		onReplayUnload: clear,
		tick(frame) {
			animate(frame.dt);
		},
	});
})();
