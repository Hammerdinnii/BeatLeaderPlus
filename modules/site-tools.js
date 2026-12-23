(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || BLP.siteTools) return;
	const {utils: U, storage, defaults: D, ranked} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const PANEL_ID = 'blp-tool';
	const MAPS_TTL = 24 * 3600 * 1000;
	const SCORES_TTL = 5 * 60 * 1000;
	const PARALLEL = 4;
	const SCORE_PAGE = 100;

	const site = () => BLP.state.settings.site;
	const get = path => BLP.send('fetchJson', {url: U.API_BASE + path});

	async function getOwn(path) {
		for (let tries = 1; ; tries++) {
			const res = await fetch(U.API_BASE + path, {credentials: 'include'});
			if (res.ok) return res.json();
			if (res.status !== 429 || tries === 4) throw new Error('HTTP ' + res.status + ' for ' + path);
			await U.sleep(5000);
		}
	}

	async function eachPage(from, to, job) {
		let next = from;
		await Promise.all(
			Array.from({length: PARALLEL}, async () => {
				while (next <= to) await job(next++);
			})
		);
	}

	async function player(id) {
		const p = await get('/player/' + encodeURIComponent(id)).catch(() => null);
		return p && p.id !== undefined && p.name ? p : null;
	}

	let signedIn = null;

	function signedInPlayer() {
		signedIn =
			signedIn ||
			fetch(U.API_BASE + '/user', {credentials: 'include'})
				.then(res => (res.ok ? res.json() : null))
				.then(user => (user && user.player && user.player.id ? String(user.player.id) : null))
				.catch(() => null);
		return signedIn;
	}

	async function me() {
		const id = String(site().myPlayerId || '').trim() || (await signedInPlayer());
		return id ? player(id) : null;
	}

	async function ownProfile(id) {
		const user = await me();
		if (!user || String(user.id) === id) return user;
		const owner = await player(id);
		return owner && String(owner.id) === String(user.id) ? user : null;
	}

	const scoreCache = new Map();

	function keep(key, load) {
		const cached = scoreCache.get(key);
		if (cached && Date.now() - cached.time < SCORES_TTL) return cached.promise;
		const promise = load();
		scoreCache.set(key, {time: Date.now(), promise});
		promise.catch(() => scoreCache.delete(key));
		return promise;
	}

	async function allPages(load, onProgress = () => {}) {
		const pages = [];
		let done = 0;
		const add = async page => {
			const part = await load(page);
			pages[page - 1] = part.items;
			onProgress(++done / Math.max(1, part.pages));
			return part.pages;
		};
		await eachPage(2, await add(1), add);
		return pages.flat();
	}

	const scoresOf = (playerId, type, onProgress) =>
		keep(`${type} ${playerId}`, () =>
			allPages(async page => {
				const {metadata, data} = await get(`/player/${encodeURIComponent(playerId)}/scores/compact?type=${type}&sortBy=${type === 'ranked' ? 'pp' : 'date'}&order=desc&count=${SCORE_PAGE}&page=${page}`);
				return {pages: Math.ceil(metadata.total / SCORE_PAGE), items: data.map(({score, leaderboard}) => ({id: leaderboard.id, acc: score.accuracy, pp: score.pp, mods: score.modifiers || '', score: score.modifiedScore, time: score.epochTime}))};
			}, onProgress)
		);

	const rankedScores = playerId => scoresOf(playerId, 'ranked').then(scores => scores.sort((a, b) => b.pp - a.pp));

	const allScores = (playerId, onProgress) => scoresOf(playerId, 'all', onProgress);

	const playedMaps = (playerId, onProgress) =>
		keep(`maps ${playerId}`, () =>
			allPages(async page => {
				const {pages, scores} = await BLP.send('playedMaps', {playerId, page});
				return {pages, items: scores};
			}, onProgress)
		);

	let mapsPromise = null;

	function rankedMaps(onProgress = () => {}) {
		mapsPromise =
			mapsPromise ||
			(async () => {
				const saved = await storage.getLocal(D.KEYS.rankedMaps, null);
				if (saved && Date.now() - saved.time < MAPS_TTL) return saved.maps;
				const pages = [];
				const load = async page => {
					const res = await BLP.send('rankedMaps', {page});
					pages[page - 1] = res.maps;
					onProgress(pages.filter(Boolean).length / res.pages);
					return res.pages;
				};
				await eachPage(2, await load(1), load);
				const maps = pages.flat();
				await storage.setLocal(D.KEYS.rankedMaps, {time: Date.now(), maps});
				return maps;
			})().then(maps => new Map(maps.map(m => [m.id, m])));
		mapsPromise.catch(() => (mapsPromise = null));
		return mapsPromise;
	}

	async function mapsRankedSince(since) {
		const first = await BLP.send('rankedMaps', {page: 1, since});
		const pages = [first.maps];
		await eachPage(2, first.pages, async page => (pages[page - 1] = (await BLP.send('rankedMaps', {page, since})).maps));
		return pages.flat();
	}

	function go(path) {
		history.pushState({}, '', path);
		window.dispatchEvent(new PopStateEvent('popstate', {state: {}}));
	}

	const pageLink = (path, attributes, content, onGo = () => {}) =>
		h(
			'a',
			Object.assign({}, attributes, {
				href: path,
				onclick: e => {
					if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
					e.preventDefault();
					go(path);
					onGo();
				},
			}),
			content
		);

	let current = null;

	function closePanel() {
		if (current) current.el.remove();
		current = null;
	}

	function openPanel(id, title) {
		closePanel();
		if (BLP.profileStats) BLP.profileStats.close();
		const body = h('div', {class: 'blp-drawer-body'});
		const el = h(
			'aside',
			{id: PANEL_ID, class: 'blp-drawer blp-tool', 'data-blp-ui': '', role: 'dialog', 'aria-label': title},
			h('div', {class: 'blp-drawer-head'}, h('strong', null, title), h('button', {class: 'blp-btn blp-icon-btn', type: 'button', title: t('common.close'), 'aria-label': t('common.close'), onclick: closePanel}, '✕')),
			body
		);
		el.addEventListener('keydown', e => e.key === 'Escape' && closePanel());
		document.body.appendChild(el);
		current = {id, el, body};
		requestAnimationFrame(() => el.classList.add('blp-open'));
		return body;
	}

	const latest = new WeakMap();
	async function show(body, message, work) {
		const turn = {};
		latest.set(body, turn);
		const note = h('p', {class: 'blp-muted', role: 'status'}, message);
		body.replaceChildren(note);
		let content;
		try {
			content = await work(text => (note.textContent = text));
		} catch (e) {
			BLP.log.warn('site tool failed', e);
			content = h('p', {class: 'blp-muted', role: 'alert'}, t('site.loadFailed'));
		}
		if (latest.get(body) === turn) body.replaceChildren(...[content].flat(Infinity).filter(Boolean));
	}

	const avatar = p => h('img', {class: 'blp-stats-avatar', src: p.avatar || '', alt: '', loading: 'lazy'});

	function playerPicker(label, onPick) {
		const results = h('div', {class: 'blp-pick-list'});
		const input = h('input', {class: 'blp-input', type: 'text', placeholder: t('tool.playerHint'), 'aria-label': label});
		const form = h('form', {class: 'blp-form'}, input, h('button', {class: 'blp-btn', type: 'submit'}, t('tool.find')));
		form.addEventListener('submit', e => {
			e.preventDefault();
			const text = input.value.trim();
			if (!text) return;
			show(results, t('common.loading'), async () => {
				const link = text.match(/\/u\/([^/?#]+)/);
				const exact = link || /^\d+$/.test(text) ? await player(link ? decodeURIComponent(link[1]) : text) : null;
				const found = exact ? [exact] : ((await get(`/players?search=${encodeURIComponent(text)}&sortBy=pp&order=desc&page=1&count=5`)).data || []);
				if (!found.length) return h('p', {class: 'blp-muted'}, t('tool.nobody'));
				return found.map(p => h('button', {class: 'blp-pick', type: 'button', onclick: () => onPick(p)}, avatar(p), h('span', null, p.name), h('small', {class: 'blp-muted'}, `#${U.formatNumber(p.rank)} · ${U.formatNumber(p.pp)} pp`)));
			});
		});
		return h('div', {class: 'blp-picker'}, h('p', null, label), form, results);
	}

	function askWhoIAm(done) {
		return playerPicker(t('tool.whoAreYou'), async p => {
			await storage.patchSettings({site: {myPlayerId: String(p.id)}});
			BLP.state.settings.site.myPlayerId = String(p.id);
			done();
		});
	}

	function choice(label, options, value, onChange) {
		const buttons = options.map(([v, text, title]) => h('button', {type: 'button', class: 'blp-seg-btn', title: title || '', onclick: () => pick(v)}, text));
		const mark = () =>
			buttons.forEach((b, i) => {
				const on = options[i][0] === value;
				b.classList.toggle('blp-on', on);
				b.setAttribute('aria-pressed', String(on));
			});
		function pick(v) {
			if (v === value) return;
			value = v;
			mark();
			onChange(v);
		}
		mark();
		return h('div', {class: 'blp-seg', role: 'group', 'aria-label': label}, buttons);
	}

	const percent = (acc, digits = 2) => (acc * 100).toFixed(digits) + '%';
	const signed = (v, digits = 1) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(digits);

	const mapLink = map => h('a', {href: '/leaderboard/global/' + encodeURIComponent(map.id), target: '_blank', rel: 'noopener'}, map.name);

	const mapCell = map =>
		h('th', {scope: 'row', class: 'blp-map'}, h('img', {src: map.cover, alt: '', loading: 'lazy', onerror: e => (e.target.style.visibility = 'hidden')}), h('span', null, mapLink(map), h('small', {class: 'blp-muted'}, `${ranked.diffLabel(map)} · ${map.unranked ? t('tool.unranked') : map.rating.stars.toFixed(2) + '★'}`)));

	function mapTable(columns, rows) {
		return h(
			'table',
			{class: 'blp-cmp-table blp-maps'},
			h('thead', null, h('tr', null, h('th', {scope: 'col'}, t('site.st.map')), columns.map(([label, title]) => h('th', {scope: 'col', title: title || ''}, label)))),
			h('tbody', null, rows.map(r => h('tr', null, mapCell(r.map), r.cells.map(c => h('td', null, c)))))
		);
	}

	function playlistCover(text) {
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const x = c.getContext('2d');
		x.fillStyle = '#14141c';
		x.fillRect(0, 0, 256, 256);
		x.fillStyle = '#ff3d9a';
		x.fillRect(0, 226, 256, 30);
		x.fillStyle = '#ffffff';
		x.textAlign = 'center';
		x.font = '800 92px system-ui, sans-serif';
		x.fillText('BL+', 128, 125);
		x.font = '600 30px system-ui, sans-serif';
		x.fillText(text, 128, 185, 236);
		return c.toDataURL('image/png').replace(/^data:image\/png;/, '');
	}

	function savePlaylist({title, short, description, maps}) {
		const list = ranked.playlist({title, author: 'BeatLeaderPlus', description, image: playlistCover(short), maps});
		U.downloadBlob(new Blob([JSON.stringify(list)], {type: 'application/json'}), U.sanitizeFilename(title) + '.bplist');
		BLP.site.toast(t('tool.playlistSaved', {n: maps.length}), 'success');
	}

	const playlistButton = (count, onclick) => h('button', {class: 'blp-btn', type: 'button', disabled: !count, title: t('tool.playlistHint'), onclick}, t('tool.playlist', {n: count}));

	const tools = [];
	const isOn = tool => (tool.enabled ? tool.enabled(site()) : site()[tool.id]);

	BLP.siteTools = {
		register: tool => tools.push(tool),
		chips: page =>
			tools
				.filter(tool => tool.chip && isOn(tool))
				.map(tool => ({id: tool.id, label: tool.chip(page), open: () => tool.open(page)}))
				.filter(c => c.label),
		toggle(id, page) {
			const tool = tools.find(tl => tl.id === id);
			if (current && current.id === id) closePanel();
			else if (tool && isOn(tool)) tool.open(page);
		},
		updateInline(page) {
			for (const tool of tools) if (tool.inline) tool.inline(isOn(tool) ? page : {type: 'off'});
		},
		get,
		getOwn,
		eachPage,
		me,
		ownProfile,
		player,
		signedInPlayer,
		rankedScores,
		allScores,
		playedMaps,
		rankedMaps,
		mapsRankedSince,
		pageLink,
		go,
		openPanel,
		closePanel,
		show,
		askWhoIAm,
		playerPicker,
		avatar,
		choice,
		percent,
		signed,
		mapTable,
		savePlaylist,
		playlistButton,
	};
})();
