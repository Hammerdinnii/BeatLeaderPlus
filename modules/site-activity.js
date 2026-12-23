(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools || !BLP.card) return;
	const {utils: U, storage, defaults: D, calendar: C, siteTools: T} = BLP;
	const {INK, create, picture, box, text, image, brand} = BLP.card;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const CARD_ID = 'blp-activity';
	const PROFILE_SELECTOR = '.stats-and-summary-box';
	const WEEKS = 53;
	const PAGE = 100;
	const FRESH_MS = 5 * 60 * 1000;
	const KEPT = 30;
	const BURST = 8;
	const PACE_MS = 500;
	const SETTLE_MS = 500;
	const SHADES = [INK.empty, '#802756', '#aa2e6b', '#d53683', '#ff3d9a'];

	const span = (from, to, n) => `sortBy=date&order=desc&time_from=${from}&time_to=${to}&count=${PAGE}&page=${n}`;
	const SOURCES = {
		plays: {
			page: (id, ...at) => T.getOwn(`/player/${id}/scoresstats?${span(...at)}`),
			time: a => a.timepost,
		},
		bests: {
			page: (id, ...at) => T.get(`/player/${id}/scores/compact?${span(...at)}`),
			time: s => s.score.epochTime,
		},
	};

	async function eachTime(source, id, from, to, wanted, onPage) {
		const start = Date.now();
		let done = 0;
		let total = 1;
		const load = async n => {
			await U.sleep(start + Math.max(0, n - BURST) * PACE_MS - Date.now());
			if (!wanted()) return;
			const {metadata, data} = await source.page(encodeURIComponent(id), from, to, n);
			total = Math.max(1, Math.ceil(metadata.total / PAGE));
			onPage(data.map(source.time), Math.round((++done / total) * 100));
		};
		await load(1);
		await T.eachPage(2, total, load);
	}

	async function load(id, today, wanted, onPart) {
		const first = C.dayKey(C.firstDay(today, WEEKS));
		const saved = [].concat((await storage.getLocal(D.KEYS.activity, null)) || []).find(s => s.id === id);
		for (const name of ['plays', 'bests']) {
			const old = saved && saved.source === name ? saved : null;
			if (old && today - old.until < FRESH_MS) return old;
			const from = old ? C.addDays(new Date(old.until), 0) : C.firstDay(today, WEEKS);
			const days = {};
			if (old) for (const key of Object.keys(old.days)) if (key >= first && key < C.dayKey(from)) days[key] = old.days[key];
			try {
				await eachTime(SOURCES[name], id, Math.floor(from / 1000), Math.ceil(today / 1000), wanted, (times, percent) => {
					for (const time of times) {
						const key = C.dayKey(new Date(time * 1000));
						days[key] = (days[key] || 0) + 1;
					}
					if (wanted()) onPart(name, days, percent);
				});
			} catch (e) {
				if (name === 'plays' && /HTTP 401/.test(e.message)) continue;
				throw e;
			}
			if (!wanted()) return null;
			const now = {id, source: name, until: today.getTime(), days};
			await storage.updateLocal(D.KEYS.activity, null, list => [now, ...[].concat(list || []).filter(s => s.id !== id)].slice(0, KEPT));
			return now;
		}
	}

	const longDate = date => date.toLocaleDateString(undefined, {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'});
	const monthName = date => date.toLocaleDateString(undefined, {month: 'short'});
	const weekdays = [0, 2, 4].map(row => [row, new Date(2024, 0, 1 + row).toLocaleDateString(undefined, {weekday: 'short'})]);
	const countText = (n, source) => t(`act.${n === 1 ? 'one' : 'many'}.${source}`, {n: U.formatNumber(n)});

	const facts = (sum, source) => [
		[t('act.days'), U.formatNumber(sum.days)],
		[t('act.total.' + source), U.formatNumber(sum.plays)],
		[t('act.streak'), t(sum.streak === 1 ? 'act.day' : 'act.nDays', {n: sum.streak})],
		[t('act.busiest'), sum.busiest ? `${U.formatNumber(sum.busiest.n)} · ${sum.busiest.date.toLocaleDateString(undefined, {day: 'numeric', month: 'short'})}` : '–'],
	];

	function squares({cells, months}, source) {
		const tip = h('div', {class: 'blp-tip', hidden: true}, h('div', {class: 'blp-tip-title'}), h('div', {class: 'blp-tip-row'}));
		const all = cells.map(c => h('i', {class: 'blp-day', 'data-level': '0', style: {gridColumn: c.column + 2, gridRow: c.row + 2}}));
		const grid = h(
			'div',
			{class: 'blp-days', tabindex: '0', role: 'group', 'aria-label': t('act.title')},
			months.map(m => h('span', {style: {gridColumn: `${m.column + 2} / span 3`, gridRow: 1}}, monthName(m.date))),
			weekdays.map(([row, name]) => h('span', {class: 'blp-weekday', style: {gridColumn: 1, gridRow: row + 2}}, name)),
			all
		);
		const wrap = h('div', {class: 'blp-days-scroll'}, grid);
		const outer = h('div', {class: 'blp-days-box'}, wrap, tip);

		let at = -1;
		function select(i) {
			if (at >= 0) all[at].classList.remove('blp-on');
			at = i;
			tip.hidden = i < 0;
			if (i < 0) return;
			const c = cells[i];
			all[i].classList.add('blp-on');
			tip.firstChild.textContent = countText(c.n, source);
			tip.lastChild.textContent = longDate(c.date);
			const [o, d] = [outer.getBoundingClientRect(), all[i].getBoundingClientRect()];
			tip.style.left = U.clamp(d.left - o.left + d.width / 2 - tip.offsetWidth / 2, 0, o.width - tip.offsetWidth) + 'px';
			tip.style.top = d.top - o.top - tip.offsetHeight - 6 + 'px';
		}
		grid.addEventListener('pointermove', e => select(all.indexOf(e.target)));
		grid.addEventListener('pointerleave', () => select(-1));
		grid.addEventListener('blur', () => select(-1));
		grid.addEventListener('keydown', e => {
			const step = {ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1}[e.key];
			if (!step) return;
			e.preventDefault();
			const next = at < 0 ? all.length - 1 : at + step;
			if (next < 0 || next >= all.length) return;
			all[next].scrollIntoView({block: 'nearest', inline: 'nearest'});
			select(next);
		});
		requestAnimationFrame(() => (wrap.scrollLeft = wrap.scrollWidth));
		function update(newCells, newSource) {
			[cells, source] = [newCells, newSource];
			all.forEach((el, i) => (el.dataset.level = cells[i].level));
			select(at);
		}
		return {el: outer, update};
	}

	async function draw(player, {cells, months}, source) {
		const [SIZE, GAP, LEFT, TOP] = [17, 4, 92, 208];
		const [W, H] = [LEFT + WEEKS * (SIZE + GAP) + 44, 516];
		const sum = C.summary(cells);
		const {canvas, x} = create(W, H, t('act.alt', {name: player.name, days: sum.days, plays: countText(sum.plays, source)}));
		x.fillStyle = INK.bg;
		x.fillRect(0, 0, W, H);
		x.fillStyle = INK.brand;
		x.fillRect(0, 0, W, 8);
		image(x, await picture(player.avatar), 48, 42, 96, 48, player.name[0].toUpperCase());
		text(x, player.name, 168, 86, {size: 42, weight: 700, width: 700});
		const month = date => date.toLocaleDateString(undefined, {month: 'long', year: 'numeric'});
		text(x, t('act.span', {from: month(cells[0].date), to: month(cells[cells.length - 1].date)}), 168, 124, {size: 24, color: INK.muted});
		brand(x, W - 48, 86);

		const at = (column, row) => [LEFT + column * (SIZE + GAP), TOP + row * (SIZE + GAP)];
		for (const m of months) text(x, monthName(m.date), at(m.column, 0)[0], TOP - 12, {size: 17, color: INK.muted});
		for (const [row, name] of weekdays) text(x, name, LEFT - 12, at(0, row)[1] + 14, {size: 16, color: INK.muted, align: 'right'});
		for (const c of cells) box(x, ...at(c.column, c.row), SIZE, SIZE, 4, SHADES[c.level]);

		const tiles = facts(sum, source);
		const width = (W - 96 - 20 * (tiles.length - 1)) / tiles.length;
		tiles.forEach(([label, value], i) => {
			const left = 48 + i * (width + 20);
			box(x, left, 380, width, 100, 14, INK.panel);
			text(x, label, left + 20, 412, {size: 19, color: INK.muted, width: width - 40});
			text(x, value, left + 20, 458, {size: 34, weight: 700, width: width - 40});
		});
		return canvas;
	}

	function share(player, grid, source) {
		const body = T.openPanel('activity', t('act.title'));
		T.show(body, t('common.loading'), async () => {
			const canvas = await draw(player, grid, source);
			return [canvas, BLP.card.buttons(canvas, `BeatLeader activity - ${player.name}`)];
		});
	}

	let shown = null;

	function place() {
		const after = document.getElementById('blp-goals') || document.querySelector(PROFILE_SELECTOR);
		if (shown.card && after && shown.card.previousElementSibling !== after) after.after(shown.card);
	}

	function drop() {
		const el = document.getElementById(CARD_ID);
		if (el) el.remove();
		shown = null;
	}

	async function privateNote(player) {
		const me = await T.me();
		return h('p', {class: 'blp-muted blp-act-note'}, t(me && String(me.id) === String(player.id) ? 'act.note' : 'act.notePrivate', {name: player.name}));
	}

	async function fill(player, card, button, wanted) {
		const today = new Date();
		const gridOf = days => C.grid(days, today, WEEKS);
		const view = squares(gridOf({}), 'plays');
		const foot = h('div', {class: 'blp-act-foot', role: 'status'}, t('common.loading'));
		card.append(view.el, foot);
		try {
			const known = await load(String(player.id), today, wanted, (source, days, percent) => {
				view.update(gridOf(days).cells, source);
				if (percent < 100) foot.textContent = t('act.loading', {n: percent});
			});
			if (!known) return;
			const {source, days} = known;
			const grid = gridOf(days);
			const note = source === 'bests' ? await privateNote(player) : '';
			view.update(grid.cells, source);
			foot.replaceChildren(
				...facts(C.summary(grid.cells), source).map(([label, value]) => h('span', null, h('b', null, value), ' ', label)),
				h('span', {class: 'blp-act-key', 'aria-hidden': 'true'}, t('act.less'), SHADES.map((_, level) => h('i', {class: 'blp-day', 'data-level': String(level)})), t('act.more'))
			);
			button.addEventListener('click', () => share(player, grid, source));
			button.hidden = false;
			card.append(note);
		} catch (e) {
			BLP.log.warn('activity', e);
			view.el.remove();
			foot.textContent = t('site.loadFailed');
		}
	}

	async function inline(page) {
		if (page.type !== 'profile') return drop();
		if (shown && shown.playerId === page.playerId) return place();
		drop();
		const mine = (shown = {playerId: page.playerId, card: null});
		const wanted = () => shown === mine;
		await U.sleep(SETTLE_MS);
		const player = wanted() && (await T.player(page.playerId));
		if (!player || !wanted()) return;
		const button = h('button', {class: 'blp-btn', type: 'button', hidden: true}, t('act.share'));
		mine.card = h('section', {id: CARD_ID, class: 'blp-card', 'data-blp-ui': '', 'aria-label': t('act.title')}, h('div', {class: 'blp-card-head'}, h('strong', null, t('act.title')), button));
		place();
		fill(player, mine.card, button, wanted);
	}

	T.register({id: 'activity', inline});
})();
