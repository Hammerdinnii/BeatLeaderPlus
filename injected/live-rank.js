(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || R.module('liveRank')) return;
	const {utils: U, liveRank: L} = window.BLP;
	const h = U.h;
	const t = (k, v) => R.t(k, v);

	const LOOKS = ['names', 'pace', 'off'];
	const ROW = 2;
	const REFRESH_MS = 500;
	const FADE_MS = 400;
	const MIN_WIDTH = 640;

	const live = {scoreId: null, score: null, board: null, cuts: null, track: []};
	const panel = {el: null, title: null, total: null, list: null, rows: new Map(), top: null, rank: null, shown: '', at: 0};
	const floating = R.floatingPanel('rankPos', {x: 0, y: 0.45});

	const cfg = () => R.settings.overlay.liveRank;
	const look = () => (!R.active() ? 'off' : cfg().show === 'names' && window.innerWidth < MIN_WIDTH ? 'pace' : cfg().show);
	const number = n => n.toLocaleString('en-US');

	async function load() {
		const scoreId = look() !== 'off' && R.replayInfo ? R.api.scoreId() : null;
		if (!scoreId || scoreId === live.scoreId) return;
		Object.assign(live, {scoreId, board: null, cuts: null});
		try {
			const score = await R.request('resolveScore', {scoreId});
			const entries = await R.request('leaderboardScores', {leaderboardId: score.leaderboardId}, 60000);
			if (live.scoreId === scoreId) Object.assign(live, {score, board: L.board(entries, score)});
		} catch (e) {
			R.log.debug('leaderboard unavailable: no live rank', e);
		}
	}

	function standing(time) {
		if (!live.board || !R.replayInfo) return null;
		const cuts = R.analysis.cuts();
		if (live.cuts !== cuts) Object.assign(live, {cuts, track: L.track(cuts, L.pace(live.score, live.board), live.score.accuracy)});
		return L.at(live.track, time);
	}

	R.liveRank = {
		standing,
		text(time) {
			const now = look() === 'pace' && standing(time);
			return now ? t('r.onPace', {rank: number(now.rank)}) + (now.drop ? ' (-' + number(now.drop) + ')' : '') : '';
		},
	};

	function row(id, name) {
		const parts = {rank: h('b'), drop: h('i', {class: 'blp-k-drop'}), accuracy: h('span', {class: 'blp-k-acc'}), more: h('small')};
		const el = h('li', {class: id === 'me' ? 'blp-k-me' : ''}, parts.rank, h('span', {class: 'blp-k-name', title: name}, name), parts.drop, parts.more, parts.accuracy);
		return Object.assign(parts, {el});
	}

	const moveTo = (r, line) => (r.el.style.transform = `translateY(${line * ROW}em)`);

	function open(size) {
		panel.title = h('strong');
		panel.total = h('small');
		panel.list = h('ol', {class: 'blp-k-list', style: {height: size * ROW + 'em'}});
		const button = (label, text, name) => h('button', {type: 'button', class: 'blp-s-close', title: text, 'aria-label': text, onclick: () => show(name)}, label);
		panel.el = h(
			'section',
			{id: 'blpRank', class: 'blp-s blp-k', 'aria-label': t('r.sect.liveRank')},
			h('header', {title: t('st.move')}, panel.title, panel.total, button('⇄', t('r.rankToPace'), 'pace'), button('✕', t('common.close'), 'off')),
			panel.list
		);
		panel.el.style.setProperty('--blp-s-scale', U.clamp(Number(cfg().size) || 100, 60, 200) / 100);
		floating.show(panel.el);
	}

	function close() {
		if (panel.el) panel.el.remove();
		panel.rows.clear();
		Object.assign(panel, {el: null, top: null, shown: '', at: 0});
	}

	function update(time) {
		const now = look() === 'names' && !R.overlaysHidden ? standing(time) : null;
		if (!now) return close();
		const clock = performance.now();
		const key = [now.rank, now.accuracy, now.drop].join();
		if (panel.el && (key === panel.shown || clock - panel.at < REFRESH_MS)) return;
		const {board, score} = live;
		const total = board.rows.length + 1;
		const size = Math.min(total, U.clamp(Math.round(Number(cfg().rows)) || 7, 3, 15));
		const first = !panel.el;
		if (first) open(size);
		const old = {top: panel.top, rank: panel.rank};
		const top = L.firstShown(now.rank, total, size, old.top);
		Object.assign(panel, {shown: key, at: clock, top, rank: now.rank});

		panel.title.textContent = t('r.onPace', {rank: number(now.rank)});
		panel.total.textContent = t('r.rankOf', {total: number(total)});

		const me = Object.assign({id: 'me', name: (score.player && score.player.name) || R.replayInfo.playerName, modifiers: score.modifiers || ''}, now);
		const list = L.places(board, me, top, size);
		const staying = new Set(list.map(p => p.id));
		for (const [id, r] of panel.rows) {
			if (staying.has(id)) continue;
			panel.rows.delete(id);
			r.el.classList.add('blp-k-out');
			moveTo(r, r.place < now.rank ? -1 : size);
			setTimeout(() => r.el.remove(), FADE_MS);
		}
		const entering = [];
		for (const p of list) {
			let r = panel.rows.get(p.id);
			if (!r) {
				r = row(p.id, p.name);
				panel.rows.set(p.id, r);
				if (!first) {
					moveTo(r, p.rank < old.rank ? -1 : size);
					r.el.classList.add('blp-k-out');
					entering.push(r);
				}
				panel.list.append(r.el);
			}
			r.place = p.rank;
			r.rank.textContent = '#' + number(p.rank);
			r.accuracy.textContent = (p.accuracy * 100).toFixed(2) + '%';
			r.more.textContent = p.pp === null ? p.modifiers : p.pp.toFixed(1) + 'pp';
			r.drop.textContent = p.drop ? '▼' + number(p.drop) : '';
		}
		if (entering.length) void panel.list.offsetHeight;
		for (const r of entering) r.el.classList.remove('blp-k-out');
		for (const p of list) moveTo(panel.rows.get(p.id), p.rank - top);
		if (first) floating.place();
	}

	function show(name) {
		R.setPath('overlay.liveRank.show', name);
		R.api.notify(t('r.rankShown', {look: t('liveRank.' + name)}), 'fas fa-ranking-star');
	}

	function render(body) {
		const ui = R.ui;
		const c = cfg();
		body.appendChild(ui.select(t('f.overlay.liveRank.show'), LOOKS.map(v => ({value: v, label: t('liveRank.' + v)})), c.show, v => R.setPath('overlay.liveRank.show', v), t('d.overlay.liveRank.show')));
		if (c.show !== 'names') return;
		body.appendChild(ui.range(t('f.overlay.liveRank.rows'), {min: 3, max: 15, step: 1, value: c.rows, unit: ''}, v => R.setPath('overlay.liveRank.rows', v)));
		body.appendChild(ui.range(t('f.overlay.liveRank.size'), {min: 60, max: 200, step: 5, value: c.size, unit: '%'}, v => R.setPath('overlay.liveRank.size', v)));
	}

	R.register({
		name: 'liveRank',
		init() {
			R.addHotkey('liveRank', () => show(LOOKS[(LOOKS.indexOf(cfg().show) + 1) % LOOKS.length]));
			R.ui.addSettingsSection({id: 'liveRank', order: 54, title: () => t('r.sect.liveRank'), render});
			R.on('overlays', () => update(R.frame.time));
		},
		onReplay: load,
		onReplayUnload() {
			Object.assign(live, {scoreId: null, score: null, board: null, cuts: null, track: []});
			close();
		},
		onSettings() {
			load();
			close();
			update(R.frame.time);
		},
		maintain(frame) {
			update(frame.time);
		},
	});
})();
