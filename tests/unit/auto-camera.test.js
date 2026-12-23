const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

require(path.resolve(__dirname, '..', '..', 'lib/auto-camera.js'));
const {plan, pose, SHOTS} = globalThis.BLP.autoCamera;

function notesOf(...parts) {
	const notes = [];
	for (const [from, to, rate] of parts) for (let i = 0; from + i / rate < to; i++) notes.push({time: from + i / rate, hand: i % 2});
	return notes;
}

const QUIET_LOUD = notesOf([2, 40, 1.5], [44, 80, 8], [80, 118, 1.5]);
const film = (options, notes = QUIET_LOUD) => plan(notes, Object.assign({duration: 120, seed: 'a map'}, options));

test('shots follow each other from the start to the end of the song', () => {
	const shots = film();
	assert.strictEqual(shots[0].start, 0);
	assert.strictEqual(shots[shots.length - 1].end, 120);
	for (let i = 1; i < shots.length; i++) assert.strictEqual(shots[i].start, shots[i - 1].end);
	assert.ok(shots.every(s => s.end - s.start >= 2 && s.end - s.start <= 15), 'no flicker, no endless shot');
});

test('cuts land on notes and angles do not repeat', () => {
	const shots = film();
	const times = new Set(QUIET_LOUD.map(n => n.time));
	assert.ok(shots.slice(1).every(s => times.has(s.start)));
	assert.ok(shots.slice(1).every((s, i) => s.shot !== shots[i].shot));
});

test('the part that gets busy starts with a cut, as a big moment', () => {
	const shot = film().find(s => s.start === 44);
	assert.ok(shot, 'cut on the first note after the pause');
	assert.strictEqual(shot.mood, 'peak');
});

test('busy parts get shorter shots than calm ones', () => {
	const average = mood => {
		const shots = film({length: 6}).filter(s => s.mood === mood);
		return shots.reduce((sum, s) => sum + s.end - s.start, 0) / shots.length;
	};
	assert.ok(average('busy') < average('calm'));
});

test('the same replay gives the same film, another seed another one', () => {
	assert.deepStrictEqual(film(), film());
	assert.notDeepStrictEqual(film().map(s => s.shot), film({seed: 'a map#1'}).map(s => s.shot));
});

test('only allowed angles are used, and none allowed means all', () => {
	assert.deepStrictEqual([...new Set(film({shots: ['orbit', 'pov']}).map(s => s.shot))].sort(), ['orbit', 'pov']);
	assert.ok(film({shots: ['pov']}).every(s => s.shot === 'pov'));
	assert.ok(new Set(film({shots: []}).map(s => s.shot)).size > 3);
});

test('songs without notes, with one note or without a length', () => {
	assert.strictEqual(film({}, []).pop().end, 120);
	assert.strictEqual(film({}, [{time: 50, hand: 0}]).pop().end, 120);
	assert.deepStrictEqual(film({duration: 0}), []);
	assert.strictEqual(film({duration: 1}).length, 1);
});

test('the camera stays clear of the notes and looks up the lane', () => {
	assert.strictEqual(pose({start: 0, end: 12, shot: 'pov', side: 1, turn: 1}, 3), null, 'first person is the head itself');
	for (const shot of Object.keys(SHOTS).filter(s => s !== 'pov')) {
		for (const side of [-1, 1]) {
			for (const turn of [-1, 1]) {
				for (let time = 0; time <= 12; time += 0.5) {
					const p = pose({start: 0, end: 12, shot, side, turn}, time);
					assert.ok(p.z > 0, `${shot} is behind the player`);
					assert.ok(p.look[2] < p.z, `${shot} looks towards the notes`);
				}
			}
		}
	}
});
