(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || !R.viewer || R.module('hud')) return;
	const {utils: U, pp: PP} = window.BLP;
	const t = (k, v) => R.t(k, v);

	const QUAD = 28;
	const KIND = {letter: 0, plain: 1, ring: 2};
	const PIVOT = [0, 1, 4];
	const LINES = {pp: [-1.8, -0.35, 4], lastCut: [1.8, -0.15, 4], rank: [1.8, -0.35, 4]};
	const TEXT_COLOR = '#fafafa';
	const FONT_URL = 'assets/fonts/Teko-Bold.json';
	const ATLAS = 1024;

	let ctx = null;
	let send = null;
	const hud = {base: null, effects: [], font: null, lines: {pp: '', lastCut: '', rank: ''}, dirty: false};
	const cfg = () => R.settings.overlay;

	function quad({kind, at, right, down, opacity = 1, uv = [0, 0, 0, 0], color, params = [0, 0]}) {
		const c = U.hexToRgb(color);
		return [...at, kind, ...right, opacity, ...down, 0, ...uv, c.r / 255, c.g / 255, c.b / 255, 1, 0, 0, 0, 0, params[0], params[1], 0, 0];
	}

	function turner(degrees) {
		const c = Math.cos((degrees * Math.PI) / 180);
		const s = Math.sin((degrees * Math.PI) / 180);
		return ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
	}

	const hudYaw = () => ctx.bsr.player.camera_state()[8] || 0;

	async function loadFont() {
		try {
			const font = await (await fetch(new URL(FONT_URL, location.origin + '/'))).json();
			const letters = new Map(font.chars.map(ch => [ch.id, ch]));
			const digits = font.chars.filter(ch => ch.id >= 48 && ch.id <= 57);
			hud.font = {letters, base: font.common.base, digitWidth: digits.reduce((sum, ch) => sum + ch.xadvance, 0) / digits.length};
			hud.dirty = true;
		} catch (e) {
			R.log.warn('HUD font unavailable: no PP, last cut or rank line', e);
		}
	}

	function textQuads(text, anchor, turn) {
		const {letters, base, digitWidth} = hud.font;
		const unit = 3 / (40.5 * digitWidth);
		const placed = [];
		let pen = 0;
		let width = 0;
		for (const ch of text) {
			const letter = letters.get(ch.codePointAt(0));
			if (!letter) continue;
			placed.push([letter, pen + letter.xoffset]);
			width = pen + letter.width + letter.xoffset;
			pen += letter.xadvance - 2;
		}
		return placed.map(([l, x]) =>
			quad({
				kind: KIND.letter,
				at: turn([anchor[0] + (x - width / 2) * unit, anchor[1] + (base / 2 - l.yoffset) * unit, anchor[2]]),
				right: turn([l.width * unit, 0, 0]),
				down: [0, -l.height * unit, 0],
				uv: [l.x / ATLAS, l.y / ATLAS, (l.x + l.width) / ATLAS, (l.y + l.height) / ATLAS],
				color: TEXT_COLOR,
			})
		);
	}

	function partOf(q, i, unturn) {
		const [x, y, z] = unturn([0, 1, 2].map(k => q[i + k] + (q[i + 4 + k] + q[i + 8 + k]) / 2));
		if (z < 3) return null;
		if (q[i + 3] === KIND.plain) return 'energy';
		if (x < 0) return y > 1.8 ? 'misses' : y > 0.9 ? 'combo' : 'accuracy';
		return y > 1.75 ? null : y > 0.9 ? 'multiplier' : 'score';
	}

	function compose() {
		const base = hud.base || new Float32Array(0);
		const h = cfg().hud;
		const scale = U.clamp(Number(h.scale) || 100, 30, 300) / 100;
		const lift = Number(h.height) || 0;
		const color = h.colorOverride && U.isHexColor(h.color) ? U.hexToRgb(h.color) : null;
		const yaw = hudYaw();
		const unturn = turner(-yaw);
		const pivot = turner(yaw)(PIVOT);
		const out = [];

		const add = (q, i, isPart) => {
			const at = out.length;
			for (let k = 0; k < QUAD; k++) out.push(q[i + k]);
			if (!isPart) return;
			for (let k = 0; k < 3; k++) {
				out[at + k] = pivot[k] + (out[at + k] - pivot[k]) * scale + (k === 1 ? lift : 0);
				out[at + 4 + k] *= scale;
				out[at + 8 + k] *= scale;
			}
			if (color && q[i + 3] === KIND.letter) {
				out[at + 16] = color.r / 255;
				out[at + 17] = color.g / 255;
				out[at + 18] = color.b / 255;
			}
		};

		let shown = false;
		for (let i = 0; i + QUAD <= base.length; i += QUAD) {
			const part = partOf(base, i, unturn);
			shown = shown || !!part;
			if (part ? h.show[part] !== false : !(R.viewer.capturing && isTitle(base, i, unturn))) add(base, i, !!part);
		}
		if (shown && hud.font && !R.overlaysHidden) {
			const turn = turner(yaw);
			for (const key of Object.keys(LINES)) {
				if (hud.lines[key]) for (const q of textQuads(hud.lines[key], LINES[key], turn)) add(q, 0, true);
			}
		}
		if (!R.overlaysHidden) for (const q of hud.effects) add(q, 0, false);
		return new Float32Array(out);
	}

	const isTitle = (q, i, unturn) => unturn([q[i], q[i + 1], q[i + 2]])[2] < 3;

	function refresh() {
		hud.dirty = false;
		if (send && hud.base) send(R.active() ? compose() : hud.base);
	}

	R.hud = {
		refresh,
		quad,
		KIND,
		yaw: hudYaw,
		turner,
		setEffects(quads) {
			if (!quads.length && !hud.effects.length) return;
			hud.effects = quads;
			hud.dirty = true;
		},
	};

	const rated = {score: null, ratings: null};
	function ratings() {
		const score = ctx.bsr.load && ctx.bsr.load.loader.score;
		if (score !== rated.score) Object.assign(rated, {score, ratings: score ? PP.ratings(score.difficulty, score.modifiers) : null});
		return rated.ratings;
	}

	function ppText() {
		if (!cfg().ppInHud) return '';
		const pp = PP.value(ctx.bsr.player.score_hud()[7], ratings());
		return pp === null ? '' : '~' + pp.toFixed(1) + 'pp';
	}

	function lastCutText(time) {
		if (!cfg().lastCutInHud || !R.replayInfo) return '';
		const {notes} = R.replayInfo;
		let i = R.api.noteIndexAt(notes, time);
		while (i >= 0 && !notes[i].isBlock) i--;
		const n = notes[i];
		if (!n) return '';
		return n.score > 0 ? n.score + '  ' + [n.pre, n.post, n.acc].map(Math.round).join('/') : R.api.noteKind(n).toUpperCase();
	}

	function update(frame) {
		const lines = {pp: ppText(), lastCut: lastCutText(frame.time), rank: R.liveRank.text(frame.time)};
		if (Object.keys(LINES).every(key => lines[key] === hud.lines[key])) return;
		hud.lines = lines;
		hud.dirty = true;
	}

	function toggleOverlays() {
		R.setOverlaysHidden(!R.overlaysHidden);
		R.api.notify(t(R.overlaysHidden ? 'r.overlaysOff' : 'r.overlaysOn'), 'fas fa-layer-group');
		return !R.overlaysHidden;
	}

	function renderHud(body) {
		const ui = R.ui;
		const c = cfg();
		const h = c.hud;
		body.appendChild(ui.toggle(t('f.overlay.ppInHud'), c.ppInHud, v => R.setPath('overlay.ppInHud', v), t('d.overlay.ppInHud')));
		body.appendChild(ui.toggle(t('f.overlay.lastCutInHud'), c.lastCutInHud, v => R.setPath('overlay.lastCutInHud', v)));
		body.appendChild(ui.range(t('f.overlay.hud.scale'), {min: 50, max: 200, step: 5, value: h.scale, unit: '%'}, v => R.setPath('overlay.hud.scale', v)));
		body.appendChild(ui.range(t('f.overlay.hud.height'), {min: -2, max: 2, step: 0.05, value: h.height, unit: 'm'}, v => R.setPath('overlay.hud.height', v)));
		body.appendChild(ui.toggle(t('f.overlay.hud.colorOverride'), h.colorOverride, v => R.setPath('overlay.hud.colorOverride', v)));
		if (h.colorOverride) body.appendChild(ui.color(t('f.overlay.hud.color'), h.color, v => R.setPath('overlay.hud.color', v)));
		const grid = ui.h('div', {class: 'blp-r-grid'});
		for (const key of Object.keys(h.show)) grid.appendChild(ui.toggle(t('f.overlay.hud.show.' + key), h.show[key], v => R.setPath('overlay.hud.show.' + key, v)));
		body.appendChild(grid);
	}

	function renderInterface(body) {
		const ui = R.ui;
		const hide = cfg().hideOfficial;
		for (const key of ui.hideable) {
			body.appendChild(ui.toggle(t('h.ovHideOfficial') + ': ' + t('f.overlay.hideOfficial.' + key), hide[key], v => R.setPath('overlay.hideOfficial.' + key, v)));
		}
	}

	R.register({
		name: 'hud',
		init(c) {
			ctx = c;
			const {player} = c.bsr;
			send = player.set_hud;
			player.set_hud = quads => {
				hud.base = Float32Array.from(quads);
				refresh();
			};
			loadFont();
			R.onCommand('toggleOverlays', toggleOverlays);
			R.on('overlays', refresh);
			R.ui.addSettingsSection({id: 'hud', order: 85, title: () => t('r.sect.hud'), render: renderHud});
			R.ui.addSettingsSection({id: 'interface', order: 90, title: () => t('r.sect.interface'), render: renderInterface});
		},
		onSettings() {
			refresh();
		},
		tick(frame) {
			update(frame);
			if (hud.dirty) refresh();
		},
	});
})();
