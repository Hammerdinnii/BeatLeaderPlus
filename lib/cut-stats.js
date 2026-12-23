(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.cutStats) return;

	const LOSSES = ['swing', 'aim', 'mistakes'];
	const COLUMNS = 4;
	const ROWS = 3;

	function multiplier() {
		let value = 1;
		let progress = 0;
		return {
			up() {
				if (value < 8 && ++progress >= value * 2) {
					value *= 2;
					progress = 0;
				}
				return value;
			},
			down() {
				progress = 0;
				value = Math.max(1, value / 2);
				return value;
			},
		};
	}

	function build(notes) {
		const best = multiplier();
		const real = multiplier();
		let culprit = null;
		const inOrder = notes.slice().sort((a, b) => (a.order === undefined || b.order === undefined ? 0 : a.order - b.order));
		const cuts = inOrder.map(n => {
			const weight = n.max > 0 ? best.up() : 0;
			const cut = Object.assign({}, n, {weight, swing: 0, aim: 0, mistakes: 0, blame: n.hand === 1 ? 1 : 0, cell: -1});
			if (n.line >= 0 && n.line < COLUMNS && n.layer >= 0 && n.layer < ROWS) cut.cell = n.layer * COLUMNS + n.line;
			if (n.kind !== 'good') {
				real.down();
				culprit = n.max > 0 ? cut.blame : null;
				cut.mistakes = weight * n.max;
				return cut;
			}
			const score = n.pre + n.post + n.acc;
			cut.aim = n.max > 20 ? weight * (15 - n.acc) : 0;
			cut.swing = weight * (n.max - score) - cut.aim;
			cut.mistakes = (weight - real.up()) * score;
			if (cut.mistakes && culprit !== null) cut.blame = culprit;
			return cut;
		});
		return cuts.sort((a, b) => a.time - b.time);
	}

	const newHand = () => ({cuts: 0, score: 0, pre: 0, post: 0, acc: 0, bad: 0, miss: 0, swing: 0, aim: 0, mistakes: 0, cells: Array.from({length: COLUMNS * ROWS}, () => ({n: 0, sum: 0}))});

	function summary(cuts, until = Infinity) {
		const out = {max: 0, notes: 0, lost: {swing: 0, aim: 0, mistakes: 0, total: 0}, hands: [newHand(), newHand()]};
		for (const c of cuts) {
			if (c.time > until) break;
			if (!(c.max > 0)) continue;
			const hand = out.hands[c.hand === 1 ? 1 : 0];
			out.notes++;
			out.max += c.weight * c.max;
			for (const k of LOSSES) {
				(k === 'mistakes' ? out.hands[c.blame] : hand)[k] += c[k];
				out.lost[k] += c[k];
				out.lost.total += c[k];
			}
			if (c.kind !== 'good') {
				hand[c.kind]++;
			} else if (c.max === 115) {
				hand.cuts++;
				hand.score += c.pre + c.post + c.acc;
				for (const k of ['pre', 'post', 'acc']) hand[k] += c[k];
				if (c.cell >= 0) {
					hand.cells[c.cell].n++;
					hand.cells[c.cell].sum += c.pre + c.post + c.acc;
				}
			}
		}
		for (const hand of out.hands) for (const k of ['score', 'pre', 'post', 'acc']) hand[k] = hand.cuts ? hand[k] / hand.cuts : null;
		return out;
	}

	function sections(cuts, {seconds = 10, count = 5} = {}) {
		const max = cuts.reduce((sum, c) => sum + c.weight * c.max, 0);
		if (!max) return [];
		const lossOf = c => c.swing + c.aim + c.mistakes;
		const spans = [];
		let end = 0;
		let sum = 0;
		cuts.forEach((c, start) => {
			while (end < cuts.length && cuts[end].time < c.time + seconds) sum += lossOf(cuts[end++]);
			spans.push({start, end, sum});
			sum -= lossOf(c);
		});
		spans.sort((a, b) => b.sum - a.sum || a.start - b.start);
		const chosen = [];
		for (const s of spans) {
			if (chosen.length >= count || s.sum <= 0) break;
			if (chosen.every(o => Math.abs(cuts[s.start].time - cuts[o.start].time) >= seconds)) chosen.push(s);
		}
		return chosen.map(s => {
			const part = cuts.slice(s.start, s.end);
			const by = key => part.reduce((total, c) => total + key(c), 0);
			const [left, right] = [0, 1].map(hand => by(c => (c.max > 0 ? ((c.hand === 1 ? 1 : 0) === hand ? c.swing + c.aim : 0) + (c.blame === hand ? c.mistakes : 0) : 0)));
			const kinds = kind => part.filter(c => c.kind === kind).length;
			return {
				start: part[0].time,
				end: part[0].time + seconds,
				share: s.sum / max,
				lost: LOSSES.map(k => [k, by(c => c[k])]).sort((a, b) => b[1] - a[1])[0][0],
				hand: Math.abs(left - right) < 0.15 * (left + right) ? null : left > right ? 0 : 1,
				miss: kinds('miss'),
				bad: kinds('bad'),
				bomb: kinds('bomb'),
				wall: kinds('wall'),
			};
		});
	}

	BLP.cutStats = {build, summary, sections, LOSSES, COLUMNS, ROWS};
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
