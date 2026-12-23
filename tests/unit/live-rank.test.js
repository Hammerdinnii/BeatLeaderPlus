'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

require('../../lib/pp.js');
require('../../lib/cut-stats.js');
require('../../lib/live-rank.js');
const {liveRank: L, cutStats: S, pp: PP} = globalThis.BLP;

let nextId = 0;
const entry = (accuracy, more) => Object.assign({playerId: 'p' + ++nextId, accuracy, pp: 0, modifiers: '', timepost: nextId}, more);
const unranked = {maxScore: 1000000, modifierValues: null};
const rankOf = (entries, score) => {
	const pace = L.pace(score, L.board(entries, score));
	return accuracy => pace(accuracy).rank;
};

test('unranked: by accuracy, without the player\'s own score', () => {
	const board = [entry(90), entry(95), entry(80), entry(92, {playerId: 'me'})];
	const rank = rankOf(board, {playerId: 'me', modifiers: '', timepost: 99, difficulty: unranked});
	assert.deepEqual([1, 0.93, 0.85, 0.5].map(rank), [1, 2, 3, 4]);
});

test('unranked: modifiers change the score and put it in a later group', () => {
	const board = [
		entry(50),
		entry(80, {modifiers: 'FS'}),
		entry(80, {modifiers: 'SS'}),
		entry(99, {modifiers: 'NO'}),
		entry(99, {modifiers: 'NB'}),
		entry(99, {modifiers: 'NF'}),
	];
	const place = modifiers => rankOf(board, {playerId: 'me', modifiers, timepost: 99, difficulty: unranked});
	assert.equal(place('')(0.85), 1);
	assert.equal(place('')(0.83), 2);
	assert.equal(place('')(0.55), 3);
	assert.equal(place('')(0.1), 4);
	assert.equal(place('NO')(1), 4);
	assert.equal(place('NO')(0.9), 5);
	assert.equal(place('NA')(1), 6);
	assert.equal(place('NF,FS')(1), 6);
	assert.equal(place('NF')(0.5), 7);
	assert.equal(place('BFS')(0.81), 1);
});

test('unranked: the map\'s own modifier values, and the earlier of two equal scores first', () => {
	const difficulty = {maxScore: 1000000, modifierValues: {fs: 0.5}};
	const board = [entry(90, {timepost: 50})];
	assert.equal(rankOf(board, {playerId: 'me', modifiers: 'FS', timepost: 99, difficulty})(0.81), 1);
	assert.equal(rankOf(board, {playerId: 'me', modifiers: '', timepost: 99, difficulty})(0.9), 2);
	assert.equal(rankOf(board, {playerId: 'me', modifiers: '', timepost: 9, difficulty})(0.9), 1);
});

test('ranked: by PP, then accuracy; No Fail gives none', () => {
	const difficulty = {maxScore: 1000000, accRating: 10, passRating: 5, techRating: 3, modifierValues: {}, modifiersRating: null};
	const ratings = PP.ratings(difficulty, '');
	const at = accuracy => entry(accuracy * 100, {pp: PP.value(accuracy, ratings)});
	const board = [at(0.95), at(0.9), at(0.8), entry(70, {modifiers: 'NF'}), entry(40, {modifiers: 'NF'})];
	const score = {playerId: 'me', modifiers: '', timepost: 99, difficulty};
	assert.deepEqual([0.96, 0.92, 0.85, 0.7].map(rankOf(board, score)), [1, 2, 3, 4]);
	assert.deepEqual([0.99, 0.6, 0.1].map(rankOf(board, Object.assign({}, score, {modifiers: 'NF'}))), [4, 5, 6]);
});

test('along a replay: from the first note on, right at the end, and showing what a mistake costs', () => {
	const notes = Array.from({length: 200}, (_, i) => (i === 100 ? {time: i, kind: 'miss', hand: 0, max: 115} : {time: i, kind: 'good', hand: i % 2, max: 115, pre: 70, post: 30, acc: 12}));
	const cuts = S.build(notes);
	const board = Array.from({length: 1000}, (_, i) => entry(100 - i / 50));
	const score = {playerId: 'me', modifiers: '', timepost: 1e9, difficulty: {maxScore: 1e8, modifierValues: null}};
	const place = rankOf(board, score);
	const pace = L.pace(score, L.board(board, score));
	const {lost, max} = S.summary(cuts);
	const final = 1 - lost.total / max;
	const track = L.track(cuts, pace, final);
	assert.equal(track.length, 200);
	assert.equal(L.at(track, -1), null);
	assert.equal(L.at(track, 0).rank, place(112 / 115));
	assert.equal(L.at(track, 999).rank, place(final));
	assert.ok(Math.abs(L.at(track, 999).accuracy - final) < 1e-9);
	assert.equal(L.at(L.track(cuts, pace, final - 0.01), 999).rank, place(final - 0.01));
	const calm = L.at(track, 99.5);
	assert.equal(calm.drop, 0);
	assert.ok(calm.rank > 100 && calm.rank < 160, String(calm.rank));
	const hit = L.at(track, 101.5);
	assert.equal(hit.drop, hit.rank - calm.rank);
	assert.ok(hit.drop > 20, String(hit.drop));
	assert.equal(L.at(track, 104).drop, 0);
	assert.ok(L.at(track, 104).rank > calm.rank);
});

test('a replay that starts with a bomb or a miss', () => {
	const note = (time, kind) => (kind === 'good' ? {time, kind, hand: 0, max: 115, pre: 70, post: 30, acc: 15} : {time, kind, hand: 0, max: kind === 'bomb' ? 0 : 115});
	const cuts = S.build([note(0, 'bomb'), note(1, 'miss'), ...Array.from({length: 50}, (_, i) => note(i + 2, 'good'))]);
	const board = [entry(90), entry(50)];
	const track = L.track(cuts, L.pace({playerId: 'me', modifiers: '', timepost: 99, difficulty: unranked}, L.board(board, {playerId: 'me', difficulty: unranked})), 0.9);
	assert.equal(L.at(track, 0.5), null);
	assert.deepEqual([L.at(track, 1).rank, L.at(track, 1).accuracy], [3, 0]);
	assert.ok(track.slice(1).every(p => p.accuracy >= 0 && p.rank >= 1));
});

test('an empty leaderboard is first place', () => {
	assert.equal(rankOf([], {playerId: 'me', modifiers: '', timepost: 1, difficulty: unranked})(0.2), 1);
});

test('the player moves down and up in the list, which follows only as far as needed', () => {
	const shown = (rank, last) => L.firstShown(rank, 100, 7, last);
	assert.equal(shown(50, null), 47);
	assert.deepEqual([48, 50, 52].map(r => shown(r, 47)), [47, 47, 47]);
	assert.equal(shown(53, 47), 48);
	assert.equal(shown(90, 47), 85);
	assert.equal(shown(47, 47), 46);
	assert.equal(shown(20, 47), 19);
	assert.deepEqual([1, 2, 6].map(r => shown(r, 1)), [1, 1, 1]);
	assert.deepEqual([100, 95].map(r => shown(r, 94)), [94, 94]);
	assert.equal(shown(1, 94), 1);
	assert.equal(shown(100, 1), 94);
	assert.equal(L.firstShown(3, 4, 4, null), 1);
});

test('the scores in the list, with the player at their place', () => {
	const entries = [entry(90, {playerName: 'A'}), entry(95, {playerName: 'B', modifiers: 'GN'}), entry(80, {playerName: 'C'}), entry(85, {playerId: 'me', playerName: 'old me'})];
	const score = {playerId: 'me', modifiers: '', timepost: 99, difficulty: unranked};
	const board = L.board(entries, score);
	const list = accuracy => L.places(board, Object.assign({name: 'me'}, L.pace(score, board)(accuracy)), 1, 7).map(p => p.rank + p.name);
	assert.deepEqual(list(0.99), ['1me', '2B', '3A', '4C']);
	assert.deepEqual(list(0.92), ['1B', '2me', '3A', '4C']);
	assert.deepEqual(list(0.5), ['1B', '2A', '3C', '4me']);
	assert.deepEqual(L.places(board, {name: 'me', rank: 2}, 2, 2).map(p => p.rank + p.name), ['2me', '3A']);
	assert.deepEqual([board.rows[0].accuracy, board.rows[0].pp, board.rows[0].modifiers], [0.95, null, 'GN']);
});
