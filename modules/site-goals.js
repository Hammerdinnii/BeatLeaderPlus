(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools) return;
	const {utils: U, storage, defaults: D, ranked, siteTools: T} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const CARD_ID = 'blp-goals';
	const PROFILE_SELECTOR = '.stats-and-summary-box';
	const TYPES = ['pp', 'rank', 'acc'];

	const load = async () => (await storage.getLocal(D.KEYS.goals, [])) || [];
	const update = change => storage.updateLocal(D.KEYS.goals, [], change);

	async function accuracyOn(playerId, map) {
		try {
			const score = await T.get(`/score/general/${[playerId, map.hash, map.diff, map.mode].map(encodeURIComponent).join('/')}`);
			return score.accuracy;
		} catch (e) {
			if (/HTTP 404/.test(e.message)) return null;
			throw e;
		}
	}

	const currentOf = (goal, me) => (goal.type === 'acc' ? accuracyOn(me.id, goal.map) : goal.type === 'pp' ? me.pp : me.rank);
	const reached = (goal, now) => now !== null && (goal.type === 'rank' ? now > 0 && now <= goal.target : now >= goal.target);

	function progress(goal, now) {
		if (reached(goal, now)) return 1;
		if (now === null) return 0;
		const from = goal.start || (goal.type === 'rank' ? now : 0);
		return U.clamp((now - from) / (goal.target - from), 0, 1);
	}

	async function follow(me) {
		const goals = await load();
		const now = await Promise.all(goals.map(g => currentOf(g, me)));
		const fresh = goals.filter((g, i) => !g.done && reached(g, now[i]));
		if (fresh.length) {
			for (const g of fresh) g.done = Date.now();
			await update(list => list.map(g => (fresh.some(f => f.id === g.id) ? Object.assign(g, {done: Date.now()}) : g)));
			for (const g of fresh) BLP.site.toast(t('goals.reachedToast', {goal: titleOf(g)}), 'success');
		}
		return goals.map((goal, i) => ({goal, now: now[i]}));
	}

	const format = (type, v) => (v === null ? '–' : type === 'acc' ? T.percent(v) : type === 'rank' ? '#' + U.formatNumber(v) : U.formatNumber(v, v % 1 ? 1 : 0) + ' pp');
	const titleOf = g => (g.type === 'acc' ? `${format('acc', g.target)} · ${g.map.name}` : format(g.type, g.target));

	function toGo(goal, now) {
		if (goal.done) return t('goals.reached', {date: new Date(goal.done).toLocaleDateString()});
		if (now === null) return t('goals.notPlayed');
		return t('goals.toGo', {n: goal.type === 'rank' ? U.formatNumber(now - goal.target) : goal.type === 'acc' ? ((goal.target - now) * 100).toFixed(2) + '%' : U.formatNumber(goal.target - now, 1) + ' pp'});
	}

	function row({goal, now}, onRemove) {
		const part = goal.done ? 1 : progress(goal, now);
		const name = goal.type === 'acc' ? h('a', {href: '/leaderboard/global/' + encodeURIComponent(goal.map.id)}, goal.map.name) : t('goals.type.' + goal.type);
		return h(
			'div',
			{class: 'blp-goal' + (goal.done ? ' blp-goal-done' : '')},
			h(
				'div',
				{class: 'blp-goal-line'},
				h('span', {class: 'blp-goal-name'}, name, goal.type === 'acc' ? h('small', {class: 'blp-muted'}, ' ' + ranked.diffLabel(goal.map)) : null),
				h('span', null, h('b', null, format(goal.type, now)), ' / ' + format(goal.type, goal.target)),
				onRemove ? h('button', {class: 'blp-btn blp-icon-btn', type: 'button', title: t('goals.remove'), 'aria-label': t('goals.remove'), onclick: onRemove}, '✕') : null
			),
			h('div', {class: 'blp-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(part * 100)), 'aria-label': titleOf(goal)}, h('i', {style: `width:${part * 100}%`})),
			h('small', {class: 'blp-muted'}, toGo(goal, now))
		);
	}

	function open() {
		const body = T.openPanel('goals', t('goals.title'));
		draw(body);
	}

	function draw(body) {
		return T.show(body, t('common.loading'), async () => {
			const me = await T.me();
			if (!me) return T.askWhoIAm(open);
			const list = await follow(me);
			const remove = goal => async () => {
				await update(goals => goals.filter(g => g.id !== goal.id));
				draw(body);
			};
			const pp = list.some(({goal}) => goal.type === 'pp' && !goal.done);
			return [
				list.length ? list.map(entry => row(entry, remove(entry.goal))) : h('p', {class: 'blp-muted'}, t('goals.empty')),
				pp && BLP.state.settings.site.playNext ? h('button', {class: 'blp-btn', type: 'button', onclick: () => BLP.nextMaps.open()}, t('goals.playNext')) : null,
				h('h4', null, t('goals.new')),
				form(me, () => draw(body)),
			];
		});
	}

	function suggestion(type, me) {
		if (type === 'pp') return Math.floor(me.pp / 500 + 1) * 500;
		if (type === 'acc') return 96;
		const step = 10 ** Math.max(0, String(me.rank).length - 2);
		return Math.max(1, Math.ceil(me.rank / step - 1) * step);
	}

	function form(me, done) {
		const here = BLP.site.pageInfo();
		const type = h('select', {class: 'blp-input', 'aria-label': t('goals.kind')}, TYPES.map(v => h('option', {value: v}, t('goals.type.' + v))));
		const target = h('input', {class: 'blp-input', type: 'number', min: '0', step: 'any', required: true, 'aria-label': t('goals.target')});
		const map = h('input', {class: 'blp-input', type: 'text', placeholder: t('goals.mapHint'), 'aria-label': t('goals.map'), value: here.type === 'leaderboard' ? location.origin + '/leaderboard/global/' + here.leaderboardId : ''});
		const problem = h('p', {class: 'blp-lose', role: 'alert'});
		const sync = () => {
			target.value = suggestion(type.value, me);
			map.hidden = type.value !== 'acc';
		};
		type.addEventListener('change', sync);
		if (here.type === 'leaderboard') type.value = 'acc';
		sync();
		const el = h('form', {class: 'blp-form blp-goal-form'}, type, target, map, h('button', {class: 'blp-btn', type: 'submit'}, t('goals.add')), problem);
		el.addEventListener('submit', async e => {
			e.preventDefault();
			problem.textContent = '';
			const value = Number(target.value);
			if (!(value > 0) || (type.value === 'acc' && value > 100)) return void (problem.textContent = t('goals.badTarget'));
			let about = null;
			if (type.value === 'acc') {
				const id = (map.value.match(/leaderboard\/[^/]+\/([^/?#]+)/) || [null, map.value.trim()])[1];
				const leaderboard = id ? await T.get('/leaderboard/' + encodeURIComponent(id) + '?page=1&count=1').catch(() => null) : null;
				if (!leaderboard || !leaderboard.song) return void (problem.textContent = t('goals.badMap'));
				about = ranked.mapFrom(leaderboard);
			}
			await add({type: type.value, target: type.value === 'acc' ? value / 100 : value, map: about}, me);
			done();
		});
		return el;
	}

	async function add({type, target, map}, me) {
		const goal = {id: `${Date.now()}-${Math.round(Math.random() * 1e6)}`, type, target, map: map || undefined, created: Date.now(), done: null};
		goal.start = await currentOf(goal, me);
		await update(goals => goals.filter(g => !(type === 'acc' && g.type === 'acc' && g.map.id === map.id)).concat(goal));
	}

	async function addMap(map, acc) {
		const me = await T.me();
		if (!me) return open();
		await add({type: 'acc', target: acc, map}, me);
		BLP.site.toast(t('goals.added', {goal: titleOf({type: 'acc', target: acc, map})}), 'success');
	}

	let shown = null;

	function place() {
		const box = document.querySelector(PROFILE_SELECTOR);
		if (shown.card && box && shown.card.previousElementSibling !== box) box.after(shown.card);
	}

	function drop() {
		const el = document.getElementById(CARD_ID);
		if (el) el.remove();
		shown = null;
	}

	function inline(page) {
		if (page.type !== 'profile') return drop();
		if (shown && shown.playerId === page.playerId) return place();
		drop();
		const mine = (shown = {playerId: page.playerId, card: null});
		card(page.playerId)
			.then(el => {
				if (shown !== mine) return;
				mine.card = el;
				place();
			})
			.catch(e => BLP.log.warn('goals', e));
	}

	async function card(playerId) {
		if (!(await load()).length) return null;
		const me = await T.ownProfile(playerId);
		if (!me) return null;
		const list = await follow(me);
		return h(
			'section',
			{id: CARD_ID, class: 'blp-card', 'data-blp-ui': '', 'aria-label': t('goals.title')},
			h('div', {class: 'blp-card-head'}, h('strong', null, t('goals.title')), h('button', {class: 'blp-btn', type: 'button', onclick: open}, t('goals.edit'))),
			h('div', {class: 'blp-goal-list'}, list.map(entry => row(entry)))
		);
	}

	storage.onLocalChanged(D.KEYS.goals, () => {
		if (!shown) return;
		drop();
		inline(BLP.site.pageInfo());
	});

	T.register({id: 'goals', chip: () => t('goals.title'), open, inline});
	BLP.goals = {open, addMap};
})();
