(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools) return;
	const {utils: U, storage, defaults: D, ranked, siteTools: T} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const SHOWN = 50;
	const SNIPE_STEP = 100;
	const CHANCES = {safe: 0.75, likely: 0.5, stretch: 0.25};

	async function loadMine(progress) {
		const me = await T.me();
		if (!me) return null;
		progress(t('tool.loadingScores'));
		const [scores, maps] = await Promise.all([T.rankedScores(me.id), T.rankedMaps(done => progress(t('tool.loadingMaps', {n: Math.round(done * 100)})))]);
		return {me, scores, maps};
	}

	async function openNext() {
		const body = T.openPanel('playNext', t('next.title'));
		const saved = ((await storage.getLocal(D.KEYS.siteUi, {})) || {}).next || {};
		const view = Object.assign({which: 'all', aim: 'likely', min: '', max: ''}, saved);
		T.show(body, t('common.loading'), async progress => {
			const data = await loadMine(progress);
			if (!data) return T.askWhoIAm(openNext);
			if (!data.scores.length) return h('p', null, t('next.noScores', {name: data.me.name}));
			const list = h('div');
			const draw = () => {
				storage.updateLocal(D.KEYS.siteUi, {}, ui => Object.assign(ui, {next: view})).catch(() => {});
				list.replaceChildren(...nextList(data, view, draw));
			};
			draw();
			return list;
		});
	}

	function nextList({me, scores, maps}, view, redraw) {
		const set = key => value => {
			view[key] = value;
			redraw();
		};
		const stars = key =>
			h('input', {
				class: 'blp-input blp-stars',
				type: 'number',
				min: '0',
				max: '20',
				step: '0.5',
				value: String(view[key]),
				placeholder: t('next.any'),
				'aria-label': t('next.stars.' + key),
				onchange: e => set(key)(e.target.value),
			});
		const rows = ranked.suggest(scores, maps, {
			chance: CHANCES[view.aim],
			which: view.which,
			minStars: Number(view.min) || 0,
			maxStars: Number(view.max) || Infinity,
			count: SHOWN,
		});
		return [
			h('p', {class: 'blp-muted'}, t('next.intro', {name: me.name, n: scores.length})),
			h(
				'div',
				{class: 'blp-controls'},
				T.choice(t('next.which'), ['all', 'new', 'improve'].map(v => [v, t('next.which.' + v)]), view.which, set('which')),
				T.choice(t('next.aim'), Object.keys(CHANCES).map(v => [v, t('next.aim.' + v), t('next.aim.hint', {n: CHANCES[v] * 100})]), view.aim, set('aim')),
				h('span', {class: 'blp-range'}, stars('min'), '–', stars('max'), '★'),
				T.playlistButton(rows.length, () => T.savePlaylist({title: t('next.playlistTitle', {date: new Date().toLocaleDateString()}), short: t('next.playlistShort'), description: t('next.playlistDescription', {name: me.name}), maps: rows.map(r => r.map)}))
			),
			rows.length
				? T.mapTable(
						[[t('next.col.acc'), t('next.col.acc.hint', {n: CHANCES[view.aim] * 100})], ['PP'], [t('next.col.gain'), t('next.col.gain.hint')]],
						rows.map(r => ({
							map: r.map,
							cells: [
								[h('b', null, T.percent(r.acc)), h('small', {class: 'blp-muted'}, r.score ? t('next.now', {acc: T.percent(r.score.acc)}) : t('next.new'))],
								[r.pp.toFixed(0), h('small', {class: 'blp-muted'}, r.score ? t('next.now', {acc: r.score.pp.toFixed(0)}) : '')],
								h('b', {class: 'blp-win'}, T.signed(r.gain)),
							],
						}))
					)
				: h('p', null, t('next.none')),
		];
	}

	const DAY = 24 * 3600;
	const VISIT_GAP = 6 * 3600;
	const PERIODS = {visit: 0, week: 7 * DAY, month: 30 * DAY};
	const now = () => Math.floor(Date.now() / 1000);

	let visit = null;

	async function startVisit() {
		const ui = await storage.updateLocal(D.KEYS.siteUi, {}, all => {
			const last = all.visit || {seen: 0, since: now() - PERIODS.week};
			if (last.seen && now() - last.seen > VISIT_GAP) last.since = last.seen;
			return Object.assign(all, {visit: Object.assign(last, {seen: now()})});
		});
		visit = {since: ui.visit.since, count: 0};
		const found = await T.get(`/leaderboards?type=ranked&date_range=ranked&date_from=${visit.since}&count=1&page=1`);
		visit.count = found.metadata.total;
		BLP.site.renderDock();
	}

	function newMapsInline(page) {
		if (visit || page.type === 'off') return;
		visit = {since: now() - PERIODS.week, count: 0};
		startVisit().catch(e => BLP.log.warn('new ranked maps', e));
	}

	function openNew() {
		const body = T.openPanel('newMaps', t('new.title'));
		T.show(body, t('common.loading'), async progress => {
			const data = await loadMine(progress);
			if (!data) return T.askWhoIAm(openNew);
			const list = h('div');
			const draw = period => T.show(list, t('common.loading'), () => newList(data, PERIODS[period] ? now() - PERIODS[period] : visit.since));
			const start = visit.count ? 'visit' : 'month';
			draw(start);
			return [T.choice(t('new.period'), Object.keys(PERIODS).map(v => [v, t('new.period.' + v)]), start, draw), list];
		});
	}

	async function newList({me, scores, maps}, since) {
		const recent = await T.mapsRankedSince(since);
		const {rows, played} = ranked.fresh(scores, new Map([...maps, ...recent.map(m => [m.id, m])]), recent, CHANCES.likely);
		const date = new Date(since * 1000).toLocaleDateString(undefined, {day: 'numeric', month: 'long', year: 'numeric'});
		const intro = h('p', {class: 'blp-muted'}, t(recent.length ? 'new.intro' : 'new.none', {n: recent.length, date, played}));
		if (!rows.length) return intro;
		return [
			intro,
			h('div', {class: 'blp-controls'}, T.playlistButton(rows.length, () => T.savePlaylist({title: t('new.playlistTitle', {date: new Date().toLocaleDateString()}), short: t('new.playlistShort'), description: t('new.playlistDescription', {name: me.name}), maps: rows.map(r => r.map)}))),
			T.mapTable(
				[[t('next.col.acc'), t('next.col.acc.hint', {n: CHANCES.likely * 100})], ['PP'], [t('next.col.gain'), t('next.col.gain.hint')]],
				rows.map(r => ({
					map: r.map,
					cells:
						r.acc === null
							? [h('small', {class: 'blp-muted', title: t('new.noAim.hint')}, t('new.noAim')), '', '']
							: [h('b', null, T.percent(r.acc)), r.pp.toFixed(0), r.gain >= 0.05 ? h('b', {class: 'blp-win'}, T.signed(r.gain)) : h('span', {class: 'blp-muted'}, '±0')],
				}))
			),
		];
	}

	const isCustom = map => /^[0-9a-f]{40}$/i.test(map.hash);

	async function openSnipe(page) {
		const body = T.openPanel('snipe', t('snipe.title'));
		T.show(body, t('common.loading'), async () => {
			const me = await T.me();
			if (!me) return T.askWhoIAm(() => openSnipe(page));
			const target = page.type === 'profile' ? await T.player(page.playerId) : null;
			const list = h('div');
			const pick = them =>
				T.show(list, t('tool.loadingScores'), async progress => {
					const done = [0, 0];
					const part = i => value => {
						done[i] = value;
						progress(t('snipe.loading', {n: Math.floor(((done[0] + done[1]) / 2) * 100)}));
					};
					return snipeList(me, them, ...(await Promise.all([T.playedMaps(me.id, part(0)), T.allScores(them.id, part(1))])));
				});
			const picker = T.playerPicker(t('snipe.pick'), pick);
			if (target && String(target.id) !== String(me.id)) pick(target);
			return [h('p', {class: 'blp-muted'}, t('snipe.intro')), picker, list];
		});
	}

	function snipeList(me, target, mine, theirs) {
		const all = ranked.snipe(mine, theirs);
		const head = h('p', {class: 'blp-target'}, T.avatar(target), t('snipe.found', {name: target.name, n: U.formatNumber(all.length)}));
		if (!all.length) return head;
		const kinds = {all, ranked: all.filter(r => !r.map.unranked), unranked: all.filter(r => r.map.unranked)};
		const list = h('div');
		const draw = kind => list.replaceChildren(...snipeRows(me, target, kinds[kind]));
		draw('all');
		return [head, T.choice(t('snipe.which'), Object.keys(kinds).map(k => [k, t('snipe.' + k, {n: U.formatNumber(kinds[k].length)})]), 'all', draw), list];
	}

	function snipeRows(me, target, rows) {
		if (!rows.length) return [h('p', null, t('snipe.none'))];
		const score = s => [T.percent(s.acc), h('small', {class: 'blp-muted'}, `${s.pp > 0 ? s.pp.toFixed(1) + ' pp' : U.formatNumber(s.score)}${s.mods ? ' ' + s.mods : ''}`)];
		const need = r => (r.need === null ? h('small', {class: 'blp-muted'}, t('snipe.onlyMods')) : [h('b', null, T.percent(r.need)), h('small', {class: 'blp-win'}, r.gap > 0 ? t('snipe.more', {n: (r.gap * 100).toFixed(2)}) : t('snipe.noMods'))]);
		const table = from =>
			T.mapTable(
				[[t('snipe.col.you')], [t('snipe.col.them')], [t('snipe.col.need'), t('snipe.col.need.hint')]],
				rows.slice(from, from + SNIPE_STEP).map(r => ({map: r.map, cells: [score(r.mine), score(r.theirs), need(r)]}))
			);
		const maps = rows.map(r => r.map).filter(isCustom);
		const shown = table(0);
		const count = () => shown.tBodies[0].rows.length;
		const more = h('button', {class: 'blp-btn', type: 'button', onclick: () => showMore()});
		const label = () => {
			more.textContent = t('snipe.showMore', {n: U.formatNumber(Math.min(SNIPE_STEP, rows.length - count())), left: U.formatNumber(rows.length - count())});
			more.hidden = count() >= rows.length;
		};
		function showMore() {
			shown.tBodies[0].append(...table(count()).tBodies[0].rows);
			label();
		}
		label();
		return [
			h('div', {class: 'blp-controls'}, T.playlistButton(maps.length, () => T.savePlaylist({title: t('snipe.playlistTitle', {name: target.name}), short: t('snipe.playlistShort'), description: t('snipe.playlistDescription', {me: me.name, name: target.name}), maps}))),
			shown,
			h('div', {class: 'blp-row-actions'}, more),
		];
	}

	T.register({id: 'playNext', chip: () => t('next.chip'), open: openNext});
	T.register({id: 'newMaps', chip: () => (visit && visit.count ? t('new.chipCount', {n: visit.count}) : t('new.chip')), open: openNew, inline: newMapsInline});
	T.register({id: 'snipe', chip: page => (page.type === 'profile' || page.type === 'ranking' ? t('snipe.title') : null), open: openSnipe});
	BLP.nextMaps = {open: openNext};
})();
