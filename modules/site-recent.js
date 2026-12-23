(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools) return;
	const {utils: U, storage, defaults: D, ranked, siteTools: T} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const KEPT = 10;
	const LOOK_MS = 1500;

	const load = async () => Object.assign({players: [], maps: []}, await storage.getLocal(D.KEYS.recent, {}));

	const describe = {
		async players({playerId}) {
			const p = await T.player(playerId);
			const own = String(BLP.state.settings.site.myPlayerId || '').trim() || (await T.signedInPlayer());
			return p && String(p.id) !== own ? {id: String(p.id), name: p.name, avatar: p.avatar} : null;
		},
		async maps({leaderboardId}) {
			const m = ranked.mapFrom(await T.get(`/leaderboard/${encodeURIComponent(leaderboardId)}?page=1&count=1`));
			return {id: m.id, name: m.name, author: m.author, cover: m.cover, label: ranked.diffLabel(m), stars: m.rating.stars || 0};
		},
	};

	let last = '';

	function inline(page) {
		const list = {profile: 'players', leaderboard: 'maps'}[page.type];
		const key = list ? `${list} ${page.playerId || page.leaderboardId}` : page.type;
		if (key === last) return;
		last = key;
		if (!list) return;
		setTimeout(async () => {
			if (last !== key) return;
			try {
				const entry = await describe[list](page);
				if (entry) await storage.updateLocal(D.KEYS.recent, {}, all => Object.assign(all, {[list]: [entry, ...(all[list] || []).filter(e => e.id !== entry.id)].slice(0, KEPT)}));
			} catch (e) {
				BLP.log.warn('recently viewed', e);
			}
		}, LOOK_MS);
	}

	function open() {
		draw(T.openPanel('recent', t('recent.title')));
	}

	const picture = (src, round) => h('img', {class: round ? 'blp-recent-round' : '', src: src || '', alt: '', loading: 'lazy', onerror: e => (e.target.style.visibility = 'hidden')});

	function draw(body) {
		return T.show(body, t('common.loading'), async () => {
			const {players, maps} = await load();
			if (!players.length && !maps.length) return h('p', {class: 'blp-muted'}, t('recent.empty'));
			const section = (title, items) => (items.length ? [h('h4', null, title), h('nav', {class: 'blp-recent', 'aria-label': title}, items)] : null);
			return [
				section(
					t('recent.maps'),
					maps.map(m => T.pageLink('/leaderboard/global/' + encodeURIComponent(m.id), {class: 'blp-pick'}, [picture(m.cover), h('span', null, m.name, h('small', {class: 'blp-muted'}, m.author)), h('small', {class: 'blp-muted'}, m.label + (m.stars ? ` · ${m.stars.toFixed(2)}★` : ''))], T.closePanel))
				),
				section(
					t('recent.players'),
					players.map(p => T.pageLink('/u/' + encodeURIComponent(p.id), {class: 'blp-pick'}, [picture(p.avatar, true), h('span', null, p.name)], T.closePanel))
				),
				h('p', {class: 'blp-muted'}, t('recent.note', {n: KEPT})),
				h('button', {class: 'blp-btn', type: 'button', onclick: () => storage.setLocal(D.KEYS.recent, {}).then(() => draw(body))}, t('recent.clear')),
			];
		});
	}

	T.register({id: 'recent', chip: () => t('recent.chip'), open, inline});
})();
