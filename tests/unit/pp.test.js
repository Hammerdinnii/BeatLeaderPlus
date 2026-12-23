const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
require(path.join(ROOT, 'lib/pp.js'));
require(path.join(ROOT, 'lib/live-rank.js'));
require(path.join(ROOT, 'lib/ranked.js'));
const {pp: P, ranked: R} = globalThis.BLP;
const scores = require('../fixtures/pp-scores.json');

test('PP matches what BeatLeader gave for real scores, modifiers included', () => {
	assert.ok(scores.some(s => s.modifiers));
	for (const s of scores) {
		const got = P.value(s.accuracy, P.ratings(s.difficulty, s.modifiers));
		assert.ok(Math.abs(got - s.pp) < 0.6, `${got} should be ${s.pp} (${s.accuracy} ${s.modifiers})`);
	}
});

test('accuracyFor is the inverse of value, and null beyond 100%', () => {
	for (const s of scores) {
		const r = P.ratings(s.difficulty, s.modifiers);
		for (const acc of [0.7, 0.9, 0.96, 0.99]) assert.ok(Math.abs(P.value(P.accuracyFor(P.value(acc, r), r), r) - P.value(acc, r)) < 0.05);
		assert.strictEqual(P.accuracyFor(P.value(1, r) + 5, r), null);
	}
});

test('maps without ratings have no PP', () => {
	assert.strictEqual(P.ratings({stars: null}), null);
	assert.strictEqual(P.ratings(null), null);
});

test('gain equals the difference of the totals', () => {
	const list = [500, 480, 480, 300, 120, 5];
	const total = l => l.slice().sort((a, b) => b - a).reduce((sum, v, i) => sum + v * P.WEIGHT ** i, 0);
	assert.ok(Math.abs(P.total(list) - total(list)) < 1e-9);
	for (const [before, after] of [[0, 490], [0, 1], [0, 600], [480, 510], [5, 499], [500, 501], [300, 100]]) {
		const next = list.slice();
		if (before) next.splice(next.indexOf(before), 1);
		next.push(after);
		assert.ok(Math.abs(P.gain(list, before, after) - (total(next) - total(list))) < 1e-9, `${before} → ${after}`);
	}
	assert.strictEqual(P.gain([], 0, 100), 100);
});

const maps = new Map();
for (let i = 0; i < 40; i++) {
	const n = i / 4;
	const rating = {stars: 5 + n / 2, accRating: 6 + n / 2, passRating: 4 + n / 2, techRating: 3 + (i % 5) / 5, predictedAcc: 0.985 - n / 500, sliderPercentage: 0, notes: 800, noteSpan: 150};
	maps.set('m' + i, {id: 'm' + i, hash: 'ABC' + i, name: 'Map ' + i, author: '', mapper: 'Mapper', cover: '', mode: 'Standard', diff: i % 2 ? 'ExpertPlus' : 'Hard', rating});
}
const accOf = (map, factor) => 1 - factor * (1 - map.rating.predictedAcc);
const played = (count, factor, first = 0) =>
	Array.from(maps.values())
		.slice(first, count)
		.map(map => ({id: map.id, acc: accOf(map, factor), pp: P.value(accOf(map, factor), P.ratings(map.rating)), mods: ''}))
		.sort((a, b) => b.pp - a.pp);

test('the accuracy to expect follows from scores on similar maps', () => {
	const player = R.predictor(played(30, 1.5), maps);
	const map = maps.get('m20');
	assert.ok(Math.abs(player.predict(map, 0.5, 'm20') - accOf(map, 1.5)) < 1e-9);
	assert.strictEqual(R.predictor(played(1, 1.5), maps).predict(map), null, 'one score is too little to go by');
});

test('play next: new and played maps, star range, highest gain first', () => {
	const mine = played(30, 1.5);
	Object.assign(mine.find(s => s.id === 'm25'), {acc: 0.8, pp: P.value(0.8, P.ratings(maps.get('m25').rating))});
	mine.sort((a, b) => b.pp - a.pp);
	const all = R.suggest(mine, maps);
	assert.ok(all.length && all.every((s, i) => s.gain > 0 && (!i || s.gain <= all[i - 1].gain)));
	assert.ok(all.some(s => s.map.id === 'm25' && s.score), 'a weak score can be improved');
	assert.ok(R.suggest(mine, maps, {which: 'new'}).every(s => !s.score));
	assert.ok(R.suggest(mine, maps, {which: 'improve'}).every(s => s.score && s.pp > s.score.pp));
	assert.ok(R.suggest(mine, maps, {minStars: 8, maxStars: 9}).every(s => s.map.rating.stars >= 8 && s.map.rating.stars <= 9));
});

const MAX = 1e6;
const full = list => list.map(s => Object.assign({map: maps.get(s.id), score: Math.round(s.acc * MAX), maxScore: MAX}, s));

test('snipe: only maps the other player is ahead on, closest first, with an accuracy that is enough', () => {
	const list = R.snipe(full(played(30, 1.5)), full(played(35, 1.2, 10)));
	assert.strictEqual(list.length, 20);
	list.forEach((s, i) => {
		assert.ok(!i || s.gap >= list[i - 1].gap);
		assert.ok(P.value(s.need, P.ratings(s.map.rating)) > s.theirs.pp);
	});
	assert.deepStrictEqual(R.snipe(full(played(30, 1)), full(played(30, 1.2))), []);
});

test('snipe: maps without PP go by the score, and by the modifiers BeatLeader puts last', () => {
	const map = {id: 'x', unranked: true, rating: {}};
	const score = (value, mods = '') => ({id: 'x', map, acc: value / MAX, pp: 0, mods, score: value, maxScore: MAX});
	const against = (mine, theirs) => R.snipe([mine], [theirs])[0];
	const {need, gap} = against(score(900000), score(912345));
	assert.strictEqual(need, 0.9124);
	assert.ok(Math.abs(gap - 0.0124) < 1e-9);
	assert.strictEqual(against(score(912345), score(900000)), undefined);
	assert.strictEqual(against(score(900000), score(900000)), undefined, 'a tie is not a loss');
	assert.strictEqual(against(score(500000), score(900000, 'NF')), undefined, 'No Fail is below every score without it');
	assert.ok(against(score(900000, 'NF'), score(500000)));
	assert.strictEqual(against(score(900000), score(1100000, 'FS')).need, null, 'out of reach without modifiers');
	assert.strictEqual(R.snipe([score(900000)], [Object.assign(score(950000), {id: 'y'})]).length, 0, 'only maps both played');
});

test('snipe: a ranked score without PP is behind one with PP', () => {
	const [mine] = full(played(1, 1.5));
	const [theirs] = full(played(1, 3));
	const [row] = R.snipe([Object.assign(mine, {pp: 0, mods: 'NF'})], [theirs]);
	assert.ok(row.need > theirs.acc && row.gap >= 0);
	assert.deepStrictEqual(R.snipe([theirs], [mine]), []);
});

test('playlists put the difficulties of one map together', () => {
	const map = maps.get('m1');
	const list = R.playlist({title: 'T', author: 'A', maps: [map, Object.assign({}, map, {diff: 'Hard'}), maps.get('m2')]});
	assert.strictEqual(list.songs.length, 2);
	assert.deepStrictEqual(list.songs[0].difficulties, [{characteristic: 'Standard', name: 'expertPlus'}, {characteristic: 'Standard', name: 'hard'}]);
});

test('covers that BeatLeader blurs are left out', () => {
	const song = {name: 'S', coverImage: 'https://cdn.beatsaver.com/a.jpg'};
	assert.strictEqual(R.coverOf(song), song.coverImage);
	assert.strictEqual(R.coverOf(Object.assign({explicity: 2}, song)), '');
	assert.strictEqual(R.mapFrom({id: '1', song: Object.assign({explicity: 3}, song), difficulty: {}}).cover, '');
	assert.strictEqual(R.coverOf(Object.assign({explicity: 1}, song)), song.coverImage, 'explicit lyrics only');
});

test('new ranked maps: only unplayed ones, by gain, with the unreachable ones last', () => {
	const map = (id, stars, extra) => Object.assign({id, mode: 'Standard', rating: {stars, passRating: stars, accRating: stars, techRating: stars / 2, predictedAcc: 0.99 - stars / 200}}, extra);
	const maps = new Map();
	for (let i = 0; i < 60; i++) maps.set('p' + i, map('p' + i, 5 + (i % 30) / 10));
	const scores = [...maps.values()].map(m => ({id: m.id, acc: 0.95, mods: '', pp: P.value(0.95, P.ratings(m.rating)), time: 1}));
	const recent = [map('hard', 14), map('other', 6, {mode: 'Lawless'}), map('low', 5.5), map('high', 7.5), maps.get('p3')];
	for (const m of recent) maps.set(m.id, m);
	const {rows, played} = R.fresh(scores, maps, recent);
	assert.strictEqual(played, 1);
	assert.deepStrictEqual(rows.map(r => r.map.id), ['high', 'low', 'other', 'hard']);
	assert.ok(rows[0].acc > 0.9 && rows[0].gain > rows[1].gain);
	assert.deepStrictEqual(rows.slice(2).map(r => r.acc), [null, null]);
	assert.strictEqual(R.fresh([], maps, recent).rows.length, 5);
});

test('places on a leaderboard', () => {
	assert.strictEqual(R.betterThan(1, 100), 1);
	assert.strictEqual(R.betterThan(100, 100), 0);
	assert.strictEqual(R.betterThan(1, 1), null);
	assert.deepStrictEqual(R.nextPlaces(293, 3453), [{rank: 172, part: 0.05}, {rank: 103, part: 0.03}, {rank: 69, part: 0.02}]);
	assert.deepStrictEqual(R.nextPlaces(12, 3453).map(p => p.rank), [10, 5, 3]);
	assert.deepStrictEqual(R.nextPlaces(1, 3453), []);
	assert.deepStrictEqual(R.nextPlaces(4, 5), [{rank: 3, part: null}, {rank: 2, part: null}, {rank: 1, part: null}]);
});
