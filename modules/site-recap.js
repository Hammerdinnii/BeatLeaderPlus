(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools || !BLP.card) return;
	const {utils: U, ranked, siteTools: T} = BLP;
	const {INK, create, picture, box, text, image, line, brand} = BLP.card;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const DAY = 24 * 3600;
	const DAYS = 7;
	const PAGE = 100;
	const MAX_PAGES = 5;
	const [W, H] = [1200, 630];

	async function collect(me) {
		const from = Math.floor(Date.now() / 1000) - DAYS * DAY;
		const id = encodeURIComponent(me.id);
		const page = n => T.get(`/player/${id}/scores?sortBy=date&order=desc&includeIO=true&time_from=${from}&count=${PAGE}&page=${n}`);
		const [history, first] = await Promise.all([T.get(`/player/${id}/history/compact?count=${DAYS + 1}`), page(1)]);
		const scores = first.data.slice();
		for (let n = 2; n <= Math.min(MAX_PAGES, Math.ceil(first.metadata.total / PAGE)); n++) scores.push(...(await page(n)).data);

		const days = history.slice().sort((a, b) => a.timestamp - b.timestamp);
		const before = days.filter(d => d.timestamp <= from).pop() || days[0] || {pp: me.pp, rank: me.rank};
		const improvement = s => (s.scoreImprovement && s.scoreImprovement.timeset ? s.scoreImprovement.accuracy : 0);
		const top = (list, value) => list.reduce((best, s) => (value(s) > (best ? value(best) : 0) ? s : best), null);
		return {
			from,
			pp: me.pp - before.pp,
			ranks: before.rank > 0 && me.rank > 0 ? before.rank - me.rank : 0,
			line: days.filter(d => d.timestamp >= before.timestamp).map(d => d.pp).concat(me.pp),
			bests: first.metadata.total,
			improved: scores.filter(s => improvement(s) > 0).length,
			averageAcc: scores.length ? scores.reduce((sum, s) => sum + s.accuracy, 0) / scores.length : null,
			best: top(scores, s => s.pp) || top(scores, s => s.accuracy),
			most: top(scores, improvement),
		};
	}

	function sparkline(x, values, left, top, width, height) {
		const [low, high] = [Math.min(...values), Math.max(...values)];
		if (values.length < 2 || high - low < 0.05) return;
		const at = i => [left + (i / (values.length - 1)) * width, top + height - ((values[i] - low) / (high - low)) * height];
		line(x, values.map((_, i) => at(i)), 4, INK.line);
		x.fillStyle = INK.line;
		x.beginPath();
		x.arc(...at(values.length - 1), 7, 0, 7);
		x.fill();
	}

	const signed = (v, digits) => (Math.abs(v) < 0.5 * 10 ** -digits ? '±0' : (v > 0 ? '+' : '−') + U.formatNumber(Math.abs(v), digits));
	const colorOf = v => (v > 0 ? INK.good : v < 0 ? INK.bad : INK.text);

	async function draw(me, week) {
		const coverOf = s => (s ? ranked.coverOf(s.leaderboard.song) : null);
		const [avatar, bestCover, mostCover] = await Promise.all([me.avatar, coverOf(week.best), coverOf(week.most)].map(picture));
		const {canvas, x} = create(W, H, describe(me, week));
		x.fillStyle = INK.bg;
		x.fillRect(0, 0, W, H);
		x.fillStyle = INK.brand;
		x.fillRect(0, 0, W, 8);

		const date = sec => new Date(sec * 1000).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
		image(x, avatar, 48, 48, 96, 48, me.name[0].toUpperCase());
		text(x, me.name, 168, 92, {size: 42, weight: 700, width: 640});
		text(x, t('recap.week', {from: date(week.from), to: date(Date.now() / 1000)}), 168, 130, {size: 24, color: INK.muted});
		brand(x, W - 48, 92);

		const tiles = [
			[t('recap.pp'), signed(week.pp, 1), U.formatNumber(me.pp, 0) + ' pp', colorOf(week.pp)],
			[t('recap.rank'), signed(week.ranks, 0), '#' + U.formatNumber(me.rank), colorOf(week.ranks)],
			[t('recap.bests'), U.formatNumber(week.bests), t('recap.improved', {n: week.improved}), INK.text],
			[t('recap.acc'), week.averageAcc === null ? '–' : T.percent(week.averageAcc), t('recap.accNote'), INK.text],
		];
		const gap = 20;
		const width = (W - 96 - gap * 3) / 4;
		tiles.forEach(([label, value, note, color], i) => {
			const left = 48 + i * (width + gap);
			box(x, left, 180, width, 160, 16, INK.panel);
			text(x, label, left + 22, 216, {size: 21, color: INK.muted, width: width - 44});
			text(x, value, left + 22, 272, {size: 46, weight: 700, color, width: width - 44});
			text(x, note, left + 22, 314, {size: 21, color: INK.muted, width: i ? width - 44 : 110});
			if (!i) sparkline(x, week.line, left + 140, 290, width - 172, 28);
		});

		const half = (W - 96 - gap) / 2;
		const maps = [
			[t('recap.best'), week.best, bestCover, s => T.percent(s.accuracy) + (s.pp > 0 ? ` · ${s.pp.toFixed(0)} pp` : '') + (s.fullCombo ? ' · FC' : '')],
			[t('recap.most'), week.most, mostCover, s => `${T.percent(s.accuracy - s.scoreImprovement.accuracy)} → ${T.percent(s.accuracy)}`],
		];
		maps.forEach(([label, score, cover, result], i) => {
			const left = 48 + i * (half + gap);
			box(x, left, 360, half, 210, 16, INK.panel);
			text(x, label, left + 22, 396, {size: 21, color: INK.muted});
			if (!score) return text(x, t('recap.nothing'), left + 22, 480, {size: 24, color: INK.muted});
			const map = ranked.mapFrom(score.leaderboard);
			image(x, cover, left + 22, 414, 134, 12, '♪');
			const room = half - 200;
			text(x, map.name, left + 178, 446, {size: 28, weight: 700, width: room});
			text(x, map.author, left + 178, 476, {size: 21, color: INK.muted, width: room});
			text(x, ranked.diffLabel(map) + (map.rating.stars > 0 ? ` · ${map.rating.stars.toFixed(2)}★` : ''), left + 178, 506, {size: 21, color: INK.muted, width: room});
			text(x, result(score), left + 178, 544, {size: 28, weight: 700, width: room});
		});
		text(x, t('recap.footer'), W / 2, 606, {size: 18, color: INK.muted, align: 'center'});
		return canvas;
	}

	function describe(me, week) {
		return t('recap.alt', {name: me.name, pp: signed(week.pp, 1), ranks: signed(week.ranks, 0), n: week.bests});
	}

	function open() {
		const body = T.openPanel('recap', t('recap.title'));
		T.show(body, t('common.loading'), async () => {
			const me = await T.me();
			if (!me) return T.askWhoIAm(open);
			const week = await collect(me);
			const canvas = await draw(me, week);
			return [
				canvas,
				BLP.card.buttons(canvas, `BeatLeader week - ${me.name}`),
				h('p', {class: 'blp-muted'}, t('recap.note')),
			];
		});
	}

	T.register({id: 'recap', chip: () => t('recap.chip'), open});
})();
