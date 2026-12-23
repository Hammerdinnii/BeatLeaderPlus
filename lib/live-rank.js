(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.liveRank) return;
	const PP = BLP.pp;

	const MODIFIERS = {da: 0, fs: 0.2, sf: 0.36, ss: -0.3, gn: 0.04, na: -0.3, nb: -0.2, nf: -0.5, no: -0.2, pm: 0, sc: -0.5, sa: 0, op: -0.5, ez: -0.4, hd: 0.05, smc: 0.07, ohp: 0};
	const GROUPS = [
		[-3, ['NF']],
		[-2, ['NB', 'NA', 'SC']],
		[-1, ['NO']],
	];
	const DROP_SECONDS = 3;

	const round = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits;

	const has = (modifiers, name) => String(modifiers || '').includes(name);

	function group(modifiers) {
		const found = GROUPS.find(([, names]) => names.some(n => has(modifiers, n)));
		return found ? found[0] : 0;
	}

	function scoreKey(accuracy, modifiers, {maxScore, modifierValues}) {
		const values = modifierValues || MODIFIERS;
		let up = 0;
		let down = 1;
		for (const key of Object.keys(MODIFIERS)) {
			const value = Number(values[key]) || 0;
			if (!has(modifiers, key.toUpperCase())) continue;
			if (value > 0) up += value;
			else down += value;
		}
		const base = Math.round(accuracy * maxScore);
		return [group(modifiers), Math.floor((base + Math.floor((maxScore - base) * up)) * down), round(accuracy, 4)];
	}

	const ppKey = (accuracy, pp) => [round(pp, 2), round(accuracy, 4)];

	function before(a, b, aTime, bTime) {
		for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
		return aTime < bTime;
	}

	function board(entries, score) {
		const ranked = entries.some(e => e.pp > 0);
		const rows = entries
			.filter(e => String(e.playerId) !== String(score.playerId))
			.map(e => {
				const accuracy = e.accuracy / 100;
				const key = ranked ? ppKey(accuracy, e.pp || 0) : scoreKey(accuracy, e.modifiers, score.difficulty);
				return {id: String(e.playerId), name: e.playerName, accuracy, pp: ranked ? e.pp || 0 : null, modifiers: e.modifiers || '', key, time: e.timepost};
			});
		rows.sort((a, b) => (before(a.key, b.key, a.time, b.time) ? -1 : 1));
		return {ranked, rows};
	}

	function pace(score, {ranked, rows}) {
		const {difficulty, modifiers, timepost} = score;
		const ratings = ranked && !has(modifiers, 'NF') ? PP.ratings(difficulty, modifiers) : null;
		return function (accuracy) {
			const pp = ranked ? PP.value(accuracy, ratings) || 0 : null;
			const key = ranked ? ppKey(accuracy, pp) : scoreKey(accuracy, modifiers, difficulty);
			let lo = 0;
			let hi = rows.length;
			while (lo < hi) {
				const mid = (lo + hi) >> 1;
				if (before(rows[mid].key, key, rows[mid].time, timepost)) lo = mid + 1;
				else hi = mid;
			}
			return {accuracy, pp, rank: lo + 1};
		};
	}

	function track(cuts, paceOf, final) {
		const sum = valueOf => cuts.reduce((s, c) => s + valueOf(c), 0);
		const best = c => c.weight * c.max;
		const loss = c => c.swing + c.aim + c.mistakes;
		const total = sum(best);
		const correction = (total * (1 - final)) / sum(loss) || 1;
		let max = 0;
		let lost = 0;
		return cuts.map(c => {
			max += best(c);
			lost += loss(c) * correction;
			const now = max > 0 ? paceOf(Math.max(0, 1 - lost / max)) : {rank: null};
			return Object.assign({time: c.time, mistake: c.kind !== 'good'}, now);
		});
	}

	function at(list, time) {
		let lo = 0;
		let hi = list.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (list[mid].time <= time) lo = mid + 1;
			else hi = mid;
		}
		const last = lo - 1;
		if (last < 0 || list[last].rank === null) return null;
		const {accuracy, pp, rank} = list[last];
		let from = null;
		for (let i = last; i > 0 && list[i].time > time - DROP_SECONDS; i--) if (list[i].mistake) from = list[i - 1].rank;
		return {accuracy, pp, rank, drop: from === null ? 0 : Math.max(0, rank - from)};
	}

	function firstShown(rank, total, size, last) {
		const top = last === null ? rank - (size >> 1) : Math.min(rank - 1, Math.max(rank - size + 2, last));
		return Math.max(1, Math.min(total - size + 1, top));
	}

	function places({rows}, me, top, size) {
		const out = [];
		for (let rank = top; rank < top + size && rank <= rows.length + 1; rank++) {
			out.push(rank === me.rank ? me : Object.assign({}, rows[rank < me.rank ? rank - 1 : rank - 2], {rank}));
		}
		return out;
	}

	BLP.liveRank = {board, pace, track, at, firstShown, places, group};
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
