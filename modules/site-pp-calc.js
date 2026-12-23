(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools) return;
	const {utils: U, pp: PP, ranked, siteTools: T} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const CARD_ID = 'blp-pp-calc';
	const SCORES_SELECTOR = 'article.page-content > .leaderboard';
	const PRESETS = [0.9, 0.93, 0.95, 0.96, 0.97, 0.98, 0.99];
	const SPEEDS = ['SS', 'FS', 'SF'];
	const RANKED = 3;

	let shown = null;

	function place() {
		const list = document.querySelector(SCORES_SELECTOR);
		if (shown.card && list && shown.card.nextElementSibling !== list) list.before(shown.card);
	}

	function drop() {
		const el = document.getElementById(CARD_ID);
		if (el) el.remove();
		shown = null;
	}

	function inline(page) {
		if (page.type !== 'leaderboard') return drop();
		if (shown && shown.id === page.leaderboardId) return place();
		drop();
		const mine = (shown = {id: page.leaderboardId, card: null});
		build(page.leaderboardId)
			.then(card => {
				if (shown !== mine) return;
				mine.card = card;
				place();
			})
			.catch(e => BLP.log.warn('PP calculator', e));
	}

	async function build(id) {
		const leaderboard = await T.get(`/leaderboard/${encodeURIComponent(id)}?page=1&count=1`);
		if (!PP.ratings(leaderboard.difficulty)) return null;
		const card = h('section', {id: CARD_ID, class: 'blp-card', 'data-blp-ui': '', 'aria-label': t('calc.title')});
		const user = {known: null, scores: [], picked: null};
		fill(card, leaderboard, user);
		loadUser(user).then(
			() => fill(card, leaderboard, user),
			e => BLP.log.warn('PP calculator: your scores', e)
		);
		return card;
	}

	async function loadUser(user) {
		const me = await T.me();
		if (me) user.scores = await T.rankedScores(me.id);
		user.known = !!me;
	}

	function fill(card, leaderboard, user) {
		const d = leaderboard.difficulty;
		const counts = d.status === RANKED;
		const pps = user.scores.map(s => s.pp);
		const own = user.scores.find(s => s.id === leaderboard.id) || null;
		const start = own ? own.acc : d.predictedAcc || 0.95;
		const lowest = Math.max(0, Math.min(0.7, Math.floor(start * 20 - 1) / 20));
		const state = {acc: user.picked || start, mods: ''};

		const typed = h('input', {class: 'blp-input blp-calc-acc', type: 'number', min: lowest * 100, max: 100, step: 0.01, 'aria-label': t('calc.accuracy')});
		const slider = h('input', {class: 'blp-calc-slider', type: 'range', min: lowest * 100, max: 100, step: 0.01, 'aria-label': t('calc.accuracy')});
		const worth = h('b');
		const total = h('span', {class: 'blp-calc-gain'});
		const presets = PRESETS.filter(acc => acc >= lowest).map(acc => {
			const lines = [h('small'), h('small')];
			return {acc, lines, el: h('button', {type: 'button', class: 'blp-calc-preset', onclick: () => pick(acc)}, h('b', null, T.percent(acc, 0)), lines)};
		});

		const valueOf = acc => {
			const pp = PP.value(acc, PP.ratings(d, state.mods)) || 0;
			const better = !own || pp > own.pp;
			return {pp, gain: counts && user.known ? (better ? PP.gain(pps, own ? own.pp : 0, pp) : 0) : null};
		};

		function set(change) {
			Object.assign(state, change);
			const {pp, gain} = valueOf(state.acc);
			if (document.activeElement !== typed) typed.value = (state.acc * 100).toFixed(2);
			slider.value = state.acc * 100;
			worth.textContent = pp.toFixed(1) + ' pp';
			total.textContent = gain === null ? '' : gain > 0 ? t('calc.gain', {gain: T.signed(gain), total: U.formatNumber(PP.total(pps) + gain, 1)}) : t('calc.noGain');
			total.classList.toggle('blp-win', gain > 0);
			for (const p of presets) {
				const v = valueOf(p.acc);
				p.lines[0].textContent = v.pp.toFixed(0) + ' pp';
				p.lines[1].textContent = v.gain === null ? '' : v.gain > 0 ? T.signed(v.gain) : '±0';
				p.lines[1].classList.toggle('blp-win', v.gain > 0);
				p.el.setAttribute('aria-pressed', String(Math.abs(p.acc - state.acc) < 1e-6));
			}
		}
		const pick = acc => set({acc: (user.picked = acc)});
		slider.addEventListener('input', () => pick(slider.value / 100));
		typed.addEventListener('input', () => typed.value !== '' && pick(U.clamp(typed.value / 100, 0, 1)));
		typed.addEventListener('change', () => (typed.value = (state.acc * 100).toFixed(2)));

		const speeds = SPEEDS.filter(m => d.modifiersRating && d.modifiersRating[m.toLowerCase() + 'AccRating'] > 0);
		const note = !counts
			? t('calc.unranked')
			: user.known === null
				? t('tool.loadingScores')
				: user.known
					? own
						? t('calc.own', {acc: T.percent(own.acc), pp: own.pp.toFixed(1), mods: own.mods ? ' ' + own.mods : ''})
						: t('calc.notPlayed')
					: '';
		card.replaceChildren(
			h(
				'div',
				{class: 'blp-card-head'},
				h('strong', null, t('calc.title')),
				h('span', {class: 'blp-muted'}, note),
				counts && user.known === false ? h('button', {class: 'blp-btn', type: 'button', onclick: () => identify()}, t('calc.whoAreYou')) : null
			),
			h(
				'div',
				{class: 'blp-calc-row'},
				typed,
				h('span', null, '%'),
				slider,
				speeds.length ? T.choice(t('calc.speed'), [['', t('calc.normal')], ...speeds.map(m => [m, m])], state.mods, mods => set({mods})) : null
			),
			h('div', {class: 'blp-calc-result'}, worth, total, BLP.goals && user.known ? h('button', {class: 'blp-btn', type: 'button', onclick: () => BLP.goals.addMap(ranked.mapFrom(leaderboard), state.acc)}, t('calc.setGoal')) : null),
			h('div', {class: 'blp-calc-presets'}, presets.map(p => p.el))
		);

		function identify() {
			T.openPanel('ppCalc', t('calc.title')).append(
				T.askWhoIAm(() => {
					T.closePanel();
					drop();
					inline(BLP.site.pageInfo());
				})
			);
		}

		set({});
	}

	T.register({id: 'ppCalc', inline});
})();
