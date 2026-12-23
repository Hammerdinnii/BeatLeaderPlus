(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || !R.viewer || R.ui) return;
	const U = window.BLP.utils;
	const h = U.h;
	const t = (k, v) => R.t(k, v);

	const ui = (R.ui = {h});
	const bsr = () => R.viewer.bsr;

	const ICON_NAMES = {
		backward: 'blp-rewind',
		camera: 'camera-retro',
		download: 'file-export',
		upload: 'file-import',
		'floppy-disk': 'blp-save',
		'layer-group': 'blp-layers',
		list: 'list-ul',
		'ranking-star': 'trophy',
		route: 'blp-route',
		shuffle: 'blp-shuffle',
		stop: 'blp-stop',
		trash: 'trash-can',
		'triangle-exclamation': 'blp-warning',
	};
	const EXTRA_ICONS = {
		'blp-rewind': '<path fill="currentColor" d="M11.5 5v14l-9-7zM21 5v14l-9-7z"/>',
		'blp-save': '<path fill="currentColor" fill-rule="evenodd" d="M4 4h12l4 4v12H4zM7 6v4h8V6zM12 12.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>',
		'blp-layers': '<path fill="currentColor" d="M12 3l10 5-10 5L2 8z"/><path fill="none" stroke="currentColor" stroke-width="2" d="M2 12.5l10 5 10-5M2 16.5l10 5 10-5"/>',
		'blp-route': '<path fill="none" stroke="currentColor" stroke-width="2" d="M6 18c9 0 3-12 12-12"/><circle fill="currentColor" cx="5" cy="18" r="3"/><circle fill="currentColor" cx="19" cy="6" r="3"/>',
		'blp-shuffle': '<path fill="none" stroke="currentColor" stroke-width="2" d="M2 7h4l9 10h4M2 17h4l3-3.3M12 10.3L15 7h4"/><path fill="currentColor" d="M18 3l5 4-5 4zM18 13l5 4-5 4z"/>',
		'blp-stop': '<path fill="currentColor" d="M6 6h12v12H6z"/>',
		'blp-warning': '<path fill="currentColor" fill-rule="evenodd" d="M12 3l10 18H2zM11 9.5h2V15h-2zM11 16.5h2v2h-2z"/>',
	};

	ui.iconName = function (fa) {
		const name = (/fa-([a-z-]+)\s*$/.exec(fa) || [])[1] || fa;
		return ICON_NAMES[name] || name;
	};

	function icon(fa) {
		const box = document.createElement('span');
		box.className = 'blp-n-icon';
		const markup = bsr().ui.icons[ui.iconName(fa)] || '';
		box.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${markup}</svg>`;
		return box.firstChild;
	}

	ui.toast = (text, kind = 'info') => bsr().ui.notify(text, kind === 'error' ? 'blp-warning' : 'info-circle');

	const label = text => h('span', {class: 'rowLabel'}, text);

	ui.header = text => h('h3', null, text);
	ui.hint = text => h('p', {class: 'hint'}, text);
	ui.row = (...children) => h('div', {class: 'buttonRow blp-n-row'}, ...children);

	ui.toggle = (text, checked, onChange, title) =>
		h(
			'div',
			{class: 'row', title: title || ''},
			label(text),
			h('label', {class: 'switch'}, h('input', {type: 'checkbox', 'aria-label': text, checked: !!checked, onchange: e => onChange(e.target.checked)}), h('span', {class: 'slider'}))
		);

	ui.range = function (text, opts, onInput, title) {
		const fmt = opts.format || (v => U.round(v, 2) + (opts.unit || ''));
		const value = h('output', {class: 'rowValue'}, fmt(opts.value));
		const fill = v => (((v - opts.min) / (opts.max - opts.min || 1)) * 100).toFixed(2) + '%';
		const input = h('input', {
			class: 'settingRange',
			type: 'range',
			'aria-label': text || title || '',
			min: opts.min,
			max: opts.max,
			step: opts.step,
			value: opts.value,
			oninput: e => {
				const v = Number(e.target.value);
				value.textContent = fmt(v);
				input.style.setProperty('--fill', fill(v));
				onInput(v);
			},
		});
		input.style.setProperty('--fill', fill(opts.value));
		return h('div', {class: 'row range', title: title || ''}, text ? label(text) : null, input, value);
	};

	ui.color = (text, current, onInput, title) =>
		h(
			'div',
			{class: 'row', title: title || ''},
			label(text),
			h('input', {type: 'color', 'aria-label': text, value: U.isHexColor(current) ? current.slice(0, 7) : '#ffffff', oninput: e => onInput(e.target.value)})
		);

	ui.select = function (text, options, current, onChange, title) {
		const sel = h('select', {class: 'settingSelect', 'aria-label': text || title || '', onchange: e => onChange(e.target.value)}, options.map(o => h('option', {value: o.value}, o.label)));
		sel.value = current;
		return text ? h('div', {class: 'row', title: title || ''}, label(text), sel) : sel;
	};

	ui.button = (text, onClick, opts = {}) =>
		h(
			'button',
			{
				type: 'button',
				class: 'settingButton' + (opts.active ? ' primary' : '') + (opts.className ? ' ' + opts.className : ''),
				title: opts.title || '',
				'aria-label': !text && opts.title ? opts.title : null,
				disabled: !!opts.disabled,
				onclick: onClick,
			},
			opts.icon ? icon(opts.icon) : null,
			text || null
		);

	ui.input = (value, opts = {}) =>
		h('input', {
			type: 'text',
			class: 'settingField blp-n-field',
			value: value || '',
			placeholder: opts.placeholder || '',
			onkeydown: e => e.stopPropagation(),
			onchange: e => opts.onChange && opts.onChange(e.target.value),
		});

	const PAGES = ['camera', 'playback', 'display', 'sound', 'share'];
	const SECTION_PAGES = {playback: 'playback', timeline: 'playback', audio: 'sound', export: 'share'};
	const sections = [];
	const tab = {button: null, pane: null, page: 'camera', wanted: false};

	function addSection(section, page) {
		if (sections.some(s => s.id === section.id && s.page === page)) return;
		sections.push(Object.assign({page}, section));
		sections.sort((a, b) => (a.order || 0) - (b.order || 0));
		ui.refresh();
	}
	ui.addSettingsSection = section => addSection(section, SECTION_PAGES[section.id] || 'display');
	ui.addCameraSection = section => addSection(section, 'camera');

	const container = () => document.getElementById('settingsContainer');
	const panelOpen = () => !!container() && container().classList.contains('settingsActive');
	const tabHost = () => container() && container().querySelector('.tab-container');
	const tabOpen = () => panelOpen() && !!tabHost() && tabHost().classList.contains('blp-n-open');

	function installTab() {
		if (tab.button && tab.button.isConnected && tab.pane.isConnected) return true;
		const nav = tabHost() && tabHost().querySelector('.tab-buttons');
		const content = tabHost() && tabHost().querySelector('.tab-content');
		if (!nav || !content) return false;
		tab.button = h(
			'button',
			{id: 'blpSettingsTab', type: 'button', class: 'tab-button', title: 'BeatLeaderPlus', onclick: () => showTab(true)},
			icon('fas fa-plus'),
			h('span', null, t('r.tab'))
		);
		tab.pane = h('section', {id: 'blpPane', class: 'tab-pane'});
		tab.pane.addEventListener('pointerdown', () => (pressed = true));
		tab.pane.addEventListener('focusout', () => refreshPending && ui.refresh(false));
		nav.insertBefore(tab.button, nav.firstChild);
		content.appendChild(tab.pane);
		nav.addEventListener('click', e => {
			const other = e.target.closest('.tab-button');
			if (other && other !== tab.button) showTab(false);
		});
		new MutationObserver(list => {
			if (list.some(m => m.target !== tab.button && m.target.classList.contains('active') && !/\bactive\b/.test(m.oldValue || ''))) showTab(false);
		}).observe(nav, {subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true});
		return true;
	}

	function showTab(on) {
		tabHost().classList.toggle('blp-n-open', on);
		tab.button.classList.toggle('active', on);
		tab.pane.classList.toggle('active', on);
		if (on) {
			tab.pane.parentElement.scrollTop = 0;
			renderPane();
		}
	}

	function renderPane() {
		const pane = tab.pane;
		if (!pane) return;
		const scroll = pane.parentElement.scrollTop;
		pane.textContent = '';
		pane.appendChild(
			h(
				'div',
				{class: 'segmented subTabs', role: 'tablist', 'aria-label': 'BeatLeaderPlus'},
				PAGES.map(page =>
					h(
						'button',
						{
							type: 'button',
							role: 'tab',
							'aria-selected': String(tab.page === page),
							class: tab.page === page ? 'active' : '',
							onclick: () => {
								tab.page = page;
								pane.parentElement.scrollTop = 0;
								ui.refresh(true);
							},
						},
						t('r.page.' + page)
					)
				)
			)
		);
		for (const section of sections.filter(s => s.page === tab.page)) {
			const body = h('div', {id: 'blp-sec-' + section.id});
			if (section.title) body.appendChild(ui.header(section.title()));
			try {
				section.render(body);
			} catch (e) {
				R.log.error('settings section failed', section.id, e);
				body.appendChild(ui.hint(String(e.message || e)));
			}
			pane.appendChild(body);
		}
		pane.appendChild(ui.row(ui.button(t('r.allOptions'), () => R.request('openOptions', {section: 'camera'}).catch(() => {}))));
		pane.parentElement.scrollTop = scroll;
	}

	function onPanel() {
		if (!panelOpen()) return;
		panelReady = true;
		installOfficialRows();
		if (!installTab()) return;
		if (tab.wanted) {
			tab.wanted = false;
			showTab(true);
			const el = tab.section && document.getElementById('blp-sec-' + tab.section);
			if (el) el.scrollIntoView({block: 'start'});
		} else if (tabOpen()) renderPane();
	}

	ui.openSettings = function (sectionId) {
		const section = sections.find(s => s.id === sectionId);
		if (section) tab.page = section.page;
		tab.section = section ? section.id : null;
		tab.wanted = true;
		if (panelOpen()) onPanel();
		else bsr().ui.toggleSettings(true);
		return true;
	};
	ui.openCameraTab = () => ui.openSettings('quick');
	ui.toggleSettings = () => (tabOpen() ? bsr().ui.toggleSettings(false) : ui.openSettings());

	const officialRows = [];
	let panelReady = false;

	ui.addOfficialRow = function (row) {
		officialRows.push(row);
		installOfficialRows();
	};

	function installOfficialRows() {
		if (!panelReady) return;
		for (const row of officialRows) {
			let el = document.getElementById(row.id);
			const above = R.active() && row.after();
			if (!above) {
				if (el) el.remove();
				continue;
			}
			if (!el) el = Object.assign(row.render(), {id: row.id});
			if (above.nextElementSibling !== el) above.after(el);
			row.update(el);
		}
	}

	const menuItems = [];

	ui.addMenuItem = function (item) {
		if (menuItems.some(m => m.id === item.id)) return;
		menuItems.push(item);
		menuItems.sort((a, b) => (a.order || 0) - (b.order || 0));
		installMenuItems();
	};

	function installMenuItems() {
		const menu = document.querySelector('#ctxMenu .panel-menu');
		if (!menu) return;
		for (const item of menuItems) {
			let el = document.getElementById(item.id);
			if (!el) {
				const run = () => {
					bsr().ui.menuOpen = false;
					bsr().ui.emitPanels();
					item.onClick();
				};
				el = h(
					'div',
					{id: item.id, class: 'menuitem', role: 'menuitem', tabindex: '0', onclick: run, onkeydown: e => e.key === 'Enter' && run()},
					h('span', {class: 'menuitem-icon'}, icon(item.icon)),
					h('span', {class: 'menuitem-label'})
				);
				menu.appendChild(el);
			}
			el.querySelector('.menuitem-label').textContent = item.label();
			el.style.display = R.active() ? '' : 'none';
		}
	}

	let pressed = false;
	let refreshTimer = 0;
	let refreshForced = false;
	let refreshPending = false;

	const release = () => {
		if (!pressed) return;
		pressed = false;
		if (refreshPending) ui.refresh(false);
	};
	window.addEventListener('pointerup', release, true);
	window.addEventListener('pointercancel', release, true);

	function busy(force) {
		if (pressed) return true;
		const a = document.activeElement;
		return !force && !!a && a.type === 'text' && !!tab.pane && tab.pane.contains(a);
	}

	ui.refresh = function (force) {
		refreshForced = refreshForced || !!force;
		if (refreshTimer) return;
		refreshTimer = setTimeout(() => {
			const forced = refreshForced;
			refreshTimer = 0;
			refreshForced = false;
			refreshPending = tabOpen() && busy(forced);
			if (tabOpen() && !refreshPending) renderPane();
			installMenuItems();
			installOfficialRows();
		}, 0);
	};
	const refreshSoon = U.debounce(() => ui.refresh(false), 250);
	R.on('settings', () => R.ctx && refreshSoon());

	const OFFICIAL_SELECTORS = {songInfo: '#songChip', playerInfo: '#playerChip', playlist: '#playlistPanel'};
	ui.hideable = Object.keys(OFFICIAL_SELECTORS);

	ui.applyOfficialVisibility = function () {
		const hide = (R.active() && R.get('overlay.hideOfficial')) || {};
		const selectors = ui.hideable.filter(key => hide[key]).map(key => OFFICIAL_SELECTORS[key]);
		let style = document.getElementById('blp-r-official-hide');
		if (!style) {
			style = h('style', {id: 'blp-r-official-hide'});
			document.head.appendChild(style);
		}
		style.textContent = selectors.length ? selectors.join(', ') + ' { display: none !important; }' : '';
		document.documentElement.classList.toggle('blp-r-overlays-hidden', !!R.overlaysHidden);
		document.documentElement.classList.toggle('blp-r-disabled', !R.active());
		if (!R.active() && tabOpen()) showTab(false);
	};

	R.on('settings', () => R.ctx && ui.applyOfficialVisibility());
	R.on('ready', () => {
		Object.assign(bsr().ui.icons, EXTRA_ICONS);
		installMenuItems();
		ui.applyOfficialVisibility();
		new MutationObserver(onPanel).observe(container(), {attributes: true, attributeFilter: ['class']});
		onPanel();
	});
})();
