const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

require(path.resolve(__dirname, '..', '..', 'lib/calendar.js'));
const C = globalThis.BLP.calendar;

test('the grid ends today, in the last column, and starts on a Monday', () => {
	for (const today of [new Date(2026, 11, 20, 23, 59), new Date(2026, 11, 21), new Date(2024, 1, 29, 12)]) {
		const {cells} = C.grid({}, today, 53);
		const last = cells[cells.length - 1];
		assert.strictEqual(last.key, C.dayKey(today));
		assert.strictEqual(last.column, 52);
		assert.strictEqual(cells[0].date.getDay(), 1);
		assert.strictEqual(new Set(cells.map(c => c.key)).size, cells.length);
		assert.ok(cells.length > 364 && cells.length <= 371);
	}
});

test('levels are quarters of the days played', () => {
	const days = {};
	for (let i = 0; i < 8; i++) days[`2026-12-0${i + 1}`] = (i + 1) * 10;
	const {cells} = C.grid(days, new Date(2026, 11, 23), 53);
	const level = key => cells.find(c => c.key === key).level;
	assert.deepStrictEqual(Object.keys(days).map(level), [1, 1, 1, 2, 2, 3, 3, 4]);
	assert.strictEqual(level('2026-12-10'), 0);
	const same = C.grid({'2026-12-01': 1, '2026-12-02': 1}, new Date(2026, 11, 23), 53).cells;
	assert.deepStrictEqual(same.filter(c => c.n).map(c => c.level), [1, 1]);
});

test('months are named where they start, without a cut-off first one', () => {
	const {months} = C.grid({}, new Date(2026, 11, 23), 53);
	assert.ok(months.length >= 12 && months.length <= 13);
	for (let i = 1; i < months.length; i++) assert.ok(months[i].column - months[i - 1].column >= 3);
});

test('the summary counts days, plays, the longest streak and the busiest day', () => {
	const {cells} = C.grid({'2026-12-01': 2, '2026-12-02': 9, '2026-12-03': 1, '2026-12-05': 4, '2020-01-01': 99}, new Date(2026, 11, 23), 53);
	const s = C.summary(cells);
	assert.deepStrictEqual([s.days, s.plays, s.streak, s.busiest.key], [4, 16, 3, '2026-12-02']);
	assert.deepStrictEqual(C.summary(C.grid({}, new Date(), 53).cells), {days: 0, plays: 0, streak: 0, busiest: null});
});
