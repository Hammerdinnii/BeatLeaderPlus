(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || BLP.hotkeys) return;
	const {utils: U, defaults: D} = BLP;
	const ACTIONS = [...D.GLOBAL_HOTKEY_ACTIONS, ...D.SITE_HOTKEY_ACTIONS];

	let actions = {};
	let installed = false;

	function onKeyDown(e) {
		const settings = BLP.state.settings;
		if (!settings || !settings.general.enabled || !settings.hotkeys.enabled) return;
		if (e.repeat || U.isTypingTarget(e.target) || U.isModifierEvent(e)) return;
		const bindings = settings.hotkeys.bindings || {};
		for (const action of ACTIONS) {
			if (!actions[action] || !U.hotkeyMatches(e, bindings[action])) continue;
			e.preventDefault();
			e.stopImmediatePropagation();
			BLP.log.debug('hotkey', action);
			try {
				actions[action](e);
			} catch (err) {
				BLP.log.error('hotkey action failed', action, err);
			}
			return;
		}
	}

	BLP.hotkeys = {
		init(actionMap) {
			actions = Object.assign({}, actions, actionMap);
			if (!installed) {
				window.addEventListener('keydown', onKeyDown, true);
				installed = true;
			}
		},
		findAction(combo, bindings) {
			const target = U.normalizeHotkey(combo);
			return Object.keys(bindings || {}).find(k => U.normalizeHotkey(bindings[k]) === target) || null;
		},
	};
})();
