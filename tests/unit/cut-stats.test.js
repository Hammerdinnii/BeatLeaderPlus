const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

require(path.resolve(__dirname, '..', '..', 'lib/cut-stats.js'));
const C = globalThis.BLP.cutStats;

const cut = (time, more) => Object.assign({time, kind: 'good', hand: 0, max: 115, pre: 70, post: 30, acc: 15, line: 1, layer: 0}, more);
const bad = (time, kind, more) => cut(time, Object.assign({kind, pre: 0, post: 0, acc: 0}, more));

function accuracy(notes) {
	const run = perfect => {
		let [mult, progress, sum] = [1, 0, 0];
		for (const n of notes) {
			if (n.kind !== 'good' && !perfect) {
				mult = Math.max(1, mult / 2);
				progress = 0;
				continue;
			}
			if (!(n.max > 0)) continue;
			if (mult < 8 && ++progress >= mult * 2) {
				mult *= 2;
				progress = 0;
			}
			sum += mult * (perfect ? n.max : n.pre + n.post + n.acc);
		}
		return sum;
	};
	return run(false) / run(true);
}

test('a perfect replay loses nothing', () => {
	const s = C.summary(C.build(Array.from({length: 40}, (_, i) => cut(i))));
	assert.strictEqual(s.lost.total, 0);
	assert.strictEqual(s.hands[0].score, 115);
	assert.strictEqual(s.hands[1].score, null);
	assert.deepStrictEqual(C.sections(C.build([cut(0), cut(1)])), []);
});

test('points lost add up to exactly 100% minus the accuracy', () => {
	const notes = Array.from({length: 300}, (_, i) => {
		const hand = i % 2;
		if (i % 41 === 40) return bad(i / 4, 'miss', {hand});
		if (i % 53 === 52) return bad(i / 4, 'bad', {hand});
		if (i % 97 === 96) return bad(i / 4, 'bomb', {max: 0});
		if (i % 89 === 88) return bad(i / 4, 'wall', {max: 0});
		if (i % 10 === 9) return cut(i / 4, {hand, max: 20, pre: 0, post: 0, acc: 20});
		if (i % 17 === 16) return cut(i / 4, {hand, max: 85, post: 0, acc: i % 15});
		return cut(i / 4, {hand, pre: 70 - (i % 9), post: 30 - (i % 4), acc: 15 - (i % 6)});
	});
	const s = C.summary(C.build(notes));
	assert.ok(Math.abs(1 - s.lost.total / s.max - accuracy(notes)) < 1e-12);
	assert.ok(s.lost.swing > 0 && s.lost.aim > 0 && s.lost.mistakes > 0);
	assert.ok(Math.abs(s.lost.swing + s.lost.aim + s.lost.mistakes - s.lost.total) < 1e-9);
});

test('the multiplier follows the order the notes were hit in, not their place in the song', () => {
	const notes = [cut(1, {order: 1}), bad(1.1, 'miss', {order: 0}), ...Array.from({length: 20}, (_, i) => cut(2 + i, {order: 2 + i, acc: 10}))];
	const s = C.summary(C.build(notes));
	assert.ok(Math.abs(1 - s.lost.total / s.max - accuracy(notes.slice().sort((a, b) => a.order - b.order))) < 1e-12);
	const times = C.build(notes).map(c => c.time);
	assert.deepStrictEqual(times, times.slice().sort((a, b) => a - b));
});

test('the lower multiplier after a miss counts for the hand that missed', () => {
	const notes = Array.from({length: 60}, (_, i) => cut(i, {hand: i % 2}));
	notes[40] = bad(40, 'miss', {hand: 0});
	const s = C.summary(C.build(notes));
	assert.ok(s.hands[0].mistakes > 8 * 115 && s.hands[1].mistakes === 0);
	assert.strictEqual(s.hands[0].mistakes, s.lost.total);
});

test('averages per hand and position, up to a moment of the song', () => {
	const cuts = C.build([cut(0, {acc: 15}), cut(1, {acc: 5}), cut(2, {hand: 1, line: 3, layer: 2, pre: 60}), cut(3, {max: 85, post: 0}), bad(4, 'miss'), cut(9, {acc: 0})]);
	const s = C.summary(cuts, 5);
	assert.deepStrictEqual([s.hands[0].cuts, s.hands[0].score, s.hands[0].acc, s.hands[0].miss], [2, 110, 10, 1]);
	assert.deepStrictEqual(s.hands[0].cells[1], {n: 2, sum: 220});
	assert.deepStrictEqual(s.hands[1].cells[2 * C.COLUMNS + 3], {n: 1, sum: 105});
});

test('worst sections: worst first, apart from each other, with the cause and the hand', () => {
	const notes = Array.from({length: 200}, (_, i) => cut(i / 2, {hand: i % 2}));
	notes[100] = bad(50, 'miss', {hand: 0});
	notes[102] = bad(51, 'bad', {hand: 0});
	for (let i = 160; i < 170; i++) notes[i].acc = i % 2 ? 4 : 15;
	const list = C.sections(C.build(notes), {seconds: 10, count: 5});
	assert.ok(list.length >= 2 && list.every((s, i) => !i || s.share <= list[i - 1].share));
	assert.ok(list.every((a, i) => list.every((b, j) => i === j || Math.abs(a.start - b.start) >= 10)));
	assert.deepStrictEqual([list[0].lost, list[0].hand, list[0].miss, list[0].bad], ['mistakes', 0, 1, 1]);
	assert.ok(list[0].start <= 50 && list[0].end > 51);
	const aim = list.find(s => s.start <= 80.5 && s.end > 84);
	assert.deepStrictEqual([aim.lost, aim.hand], ['aim', 1]);
});
