(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.autoCamera) return;

	const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
	const mix = (a, b, u) => a + (b - a) * u;

	const SHOTS = {
		orbit: {fov: 58, moods: {calm: 4, normal: 2, busy: 0.5, peak: 1.5}},
		side: {fov: 58, from: [2.7, 0.15, 1.7], to: [2.3, 0, 1.1], look: [0, -0.5, -2.5], moods: {calm: 2, normal: 2, busy: 1, peak: 0.5}},
		low: {fov: 66, from: [1.3, -1.25, 1.9], to: [0.8, -1.2, 1.4], look: [0, -0.1, -3.5], moods: {calm: 2, normal: 2, busy: 1.5, peak: 2}},
		shoulder: {fov: 72, from: [0.75, 0.4, 1.9], to: [0.6, 0.35, 1.6], look: [0, -0.5, -4], moods: {calm: 0.5, normal: 3, busy: 3, peak: 0.5}},
		wide: {fov: 62, from: [2.4, 1.3, 5], to: [2, 1.1, 4.3], look: [0, -0.5, -3], moods: {calm: 1, normal: 0.5, busy: 0.5, peak: 5}},
		top: {fov: 60, from: [0.1, 3.4, 1.7], to: [0.1, 3.1, 1.3], look: [0, -1, -1.4], moods: {calm: 0.5, normal: 1, busy: 1.5, peak: 1.5}},
		close: {fov: 54, from: [1.25, 0, 1.15], to: [1.05, -0.05, 0.85], look: [0, -0.45, -1.2], moods: {calm: 2, normal: 1, busy: 1.5, peak: 0}},
		pov: {fov: 90, moods: {calm: 0, normal: 1, busy: 3, peak: 0.5}},
	};

	const ORBIT = {radius: 3.2, height: 0.5, look: [0, -0.5, -1.2], from: 15, speed: 6, limit: 75};

	function pose(shot, time) {
		const angle = SHOTS[shot.shot];
		if (shot.shot === 'pov') return null;
		const u = clamp((time - shot.start) / (shot.end - shot.start), 0, 1);
		if (shot.shot === 'orbit') {
			const turned = Math.min(ORBIT.speed * (shot.end - shot.start), ORBIT.limit - ORBIT.from);
			const a = ((ORBIT.from + turned * (shot.turn > 0 ? u : 1 - u)) * Math.PI) / 180;
			return {x: shot.side * Math.sin(a) * ORBIT.radius, y: ORBIT.height, z: Math.cos(a) * ORBIT.radius, look: ORBIT.look};
		}
		const at = i => mix(angle.from[i], angle.to[i], u);
		return {x: shot.side * at(0), y: at(1), z: at(2), look: angle.look};
	}

	const STEP = 0.5;
	const SPREAD = 1.5;
	const TOGETHER = 0.03;

	function beatsOf(notes) {
		const beats = [];
		for (const n of notes) {
			const last = beats[beats.length - 1];
			if (last && n.time - last.time < TOGETHER) last.both = last.both || n.hand !== last.hand;
			else beats.push({time: n.time, hand: n.hand, both: false});
		}
		return beats;
	}

	function rhythm(notes, duration) {
		const rates = [];
		let first = 0;
		for (let t = 0; t <= duration + STEP; t += STEP) {
			while (first < notes.length && notes[first].time < t - 3 * SPREAD) first++;
			let sum = 0;
			for (let i = first; i < notes.length && notes[i].time < t + 3 * SPREAD; i++) sum += Math.exp(-(((notes[i].time - t) / SPREAD) ** 2) / 2);
			rates.push(sum / (SPREAD * Math.sqrt(2 * Math.PI)));
		}
		const played = rates.slice(Math.floor(notes[0].time / STEP), Math.ceil(notes[notes.length - 1].time / STEP) + 1).sort((a, b) => a - b);
		const quantile = q => played[Math.min(played.length - 1, Math.floor(q * played.length))];
		const middle = quantile(0.5);
		let [calm, busy] = [quantile(0.33), quantile(0.67)];
		if (busy - calm < 0.1 * middle) [calm, busy] = [0.5 * middle, 1.5 * middle];
		return {at: t => rates[clamp(Math.round(t / STEP), 0, rates.length - 1)], calm, busy, middle};
	}

	function peaksOf(beats, song, duration) {
		const rise = b => song.at(b.time + 2) - song.at(b.time - 2);
		const peaks = [];
		const candidates = beats.filter(b => b.time > 5 && song.at(b.time + 2) >= song.busy && rise(b) > 0.4 * song.middle).sort((a, b) => rise(b) - rise(a) || a.time - b.time);
		for (const b of candidates) {
			if (peaks.length >= Math.ceil(duration / 45)) break;
			if (peaks.every(p => Math.abs(p.time - b.time) > 15)) peaks.push(b);
		}
		return new Set(peaks);
	}

	function random(text) {
		let h = 2166136261;
		for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
		return () => {
			h = (h + 0x6d2b79f5) | 0;
			let x = Math.imul(h ^ (h >>> 15), 1 | h);
			x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
			return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
		};
	}

	const SHORTEST = 2;
	const PACE = {calm: 1.35, normal: 1, busy: 0.75, peak: 0.9};

	function plan(notes, {duration, length = 7, shots = [], seed = ''}) {
		if (!(duration > 0)) return [];
		const rand = random(seed);
		const allowed = shots.filter(s => SHOTS[s]);
		const names = allowed.length ? allowed : Object.keys(SHOTS);
		const beats = beatsOf(notes);
		const song = notes.length ? rhythm(notes, duration) : null;
		const peaks = song ? peaksOf(beats, song, duration) : new Set();
		const moodAt = (from, to) => {
			if (!song) return 'calm';
			let sum = 0;
			let n = 0;
			for (let t = from; t <= to; t += STEP, n++) sum += song.at(t);
			return sum / n < song.calm ? 'calm' : sum / n > song.busy ? 'busy' : 'normal';
		};

		function nextCut(start, min, max) {
			let best = null;
			let score = -1;
			for (let i = 1; i < beats.length && beats[i].time <= max; i++) {
				const b = beats[i];
				if (b.time < min) continue;
				const pause = Math.min(b.time - beats[i - 1].time, 2) / 2;
				const rise = clamp((song.at(b.time + 1.5) - song.at(b.time - 1.5)) / song.middle, 0, 1);
				const centered = 1 - Math.abs(b.time - (min + max) / 2) / ((max - min) / 2);
				const s = pause + rise + (b.both ? 0.35 : 0) + 0.3 * centered + (peaks.has(b) ? 5 : 0);
				if (s > score) [best, score] = [b, s];
			}
			if (best) return best;
			const next = beats.find(b => b.time > max);
			return next && next.time - max < 0.5 * (max - start) ? next : {time: max};
		}

		const out = [];
		let start = 0;
		let peak = false;
		while (start < duration) {
			const mood = peak ? 'peak' : moodAt(start, Math.min(duration, start + length));
			const usual = Math.max(SHORTEST, length * PACE[mood]);
			const cut = nextCut(start, start + Math.max(SHORTEST, 0.6 * usual), start + 1.4 * usual);
			const end = duration - cut.time < SHORTEST ? duration : cut.time;
			out.push({start, end, mood});
			start = end;
			peak = peaks.has(cut);
		}

		out.forEach((s, i) => {
			const [last, before] = [out[i - 1], out[i - 2]];
			const others = names.length > 1 && last ? names.filter(n => n !== last.shot) : names;
			const weight = n => SHOTS[n].moods[s.mood] * (before && before.shot === n ? 0.4 : 1);
			const total = others.reduce((sum, n) => sum + weight(n), 0);
			let pick = rand() * total;
			s.shot = total > 0 ? others.find(n => (pick -= weight(n)) < 0) || others[others.length - 1] : others[Math.floor(rand() * others.length)];
			s.side = names.length > 1 || !last ? (rand() < 0.5 ? -1 : 1) : -last.side;
			s.turn = rand() < 0.5 ? -1 : 1;
		});
		return out;
	}

	BLP.autoCamera = {plan, pose, SHOTS};
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
