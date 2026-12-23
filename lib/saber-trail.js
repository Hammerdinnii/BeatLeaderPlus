(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.saberTrail) return;

	const MAGIC = 'BSRVIVPK';
	const HEAD = 16;
	const align = n => Math.ceil(n / 16) * 16;

	const DEFAULT_LENGTH = 24;
	const DEFAULT_SECONDS = 0.4;
	const WHITE_SECONDS = 0.03;
	const MAX_SECONDS = 2;
	const UNKNOWN_COLOR_SCALE = 0.75;

	const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

	function withTrails(pack, trails) {
		try {
			const view = new DataView(pack.buffer, pack.byteOffset, pack.byteLength);
			if (String.fromCharCode(...pack.subarray(0, 8)) !== MAGIC) return null;
			const length = view.getUint32(12, true);
			const header = JSON.parse(new TextDecoder().decode(pack.subarray(HEAD, HEAD + length)));
			if (!header.saber || !Array.isArray(header.saber.trails) || header.saber.trails.length !== 2) return null;
			header.saber.trails = trails;
			const json = new TextEncoder().encode(JSON.stringify(header));
			const data = pack.subarray(align(HEAD + length));
			const start = align(HEAD + json.length);
			const out = new Uint8Array(start + data.length);
			out.set(pack.subarray(0, HEAD));
			new DataView(out.buffer).setUint32(12, json.length, true);
			out.set(json, HEAD);
			out.set(data, start);
			return out;
		} catch (e) {
			return null;
		}
	}

	const toLinear = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

	function colorScale(color) {
		if (!color) return [UNKNOWN_COLOR_SCALE, UNKNOWN_COLOR_SCALE, UNKNOWN_COLOR_SCALE, 1];
		return color.map(c => (c > 0 ? toLinear(c) / c : 0)).concat(1);
	}

	function gameTrails({length, width, colors = []} = {}) {
		const frames = Number(length);
		const seconds = !isFinite(frames) || frames === DEFAULT_LENGTH ? DEFAULT_SECONDS : clamp(frames / 60, 1 / 60, MAX_SECONDS);
		const cover = isFinite(width) && width !== null ? clamp(Number(width), 1, 100) / 100 : 1;
		return [0, 1].map(hand => [
			{
				material: null,
				bottom: [0, 0, 1 - cover],
				top: [0, 0, 1],
				kind: {Timed: {duration: seconds, white_section: WHITE_SECONDS, color: {Saber: hand}, multiplier: colorScale(colors[hand])}},
			},
		]);
	}

	function fromHex(hex) {
		const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(String(hex || '').trim());
		return m ? m.slice(1).map(v => parseInt(v, 16) / 255) : null;
	}

	function fromObject(c) {
		if (!c || typeof c !== 'object' || Object.keys(c).length < 3) return null;
		return ['r', 'g', 'b'].map(k => clamp(Number(c[k]) || 0, 0, 1));
	}

	function findDifficulty(info, mode, difficulty) {
		for (const set of info._difficultyBeatmapSets || []) {
			if (set._beatmapCharacteristicName !== mode) continue;
			const d = (set._difficultyBeatmaps || []).find(x => x._difficulty === difficulty);
			if (d) return {scheme: d._beatmapColorSchemeIdx, custom: d._customData, file: d._beatmapFilename};
		}
		const d = (info.difficultyBeatmaps || []).find(x => x.characteristic === mode && x.difficulty === difficulty);
		return d ? {scheme: d.beatmapColorSchemeIdx, custom: d.customData, file: d.beatmapDataFilename} : null;
	}

	function mapColors(info, mode, difficulty) {
		const d = findDifficulty(info, mode, difficulty);
		if (!d) return [null, null];
		const custom = d.custom || {};
		const old = (info._colorSchemes || [])[d.scheme];
		if (old && old.useOverride && old.colorScheme) return ['saberAColor', 'saberBColor'].map(k => fromObject(old.colorScheme[k]));
		const scheme = (info.colorSchemes || [])[d.scheme];
		const base = scheme && scheme.overrideNotes ? [fromHex(scheme.saberAColor), fromHex(scheme.saberBColor)] : [null, null];
		return ['_colorLeft', '_colorRight'].map((k, i) => fromObject(custom[k]) || base[i]);
	}

	const plain = name => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');

	function schemeColors(schemes, environment) {
		if (environment === 'classic') return [fromHex('#bf2121'), fromHex('#2064a8')];
		const id = plain(environment);
		const list = Array.isArray(schemes) ? schemes : [];
		const s = list.find(x => plain(x.id) === id) || list.find(x => (x.also || []).some(name => plain(name) === id));
		return s ? [fromHex(s.saberAColor), fromHex(s.saberBColor)] : [null, null];
	}

	function colorsNotes(map) {
		const custom = n => n._customData || n.customData || {};
		const colored = n => custom(n)._color || custom(n).color || (custom(n)._animation || {})._color || (custom(n).animation || {}).color;
		if ([].concat(map._notes || [], map.colorNotes || [], map.sliders || [], map.burstSliders || []).some(colored)) return true;
		const data = map._customData || map.customData || {};
		return (data._customEvents || data.customEvents || []).some(e => {
			const d = e._data || e.d || {};
			return !!(d._color || d.color);
		});
	}

	BLP.saberTrail = {withTrails, gameTrails, mapColors, schemeColors, colorsNotes, findDifficulty, fromHex};
})(typeof globalThis !== 'undefined' ? globalThis : self);
