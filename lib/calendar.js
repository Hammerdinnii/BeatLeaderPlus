(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.calendar) return;

	const LEVELS = 4;
	const two = n => String(n).padStart(2, '0');

	const dayKey = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

	const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

	const firstDay = (today, weeks) => addDays(today, -((today.getDay() + 6) % 7) - 7 * (weeks - 1));

	function grid(counts, today, weeks = 53) {
		const start = firstDay(today, weeks);
		const cells = [];
		const last = dayKey(today);
		for (let i = 0; ; i++) {
			const date = addDays(start, i);
			const key = dayKey(date);
			cells.push({key, date, n: counts[key] || 0, level: 0, column: Math.floor(i / 7), row: i % 7});
			if (key === last) break;
		}
		const played = cells.map(c => c.n).filter(n => n > 0).sort((a, b) => a - b);
		const limits = Array.from({length: LEVELS - 1}, (_, i) => played[Math.floor(((i + 1) * played.length) / LEVELS)]);
		for (const c of cells) if (c.n > 0) c.level = 1 + limits.filter(limit => c.n > limit).length;

		const months = [];
		for (const c of cells) {
			if (c.date.getDate() === 1 || c.column + c.row === 0) months.push({date: c.date, column: c.column});
		}
		if (months.length > 1 && months[1].column - months[0].column < 3) months.shift();
		return {cells, months};
	}

	function summary(cells) {
		const out = {days: 0, plays: 0, streak: 0, busiest: null};
		let run = 0;
		for (const c of cells) {
			run = c.n > 0 ? run + 1 : 0;
			out.streak = Math.max(out.streak, run);
			if (!c.n) continue;
			out.days++;
			out.plays += c.n;
			if (!out.busiest || c.n > out.busiest.n) out.busiest = c;
		}
		return out;
	}

	BLP.calendar = {LEVELS, dayKey, addDays, firstDay, grid, summary};
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
