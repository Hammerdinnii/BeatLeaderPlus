(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools) return;
	const {utils: U, pp: PP, ranked, siteTools: T} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const CARD_ID = 'blp-my-place';
	const LIST_SELECTOR = 'article.page-content > .leaderboard';
	const PER_PAGE = 10;
	const SETTLE_MS = 700;

	const site = () => BLP.state.settings.site;
	const place = n => '#' + U.formatNumber(n);
	const pageOf = (id, rank) => `/leaderboard/global/${encodeURIComponent(id)}/${Math.ceil(rank / PER_PAGE)}`;

	let shown = null;
	let target = null;

	function put() {
		const list = document.querySelector(LIST_SELECTOR);
		const before = document.getElementById('blp-pp-calc') || list;
		if (shown.card && list && shown.card.nextElementSibling !== before) before.before(shown.card);
	}

	function drop() {
		const el = document.getElementById(CARD_ID);
		if (el) el.remove();
		shown = target = null;
	}

	function inline(page) {
		if (page.type !== 'leaderboard') return drop();
		const key = [page.leaderboardId, site().yourPlace, site().jumpToScore].join();
		if (shown && shown.key === key) {
			put();
			return showTarget();
		}
		drop();
		const mine = (shown = {key, card: null});
		build(page.leaderboardId)
			.then(card => {
				if (shown !== mine) return;
				mine.card = card;
				put();
			})
			.catch(e => BLP.log.warn('your place', e));
	}

	async function build(id) {
		const [me, leaderboard] = await Promise.all([T.me(), T.get(`/leaderboard/${encodeURIComponent(id)}?page=1&count=1`)]);
		if (!me) return null;
		const {song, difficulty: d, plays} = leaderboard;
		const mine = await T.get(`/score/general/${[me.id, song.hash, d.difficultyName, d.modeName].map(encodeURIComponent).join('/')}`).catch(e => {
			if (/HTTP 404/.test(e.message)) return null;
			throw e;
		});
		if (!mine || !mine.rank) return null;
		const line = h('p', {class: 'blp-place-line'}, h('b', null, place(mine.rank)), ' ', t('place.of', {n: U.formatNumber(plays)}), h('span', {class: 'blp-muted'}, T.percent(mine.accuracy) + (mine.modifiers ? ' ' + mine.modifiers : '')));
		const card = h('section', {id: CARD_ID, class: 'blp-card', 'data-blp-ui': '', 'aria-label': t('place.title')}, h('div', {class: 'blp-card-head'}, h('strong', null, t('place.title')), line));
		if (site().jumpToScore) card.firstChild.appendChild(h('button', {class: 'blp-btn', type: 'button', onclick: () => jump(mine)}, t('place.jump')));
		if (site().yourPlace) {
			line.appendChild(h('span', {class: 'blp-place-better'}, better(mine.rank, plays)));
			const next = nextSteps(mine, plays, d, id);
			if (next) card.appendChild(next);
		}
		return card;
	}

	function better(rank, plays) {
		const ahead = ranked.betterThan(rank, plays);
		if (ahead === null) return t('place.only');
		if (ahead === 1) return t('place.first');
		const percent = Math.floor(ahead * 1000) / 10;
		return t('place.better', {n: percent >= 99 ? percent.toFixed(1) : Math.floor(percent)});
	}

	function nextSteps(mine, plays, difficulty, id) {
		const places = ranked.nextPlaces(mine.rank, plays);
		const tiles = places.map(({rank, part}) => {
			const need = h('b', null, '…');
			const more = h('small', {class: 'blp-win'});
			accuracyAt(id, rank, mine, difficulty).then(
				a => {
					need.textContent = a.need === null ? t('place.mods') : T.percent(a.need);
					more.textContent = a.need === null ? '' : t('place.more', {n: (a.gap * 100).toFixed(2)});
				},
				() => (need.textContent = '–')
			);
			return T.pageLink(pageOf(id, rank), {class: 'blp-calc-preset', title: t('place.hint', {rank: place(rank)})}, [h('small', null, part === null ? place(rank) : `${t('place.top', {n: part * 100})} · ${place(rank)}`), need, more]);
		});
		return tiles.length ? h('div', {class: 'blp-places', role: 'group', 'aria-label': t('place.next')}, h('span', {class: 'blp-muted'}, t('place.next')), tiles) : null;
	}

	async function accuracyAt(id, rank, mine, difficulty) {
		const [other] = (await T.get(`/leaderboard/${encodeURIComponent(id)}?page=${rank}&count=1`)).scores;
		const ratings = other.pp > 0 ? PP.ratings(difficulty) : null;
		const plain = score => (ratings ? PP.accuracyFor(score.pp, ratings) : score.modifiedScore / difficulty.maxScore);
		const exact = ratings ? PP.accuracyFor(other.pp + 0.01, ratings) : (other.modifiedScore + 1) / difficulty.maxScore;
		if (exact === null || exact > 1) return {need: null, gap: 0};
		const need = Math.min(1, Math.ceil(exact * 1e4) / 1e4);
		const now = plain(mine);
		return {need, gap: Math.max(0, need - (now === null ? 1 : now))};
	}

	function jump(mine) {
		const path = pageOf(mine.leaderboardId, mine.rank);
		target = {id: String(mine.id), path};
		if (location.pathname !== path || location.search) T.go(path);
		showTarget();
	}

	const rowOf = id =>
		Array.from(document.querySelectorAll(`${LIST_SELECTOR} a[href="/score/${CSS.escape(id)}"]`))
			.map(a => a.closest('.player-score'))
			.find(row => row && !row.closest('.user-score'));

	function showTarget() {
		if (!target || location.pathname !== target.path || !rowOf(target.id)) return;
		const {id} = target;
		target = null;
		setTimeout(() => {
			const row = rowOf(id);
			if (!row) return;
			row.classList.add('blp-my-score');
			row.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
		}, SETTLE_MS);
	}

	T.register({id: 'yourPlace', enabled: s => s.yourPlace || s.jumpToScore, inline});
})();
