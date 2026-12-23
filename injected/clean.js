(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || !R.register) return;
	const U = window.BLP.utils;
	const t = (k, v) => R.t(k, v);

	const HINT_MS = 2500;
	const HINT_ID = 'blp-r-clean-hint';

	let on = false;
	let hadOverlays = true;
	let hintTimer = 0;

	function hint(show) {
		clearTimeout(hintTimer);
		const old = document.getElementById(HINT_ID);
		if (old) old.remove();
		if (!show) return;
		const key = R.settings.hotkeys.enabled && R.settings.hotkeys.bindings.cleanScreen;
		const el = U.h('div', {id: HINT_ID, role: 'status'}, key ? t('r.cleanOn', {key}) : t('r.cleanOnEsc'));
		document.body.appendChild(el);
		hintTimer = setTimeout(() => el.remove(), HINT_MS);
	}

	function set(next) {
		if (next === on) return;
		on = next;
		document.documentElement.classList.toggle('blp-r-clean', on);
		if (on) hadOverlays = !R.overlaysHidden;
		R.setOverlaysHidden(on || !hadOverlays);
		hint(on);
	}

	const toggle = () => {
		set(!on);
		return on;
	};

	window.addEventListener(
		'keydown',
		e => {
			if (!on || e.key !== 'Escape') return;
			e.preventDefault();
			e.stopImmediatePropagation();
			set(false);
		},
		true
	);
	window.addEventListener('message', e => {
		if (on && e.source === window.parent && e.data && e.data.protocol === 'bsr-overlay' && /^(close|collapse)$/.test(e.data.type)) set(false);
	});

	R.register({
		name: 'clean',
		init() {
			R.addHotkey('cleanScreen', toggle);
			R.onCommand('cleanScreen', toggle);
			R.ui.addMenuItem({id: 'blpCleanScreen', order: 25, icon: 'fas fa-eye-slash', label: () => t('r.menuClean'), onClick: () => set(true)});
		},
		onSettings() {
			if (!R.active()) set(false);
		},
	});
})();
