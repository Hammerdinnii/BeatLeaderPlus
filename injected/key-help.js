(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || !R.register) return;
	const U = window.BLP.utils;
	const h = U.h;
	const t = (k, v) => R.t(k, v);

	const CLASS = 'blp-r-keys';
	const SECTIONS = {
		playback: ['frameBack', 'frameForward', 'reverse', 'nextMistake', 'prevMistake', 'loopCycle', 'loopClear', 'addBookmark', 'nextBookmark', 'screenshot', 'recordClip', 'copyLink'],
		view: ['togglePanel', 'cleanScreen', 'toggleStats', 'liveRank', 'toggleHeat', 'toggleOverlays', 'cycleCamera', 'pathPlay', 'pathRecord', 'pathKeyframe'],
	};
	const SYMBOLS = {ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓'};

	let watched = null;

	const keysOf = combo => U.normalizeHotkey(combo).split('+').flatMap((key, i) => [i ? ' + ' : '', h('kbd', null, SYMBOLS[key] || key)]);

	function section(id) {
		const {bindings} = R.settings.hotkeys;
		const rows = SECTIONS[id].map(action => [bindings[action], t('hk.' + action)]);
		if (id === 'view') rows.push(...(R.settings.camera.presets || []).map(p => [p.hotkey, t('r.keys.preset', {name: p.name})]));
		const table = h('tbody', null, rows.filter(([combo]) => combo).map(([combo, text]) => h('tr', null, h('td', {class: 'hotkey-keys'}, keysOf(combo)), h('td', {class: 'hotkey-action'}, text))));
		return table.children.length ? h('div', {class: 'hotkey-help-section ' + CLASS}, h('h2', null, t('r.keys.' + id)), h('table', {class: 'hotkey-help-table'}, table)) : null;
	}

	function draw() {
		document.querySelectorAll('.' + CLASS).forEach(el => el.remove());
		const list = watched && watched.querySelector('.hotkey-help-sections');
		if (!list || watched.classList.contains('hidden') || !R.active() || !R.settings.hotkeys.enabled) return;
		list.append(...Object.keys(SECTIONS).map(section).filter(Boolean));
	}

	function watch() {
		const page = document.querySelector('.hotkey-help-overlay');
		if (!page || page === watched) return;
		watched = page;
		let open = !page.classList.contains('hidden');
		new MutationObserver(() => {
			const now = !page.classList.contains('hidden');
			if (now === open) return;
			open = now;
			setTimeout(draw, 0);
		}).observe(page, {attributes: true, attributeFilter: ['class']});
		draw();
	}

	R.register({
		name: 'keyHelp',
		init: watch,
		maintain: watch,
		onSettings: draw,
	});
})();
