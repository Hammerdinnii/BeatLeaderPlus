(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.pp) return;

	const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
	const mix = (a, b, t) => a + (b - a) * t;
	const smoothstep = t => {
		const x = clamp(t, 0, 1);
		return x * x * (3 - 2 * x);
	};

	function sample(points, acc) {
		let lo = 0;
		let hi = points.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (points[mid][0] <= acc) hi = mid;
			else lo = mid + 1;
		}
		const i = clamp(lo, 1, points.length - 1);
		const [x1, y1] = points[i - 1];
		const [x2, y2] = points[i];
		return y1 + ((acc - x1) / (x2 - x1)) * (y2 - y1);
	}

	const accuracies = [1, 0.999, 0.9975, 0.995, 0.9925, 0.99, 0.9875, 0.985, 0.9825, 0.98, 0.9775, 0.975, 0.9725, 0.97, 0.965, 0.96, 0.955, 0.95, 0.94, 0.93, 0.92, 0.91, 0.9, 0.875, 0.85, 0.825, 0.8, 0.75, 0.7, 0.65, 0.6, 0];
	const curveOf = values => accuracies.map((x, i) => [x, values[i]]);
	const PREVIOUS_CURVE = curveOf([7.424, 6.241, 5.158, 4.01, 3.241, 2.7, 2.303, 2.007, 1.786, 1.618, 1.49, 1.392, 1.315, 1.256, 1.167, 1.094, 1.039, 1, 0.931, 0.867, 0.813, 0.768, 0.729, 0.65, 0.581, 0.522, 0.473, 0.404, 0.345, 0.296, 0.256, 0]);
	const BASE_CURVE = curveOf([7.2, 6.241, 5.158, 4.01, 3.241, 2.7, 2.303, 2.007, 1.786, 1.618, 1.49, 1.392, 1.315, 1.256, 1.167, 1.094, 1.039, 1, 0.926, 0.861, 0.804, 0.76, 0.727, 0.675, 0.627, 0.584, 0.549, 0.469, 0.4, 0.343, 0.297, 0]);

	function monotone(points) {
		const p = points.slice().sort((a, b) => a[0] - b[0]);
		const last = p.length - 1;
		const width = [];
		const slope = [];
		for (let i = 0; i < last; i++) {
			width.push(p[i + 1][0] - p[i][0]);
			slope.push((p[i + 1][1] - p[i][1]) / width[i]);
		}
		const tangent = p.map((_, i) => {
			if (i === 0) return slope[0];
			if (i === last) return slope[last - 1];
			if (slope[i - 1] * slope[i] <= 0) return 0;
			const a = 2 * width[i] + width[i - 1];
			const b = width[i] + 2 * width[i - 1];
			return (a + b) / (a / slope[i - 1] + b / slope[i]);
		});
		return x => {
			if (x <= p[0][0]) return p[0][1];
			if (x >= p[last][0]) return p[last][1];
			let i = 0;
			while (p[i + 1][0] < x) i++;
			const t = (x - p[i][0]) / width[i];
			const t2 = t * t;
			const t3 = t2 * t;
			return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * width[i] * tangent[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * width[i] * tangent[i + 1];
		};
	}
	const smoothBase = monotone(BASE_CURVE);

	const STANDARD_SHAPE = {A: 1, C: 1, K: 4.86, W: 0.6, K2: 2.88, P2: 2.46};
	const LOW_END = 0.256;
	const RISE = 6.424;

	const SHAPES = [
		[0.955, {A: 1, C: -5.3, K: 4.86, W: 0.6, K2: 2.88, P2: 2.46}],
		[0.96, {A: 0.99, C: -3, K: 4.3, W: 0.66, K2: 4.8, P2: 1.85}],
		[0.965, {A: 0.988, C: -2.4, K: 4.5, W: 0.64, K2: 4.5, P2: 1.95}],
		[0.97, {A: 0.986, C: -2.2, K: 4.7, W: 0.62, K2: 4.2, P2: 2.05}],
		[0.975, {A: 0.983, C: 0, K: 4.86, W: 0.6, K2: 3.8, P2: 2.15}],
		[0.98, {A: 0.983, C: 0, K: 4.86, W: 0.6, K2: 3.35, P2: 2.3}],
		[0.985, {A: 0.985, C: -0.6, K: 4.86, W: 0.6, K2: 2.88, P2: 2.46}],
		[0.99, {A: 0.99, C: 0, K: 4.86, W: 0.6, K2: 2.88, P2: 2.46}],
		[0.995, {A: 0.99, C: 0, K: 4.86, W: 0.6, K2: 2.88, P2: 2.46}],
	];

	function shapeAt(predicted) {
		const next = SHAPES.findIndex(([at]) => predicted <= at);
		if (next === 0) return SHAPES[0][1];
		if (next < 0) return SHAPES[SHAPES.length - 1][1];
		const [from, a] = SHAPES[next - 1];
		const [to, b] = SHAPES[next];
		const t = (predicted - from) / (to - from);
		const out = {};
		for (const key of Object.keys(a)) out[key] = mix(a[key], b[key], t);
		return out;
	}

	const isStandard = s => s.A >= 0.9995 && ['K', 'W', 'K2', 'P2'].every(k => s[k] === STANDARD_SHAPE[k]);

	function shapeCurve({A, C, K, W, K2, P2}) {
		const grow = (k, u) => (Math.exp(k * u) - 1) / (Math.exp(k) - 1);
		const slope95 = ((1 - LOW_END) / 0.35) * (1 - W + (W * K * Math.exp(K)) / (Math.exp(K) - 1));
		const climb = RISE - 0.05 * slope95;
		const upper = x => 1 + slope95 * (x - 0.95) + climb * grow(K2, ((x - 0.95) / 0.05) ** P2);
		const uA = Math.max(0, (A - 0.95) / 0.05);
		const slopeA = slope95 + ((climb * Math.exp(K2 * uA ** P2)) / (Math.exp(K2) - 1)) * ((K2 * P2) / 0.05) * (uA > 0 ? uA ** (P2 - 1) : 0);
		const tail = slopeA * (1 - C);
		return x => {
			if (x <= 0.6) return (LOW_END / 0.6) * x;
			if (x <= 0.95) {
				const u = (x - 0.6) / 0.35;
				return mix(LOW_END, 1, (1 - W) * u + W * grow(K, u));
			}
			if (x <= A) return upper(x);
			const over = x - A;
			const level = Math.abs(A - 1) < 1e-9 ? 0 : (slopeA - tail) * (1 - A) * (1 - Math.exp(-over / (1 - A)));
			return upper(A) + tail * over + level;
		};
	}
	const standardCurve = shapeCurve(STANDARD_SHAPE);

	const correction = x => {
		const standard = standardCurve(x);
		return standard > 0 ? smoothBase(x) / standard : 0;
	};

	function mapShape(predicted) {
		const shape = shapeAt(predicted);
		if (isStandard(shape)) return null;
		const A = clamp(shape.A, 0.951, 1);
		const curve = shapeCurve(Object.assign({}, shape, {A}));
		const step = 1e-5;
		const slope = (correction(A) - correction(A - step)) / step;
		return {
			A,
			at(x) {
				const base = smoothBase(x);
				const factor = A < 0.9995 && x > A ? correction(A) + slope * (x - A) : correction(x);
				return factor > 0 ? Math.min(base, curve(x) * factor) : base;
			},
		};
	}

	function shortage(value, start, reference, least) {
		if (!(value > 0) || value >= start) return 1;
		return clamp(1 - ((1 - least) * Math.log(start / value)) / Math.log(start / reference), least, 1);
	}

	const round6 = x => Math.round(x * 1e6) / 1e6;
	const curves = new Map();

	function mapCurve(predicted, sliders, notes, span) {
		const key = [predicted, sliders, notes, span].join('|');
		if (curves.has(key)) return curves.get(key);
		const predictable = predicted > 0.6 && predicted < 0.9995;
		const shape = predictable ? mapShape(predicted) : null;
		const tilt = predictable ? 0.2 * sliders : 0;
		const size = shortage(notes, 115, 20, 0.8031) * shortage(span, 75, 12, 0.9);
		let points;
		if (!shape && !tilt) {
			points = BASE_CURVE.map(([x, y]) => [x, y * size]);
		} else {
			const xs = new Set(accuracies);
			for (let i = 0; i <= 70; i++) xs.add(round6(0.6 + i * 0.005));
			for (let i = 0; i <= 100; i++) xs.add(round6(0.95 + i * 0.0005));
			if (shape) xs.add(round6(shape.A));
			points = Array.from(xs)
				.filter(x => x <= 1)
				.sort((a, b) => b - a)
				.map(x => [x, (shape ? shape.at(x) : sample(BASE_CURVE, x)) * Math.exp(tilt * clamp(x - predicted, -0.015, 0.015) * 100) * size]);
		}
		if (curves.size > 5000) curves.clear();
		curves.set(key, points);
		return points;
	}

	const soften = (rating, knee, slope) => (rating > knee ? knee + (rating - knee) * slope : rating);
	function curvePower(stars) {
		if (!(stars >= 0) || stars >= 9.6894) return 0.9;
		if (stars <= 3.478) return 1.08;
		if (stars < 5.3718) return mix(1.08, 1, (stars - 3.478) / (5.3718 - 3.478));
		if (stars <= 7.1529) return 1;
		return mix(1, 0.9, (stars - 7.1529) / (9.6894 - 7.1529));
	}

	const passAdjustment = (acc, predicted) => (predicted > 0 ? clamp(Math.exp(6 * (acc - 2 * predicted + 1)), 0.8, 3) : 1);

	function midStarAdjustment(acc, stars, predicted) {
		if (!(predicted > 0) || !(stars > 4.2508 && stars < 10.5)) return 1;
		const band = Math.min(smoothstep((stars - 4.2508) / (6.3762 - 4.2508)), smoothstep((10.5 - stars) / 2.5));
		return 1 + 0.05 * band * smoothstep((acc - predicted + 0.03) / 0.03);
	}

	const lowStarBonus = stars => (stars >= 0 && stars < 8.8584 ? 1 + 0.007593 * (8.8584 - stars) ** 1.98 : 1);

	function currentPp(acc, r) {
		const pass = Math.max(0, 12.3 * Math.exp(0.85966 * soften(r.pass, 13, 0.5) ** (1 / 2.62)) - 30);
		const at96 = sample(r.curve, 0.96);
		const value = sample(r.curve, acc);
		const curved = value > 0 && at96 > 0 ? at96 * (value / at96) ** curvePower(r.stars) : value;
		const sum = pass * passAdjustment(acc, r.predicted) + curved * 34.519 * r.acc * midStarAdjustment(acc, r.stars, r.predicted) + 5.7887 * soften(r.tech, 6.2754, 0.7);
		return 1.0128 * sum * lowStarBonus(r.stars);
	}

	function previousPp(acc, r) {
		const pass = Math.max(0, 15.2 * Math.exp(r.pass ** (1 / 2.62)) - 30);
		const sum = pass + sample(PREVIOUS_CURVE, acc) * r.acc * 34 + Math.exp(1.9 * acc) * 1.08 * r.tech;
		return 650 * (sum / 650) ** 1.3;
	}

	const SPEED = {ss: 0.85, fs: 1.2, sf: 1.5, bfs: 1.2, bsf: 1.5};

	const names = modifiers =>
		String(modifiers || '')
			.toLowerCase()
			.split(/[^a-z]+/)
			.filter(Boolean);

	function ratings(d, modifiers = '') {
		if (!d || !(d.accRating > 0)) return null;
		const mods = names(modifiers);
		const own = d.modifiersRating || {};
		const speed = mods.find(m => SPEED[m] && own[m + 'AccRating'] > 0);
		const field = (key, fallback = 0) => {
			const v = speed ? own[speed + key[0].toUpperCase() + key.slice(1)] : d[key];
			return typeof v === 'number' ? v : fallback;
		};
		const worth = d.modifierValues || {};
		const factor = 1 + mods.reduce((sum, m) => sum + (speed && SPEED[m] ? 0 : Number(worth[m]) || 0), 0);
		const out = {
			acc: field('accRating') * factor,
			pass: field('passRating') * factor,
			tech: field('techRating') * factor,
			stars: field('stars', null),
			predicted: field('predictedAcc'),
			curve: null,
		};
		if (typeof d.noteSpan === 'number') out.curve = mapCurve(out.predicted, field('sliderPercentage', d.sliderPercentage || 0), d.notes || 0, d.noteSpan / (speed ? SPEED[speed] : 1));
		return out;
	}

	function value(accuracy, r) {
		if (!r || !(accuracy > 0)) return null;
		const acc = Math.min(1, accuracy);
		const pp = r.curve ? currentPp(acc, r) : previousPp(acc, r);
		return isFinite(pp) ? Math.max(0, pp) : null;
	}

	function accuracyFor(pp, r) {
		if (!r || !(value(1, r) >= pp)) return null;
		let lo = 0;
		let hi = 1;
		while (hi - lo > 1e-8) {
			const mid = (lo + hi) / 2;
			if (mid > 0 && value(mid, r) >= pp) hi = mid;
			else lo = mid;
		}
		return hi;
	}

	const WEIGHT = 0.965;
	const sorted = list => list.filter(v => v > 0).sort((a, b) => b - a);

	const total = list => sorted(list).reduce((sum, pp, i) => sum + pp * WEIGHT ** i, 0);

	function gain(list, before, after) {
		if (!(after > 0)) return 0;
		let delta = 0;
		let from = 0;
		let to = 0;
		const old = before > 0 ? list.indexOf(before) : -1;
		const rest = old >= 0 ? list.slice(0, old).concat(list.slice(old + 1)) : list;
		while (to < rest.length && rest[to] >= after) to++;
		while (from < rest.length && rest[from] >= before) from++;
		if (old < 0) from = rest.length;
		delta += after * WEIGHT ** to - (old >= 0 ? before * WEIGHT ** from : 0);
		for (let i = to; i < from; i++) delta += rest[i] * (WEIGHT ** (i + 1) - WEIGHT ** i);
		for (let i = from; i < to; i++) delta += rest[i] * (WEIGHT ** i - WEIGHT ** (i + 1));
		return delta;
	}

	BLP.pp = {ratings, value, accuracyFor, total, gain, WEIGHT};
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
