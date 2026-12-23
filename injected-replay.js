(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || !R.boot) {
		console.error('[BLP] replay runtime missing – was injected/core.js blocked?');
		return;
	}

	R.addHotkey('togglePanel', () => R.ui && R.ui.toggleSettings());
	R.onCommand('togglePanel', () => R.ui && R.ui.openSettings());
	R.on('ready', () => {
		if (new URLSearchParams(location.search).get('blpPanel') === '1') setTimeout(() => R.ui.openSettings(), 500);
	});

	R.boot().catch(err => console.error('[BLP] replay runtime failed to start', err));
})();
