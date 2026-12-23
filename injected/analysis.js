(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || R.module('analysis')) return;
	const {utils: U, cutStats: S} = window.BLP;
	const h = U.h;
	const t = (k, v) => R.t(k, v);

	const REPORT_SECTIONS = 5;
	const GRID_HANDS = ['both', 'left', 'right'];
	const panel = {el: null, page: 'live', hand: 'both', live: null};
	const data = {notes: null, cuts: []};

	const cfg = () => R.settings.overlay.stats;
	const shown = () => R.active() && cfg().enabled && !R.overlaysHidden && !!R.replayInfo;
	const pct = v => (v * 100).toFixed(2) + '%';
	const clock = sec => U.formatTime(sec, false);

	function cuts() {
		const notes = R.replayInfo.notes;
		if (data.notes !== notes) {
			data.notes = notes;
			data.cuts = S.build(notes.map(n => Object.assign(R.api.cutPoints(n), {time: n.time, order: n.order, kind: R.api.noteKind(n), hand: R.api.noteHand(n), line: n.lineIndex, layer: n.lineLayer})));
		}
		return data.cuts;
	}

	R.analysis = {cuts};

	function notesChanged() {
		data.notes = null;
		if (panel.el) update(true);
	}

	function lossBar() {
		const parts = S.LOSSES.map(k => {
			const value = h('b');
			return {
				bar: h('i', {class: 'blp-s-' + k}),
				key: h('span', {title: t('st.lost.' + k + '.hint')}, h('i', {class: 'blp-s-key blp-s-' + k}), t('st.lost.' + k), value),
				value,
			};
		});
		return {
			el: h('div', null, h('div', {class: 'blp-s-bar', role: 'presentation'}, parts.map(p => p.bar)), h('div', {class: 'blp-s-legend'}, parts.map(p => p.key))),
			set(lost, max) {
				S.LOSSES.forEach((k, i) => {
					parts[i].bar.style.flexGrow = lost.total > 0 ? lost[k] / lost.total : 0;
					parts[i].value.textContent = max > 0 ? pct(lost[k] / max) : '–';
				});
			},
		};
	}

	function shade(avg) {
		const steps = ['#0e3d7e', '#0f4a96', '#1757ac', '#1b64be', '#2370cd', '#257de0', '#338ced', '#519ced', '#6aabf1', '#84b9f3', '#9dc8f7'];
		const i = Math.round(U.clamp((avg - 100) / 14, 0, 1) * (steps.length - 1));
		return {background: steps[i], color: i > 6 ? '#0b0b0b' : '#ffffff'};
	}

	function grid() {
		const cells = Array.from({length: S.ROWS * S.COLUMNS}, () => h('div', {class: 'blp-s-cell'}));
		const rows = [2, 1, 0].flatMap(layer => cells.slice(layer * S.COLUMNS, (layer + 1) * S.COLUMNS));
		const buttons = GRID_HANDS.map(hand =>
			h(
				'button',
				{
					type: 'button',
					onclick: () => {
						panel.hand = hand;
						update(true);
					},
				},
				t('st.hand.' + hand)
			)
		);
		return {
			el: h('div', null, h('div', {class: 'blp-s-head'}, h('span', null, t('st.grid')), h('span', {class: 'blp-s-seg'}, buttons)), h('div', {class: 'blp-s-grid'}, rows)),
			set(hands) {
				buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(GRID_HANDS[i] === panel.hand)));
				const from = panel.hand === 'both' ? hands : [hands[panel.hand === 'left' ? 0 : 1]];
				cells.forEach((cell, i) => {
					const n = from.reduce((sum, x) => sum + x.cells[i].n, 0);
					const avg = n ? from.reduce((sum, x) => sum + x.cells[i].sum, 0) / n : 0;
					cell.textContent = n ? avg.toFixed(1) : '';
					cell.title = n ? t('st.cellHint', {avg: avg.toFixed(2), n}) : '';
					Object.assign(cell.style, n ? shade(avg) : {background: '', color: ''});
				});
			},
		};
	}

	function handTable() {
		const of = v => (v === null ? '–' : v);
		const rows = [
			['st.avgCut', x => of(x.score === null ? null : x.score.toFixed(1)), 'st.avgCut.hint', 'blp-s-big'],
			['st.pre', x => of(x.pre === null ? null : '−' + (70 - x.pre).toFixed(1)), 'st.pre.hint'],
			['st.post', x => of(x.post === null ? null : '−' + (30 - x.post).toFixed(1)), 'st.post.hint'],
			['st.aim', x => of(x.acc === null ? null : '−' + (15 - x.acc).toFixed(1)), 'st.aim.hint'],
			['st.mistakes', x => String(x.miss + x.bad), 'st.mistakes.hint'],
		].map(([label, value, hint, cls]) => {
			const cells = [h('td'), h('td')];
			return {value, cells, el: h('tr', {class: cls || '', title: t(hint)}, h('th', {scope: 'row'}, t(label)), cells)};
		});
		const head = h('tr', null, h('td'), h('th', {scope: 'col'}, h('i', {class: 'blp-s-key blp-s-left'}), t('common.left')), h('th', {scope: 'col'}, h('i', {class: 'blp-s-key blp-s-right'}), t('common.right')));
		return {
			el: h('table', null, h('thead', null, head), h('tbody', null, rows.map(r => r.el))),
			set: hands => rows.forEach(r => r.cells.forEach((cell, i) => (cell.textContent = r.value(hands[i])))),
		};
	}

	function livePage(body) {
		const table = handTable();
		const total = h('b');
		const bar = lossBar();
		const map = cfg().grid ? grid() : null;
		body.append(table.el, h('div', {class: 'blp-s-head'}, h('span', null, t('st.lostSoFar')), total), bar.el);
		if (map) body.append(map.el);
		panel.live = () => {
			const s = S.summary(cuts(), R.api.time());
			table.set(s.hands);
			total.textContent = s.max > 0 ? pct(s.lost.total / s.max) : '–';
			bar.set(s.lost, s.max);
			if (map) map.set(s.hands);
		};
		panel.live();
	}

	const mostOf = lost => S.LOSSES.reduce((a, b) => (lost[b] > lost[a] ? b : a));

	function verdict(s) {
		const totals = s.hands.map(x => x.swing + x.aim + x.mistakes);
		const cause = t('st.cause.' + mostOf(s.lost));
		if (Math.abs(totals[0] - totals[1]) < 0.1 * (totals[0] + totals[1])) return t('st.verdictBoth', {cause});
		return t('st.verdict', {hand: t(totals[0] > totals[1] ? 'st.leftHand' : 'st.rightHand'), share: Math.round((Math.max(...totals) / s.lost.total) * 100), cause});
	}

	function reportPage(body) {
		const list = cuts();
		const s = S.summary(list);
		if (!(s.max > 0)) return body.append(h('p', null, t('st.empty')));
		body.append(h('div', {class: 'blp-s-head'}, h('span', null, t('st.lostTotal')), h('b', null, pct(s.lost.total / s.max))));
		const bar = lossBar();
		bar.set(s.lost, s.max);
		body.append(bar.el);
		if (!(s.lost.total > 0)) return body.append(h('p', null, t('st.perfect')));
		body.append(h('p', null, verdict(s)));
		body.append(
			h(
				'table',
				null,
				h('thead', null, h('tr', null, h('td'), S.LOSSES.map(k => h('th', {scope: 'col'}, t('st.lost.' + k))))),
				h(
					'tbody',
					null,
					s.hands.map((x, i) => h('tr', null, h('th', {scope: 'row'}, h('i', {class: 'blp-s-key blp-s-' + ['left', 'right'][i]}), t(i ? 'common.right' : 'common.left')), S.LOSSES.map(k => h('td', null, pct(x[k] / s.max)))))
				)
			)
		);
		body.append(h('div', {class: 'blp-s-head'}, h('span', null, t('st.worst'))), h('p', null, t('st.worstHint')));
		const loop = R.playback.loop();
		for (const part of S.sections(list, {seconds: U.clamp(Number(cfg().sectionSeconds) || 10, 3, 60), count: REPORT_SECTIONS})) {
			const end = Math.min(part.end, R.api.duration() || part.end);
			const on = loop.a === part.start && loop.b === end;
			const why = [R.playback.mistakeLabel(part), part.hand === null ? '' : t(part.hand ? 'st.rightHand' : 'st.leftHand'), part.lost === 'mistakes' ? '' : t('st.cause.' + part.lost)].filter(Boolean).join(' · ');
			body.append(
				h(
					'button',
					{type: 'button', class: 'blp-s-section', 'aria-pressed': String(on), title: t(on ? 'st.stopLoop' : 'st.playLoop'), onclick: () => (on ? R.playback.clearLoop() : R.playback.setLoop(part.start, end))},
					h('b', null, clock(part.start) + '–' + clock(end)),
					h('span', null, '−' + pct(part.share)),
					h('small', null, why)
				)
			);
		}
	}

	const PAGES = {live: livePage, report: reportPage};

	const floating = R.floatingPanel('statsPos', {x: 1, y: 0.12});

	function open() {
		const tabs = Object.keys(PAGES).map(id =>
			h(
				'button',
				{
					type: 'button',
					'aria-pressed': String(panel.page === id),
					onclick: () => {
						panel.page = id;
						update(true);
					},
				},
				t('st.page.' + id)
			)
		);
		const body = h('div', {class: 'blp-s-body'});
		const el = h(
			'section',
			{id: 'blpStats', class: 'blp-s', 'aria-label': t('st.title')},
			h('header', {title: t('st.move')}, h('strong', null, 'BL+'), h('span', {class: 'blp-s-seg'}, tabs), h('button', {type: 'button', class: 'blp-s-close', title: t('common.close'), 'aria-label': t('common.close'), onclick: () => R.setPath('overlay.stats.enabled', false)}, '✕')),
			body
		);
		el.style.setProperty('--blp-s-scale', U.clamp(Number(cfg().size) || 100, 60, 200) / 100);
		panel.live = null;
		floating.show(el);
		PAGES[panel.page](body);
		if (panel.el) {
			body.scrollTop = panel.el.querySelector('.blp-s-body').scrollTop;
			panel.el.remove();
		}
		panel.el = el;
		floating.place();
	}

	function close() {
		if (panel.el) panel.el.remove();
		panel.el = panel.live = null;
	}

	function update(rebuild) {
		if (!shown()) return close();
		if (rebuild || !panel.el) open();
		else if (panel.live) panel.live();
	}

	function toggle(page) {
		const on = !cfg().enabled || (!!page && panel.page !== page);
		if (page) panel.page = page;
		if (on && R.overlaysHidden) R.runCommand('toggleOverlays');
		if (on === cfg().enabled) update(true);
		else R.setPath('overlay.stats.enabled', on);
	}

	function render(body) {
		const ui = R.ui;
		const c = cfg();
		body.appendChild(ui.toggle(t('f.overlay.stats.enabled'), c.enabled, v => R.setPath('overlay.stats.enabled', v), t('d.overlay.stats.enabled')));
		body.appendChild(ui.row(ui.button(t('st.openLive'), () => toggle('live'), {active: c.enabled && panel.page === 'live'}), ui.button(t('st.openReport'), () => toggle('report'), {active: c.enabled && panel.page === 'report'})));
		if (!c.enabled) return;
		body.appendChild(ui.toggle(t('f.overlay.stats.grid'), c.grid, v => R.setPath('overlay.stats.grid', v)));
		body.appendChild(ui.range(t('f.overlay.stats.size'), {min: 60, max: 200, step: 5, value: c.size, unit: '%'}, v => R.setPath('overlay.stats.size', v)));
		body.appendChild(ui.range(t('f.overlay.stats.sectionSeconds'), {min: 3, max: 30, step: 1, value: c.sectionSeconds, unit: 's'}, v => R.setPath('overlay.stats.sectionSeconds', v)));
	}

	R.register({
		name: 'analysis',
		init() {
			R.addHotkey('toggleStats', () => toggle());
			R.ui.addSettingsSection({id: 'stats', order: 55, title: () => t('r.sect.stats'), render});
			R.on('overlays', () => update(true));
			R.on('notes', notesChanged);
			R.on('loop', () => panel.page === 'report' && update(true));
		},
		onSettings() {
			update(true);
		},
		onReplay() {
			update(true);
		},
		onReplayUnload() {
			data.notes = null;
			close();
		},
		maintain() {
			update(false);
		},
	});
})();
