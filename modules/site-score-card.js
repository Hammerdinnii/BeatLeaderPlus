(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools || !BLP.card) return;
	const {utils: U, storage, ranked, siteTools: T} = BLP;
	const {INK, create, picture, box, text, cover, image, line, brand} = BLP.card;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const MUTED = '#c4c4d4';
	const [W, H] = [1200, 630];
	const EDGE = 48;
	const GRAPH = {top: 376, height: 168};
	const STYLES = ['cover', 'dark'];
	const DIFF_COLORS = {Easy: '#3cb371', Normal: '#59b0f4', Hard: '#ff6347', Expert: '#bf2a42', ExpertPlus: '#8f48db'};

	function graphOf(stats) {
		const all = (stats && stats.scoreGraphTracker && stats.scoreGraphTracker.graph) || [];
		const first = all.findIndex(v => v < 1);
		if (all.length < 10 || first < 0) return null;
		const values = all.map((v, i) => 100 * (i < first ? all[first] : v));
		const settled = values.slice(first + Math.ceil((values.length - first) * 0.05));
		let [low, high] = [Math.min(...settled), Math.max(...settled)];
		const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].find(s => (high - low) / s <= 3) || 25;
		low = Math.max(0, Math.floor(low / step) * step);
		high = Math.min(100, Math.max(low + step, Math.ceil(high / step) * step));
		const ticks = [];
		for (let i = 0; low + i * step <= high + 1e-6; i++) ticks.push(low + i * step);
		return {values: values.map(v => U.clamp(v, low, high)), low, high, ticks, digits: step < 1 ? 1 : 0};
	}

	function drawGraph(x, graph, panel) {
		const {values, low, high, ticks, digits} = graph;
		box(x, EDGE, GRAPH.top, W - 2 * EDGE, GRAPH.height, 16, panel);
		text(x, t('scoreCard.graph'), EDGE + 22, GRAPH.top + 32, {size: 20, color: MUTED});
		const [left, right, top, bottom] = [EDGE + 96, W - EDGE - 28, GRAPH.top + 52, GRAPH.top + GRAPH.height - 36];
		const yOf = v => bottom - ((v - low) / (high - low)) * (bottom - top);
		const xOf = i => left + (i / (values.length - 1)) * (right - left);
		for (const v of ticks) {
			x.fillStyle = 'rgba(255, 255, 255, 0.12)';
			x.fillRect(left, Math.round(yOf(v)), right - left, 1);
			text(x, v.toFixed(digits) + '%', left - 14, yOf(v) + 6, {size: 17, color: MUTED, align: 'right'});
		}
		const points = values.map((v, i) => [xOf(i), yOf(v)]);
		x.beginPath();
		x.moveTo(left, bottom);
		points.forEach(p => x.lineTo(...p));
		x.lineTo(right, bottom);
		x.fillStyle = 'rgba(64, 196, 255, 0.16)';
		x.fill();
		line(x, points, 3, INK.line);
		text(x, '0:00', left, bottom + 25, {size: 17, color: MUTED});
		text(x, U.formatTime(values.length, false), right, bottom + 25, {size: 17, color: MUTED, align: 'right'});
	}

	function handsOf(score, stats) {
		const tracked = (stats && stats.accuracyTracker) || {};
		const hands = ['accLeft', 'accRight'].map(k => tracked[k] || score[k]);
		return hands.every(v => v > 0) ? hands : null;
	}

	function mistakesOf(score) {
		const parts = [
			[score.missedNotes, 'scoreCard.misses'],
			[score.badCuts, 'scoreCard.badCuts'],
			[score.bombCuts, 'scoreCard.bombs'],
			[score.wallsHit, 'scoreCard.walls'],
		];
		return parts.filter(([n]) => n > 0).map(([n, key]) => t(key, {n}));
	}

	function tilesOf(score, hands) {
		return [
			score.pp > 0 && [t('site.statPP'), U.formatNumber(score.pp, score.pp < 1000 ? 1 : 0)],
			score.rank > 0 && [t('site.statRank'), '#' + U.formatNumber(score.rank)],
			hands && [t('st.leftHand'), hands[0].toFixed(1)],
			hands && [t('st.rightHand'), hands[1].toFixed(1)],
			score.maxCombo > 0 && [t('site.statMaxCombo'), U.formatNumber(score.maxCombo)],
			score.fcAccuracy > 0 && !score.fullCombo && [t('site.statFcAcc'), T.percent(score.fcAccuracy)],
		]
			.filter(Boolean)
			.slice(0, 4);
	}

	function background(x, height, art, style) {
		x.fillStyle = INK.bg;
		x.fillRect(0, 0, W, height);
		if (style === 'cover' && art) {
			x.save();
			x.filter = 'blur(28px)';
			cover(x, art, -60, -60, W + 120, height + 120);
			x.restore();
			x.fillStyle = 'rgba(16, 16, 24, 0.76)';
			x.fillRect(0, 0, W, height);
		}
		x.fillStyle = INK.brand;
		x.fillRect(0, 0, W, 8);
	}

	function pill(x, value, left, top, color) {
		x.font = `700 21px ${BLP.card.FONT}`;
		const width = x.measureText(value).width + 28;
		box(x, left, top, width, 36, 18, color);
		text(x, value, left + 14, top + 25, {size: 21, weight: 700});
		return left + width + 10;
	}

	function draw(score, stats, art, style) {
		const player = score.player || {};
		const song = score.song || {};
		const map = ranked.mapFrom({id: score.leaderboardId, song, difficulty: score.difficulty});
		const graph = graphOf(stats);
		const hands = handsOf(score, stats);
		const height = graph ? H : H - GRAPH.height - 20;
		const {canvas, x} = create(W, height, describe(score, map));
		background(x, height, art.song, style);
		const panel = style === 'cover' && art.song ? 'rgba(16, 16, 24, 0.5)' : INK.panel;

		image(x, art.song, EDGE, 40, 164, 14, '♪');
		text(x, map.name, 236, 84, {size: 42, weight: 700, width: 700});
		text(x, [map.author, map.mapper && t('scoreCard.mapper', {name: map.mapper})].filter(Boolean).join(' · '), 236, 124, {size: 24, color: MUTED, width: 700});
		let left = pill(x, ranked.diffLabel(map), 236, 152, DIFF_COLORS[map.diff] || INK.empty);
		if (map.rating.stars > 0) left = pill(x, map.rating.stars.toFixed(2) + '★', left, 152, panel);
		for (const m of (score.modifiers || '').split(',').filter(Boolean)) left = pill(x, m, left, 152, panel);
		brand(x, W - EDGE, 84);

		const mistakes = mistakesOf(score);
		text(x, T.percent(score.accuracy), EDGE, 306, {size: 92, weight: 800});
		text(x, score.fullCombo ? t('scoreCard.fc') : mistakes.join(' · '), EDGE + 4, 346, {size: 24, weight: 700, color: score.fullCombo ? INK.good : INK.bad, width: 440});
		const tiles = tilesOf(score, hands);
		const gap = 16;
		const start = 510;
		const width = (W - EDGE - start - gap * 3) / 4;
		tiles.forEach(([label, value], i) => {
			const at = W - EDGE - (tiles.length - i) * (width + gap) + gap;
			box(x, at, 232, width, 118, 16, panel);
			text(x, label, at + 18, 268, {size: 20, color: MUTED, width: width - 36});
			text(x, value, at + 18, 320, {size: 36, weight: 700, width: width - 30});
		});

		if (graph) drawGraph(x, graph, panel);

		const foot = height - 66;
		image(x, art.avatar, EDGE, foot, 48, 24, (player.name || '?')[0].toUpperCase());
		const named = text(x, player.name || '?', EDGE + 62, foot + 33, {size: 28, weight: 700, width: 520});
		if (player.pp > 0) text(x, `#${U.formatNumber(player.rank)} · ${U.formatNumber(player.pp, 0)} pp`, EDGE + 62 + named + 16, foot + 33, {size: 22, color: MUTED});
		const date = Number(score.timepost || score.timeset);
		if (date) text(x, new Date(date * 1000).toLocaleDateString(undefined, {year: 'numeric', month: 'short', day: 'numeric'}), W - EDGE, foot + 33, {size: 22, color: MUTED, align: 'right'});
		return canvas;
	}

	function describe(score, map) {
		return t('scoreCard.alt', {name: (score.player || {}).name || '?', map: map.name, diff: ranked.diffLabel(map), acc: T.percent(score.accuracy)});
	}

	const styleNow = () => (STYLES.includes(BLP.state.settings.site.cardStyle) ? BLP.state.settings.site.cardStyle : STYLES[0]);

	async function load(scoreId) {
		const [score, stats] = await Promise.all([BLP.site.getScore(scoreId), BLP.site.fetchStats(scoreId)]);
		const {hash, cover} = score.song || {};
		const map = await T.get('/map/hash/' + encodeURIComponent(hash)).catch(() => null);
		const [song, avatar] = await Promise.all([map ? ranked.coverOf(map) : cover, (score.player || {}).avatar].map(picture));
		return {score, stats, art: {song, avatar}};
	}

	function open(scoreId) {
		const data = load(scoreId);
		const cardIn = style => data.then(({score, stats, art}) => draw(score, stats, art, style));
		const first = cardIn(styleNow());
		BLP.card.copy(first);

		const body = T.openPanel('scoreCard', t('scoreCard.title'));
		T.show(body, t('common.loading'), async () => {
			const holder = h('div');
			const {score} = await data;
			const put = canvas => holder.replaceChildren(canvas, BLP.card.buttons(canvas, `${(score.player || {}).name || 'player'} - ${(score.song || {}).name || 'song'}`));
			put(await first);
			const pick = async style => {
				BLP.state.settings.site.cardStyle = style;
				storage.patchSettings({site: {cardStyle: style}});
				put(await cardIn(style));
			};
			return [
				holder,
				h('div', {class: 'blp-controls'}, h('span', {class: 'blp-muted'}, t('scoreCard.style')), T.choice(t('scoreCard.style'), STYLES.map(v => [v, t('scoreCard.style.' + v)]), styleNow(), pick)),
				h('p', {class: 'blp-muted'}, t((await data).stats ? 'scoreCard.note' : 'scoreCard.noStats')),
			];
		});
	}

	BLP.scoreCard = {open, graphOf, draw};
})();
