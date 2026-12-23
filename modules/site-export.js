(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || !BLP.siteTools) return;
	const {utils: U, siteTools: T} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const FORMATS = [
		['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', table => BLP.spreadsheet(table)],
		['csv', 'text/csv;charset=utf-8', table => BLP.csv(table)],
	];

	const above0 = v => (v > 0 ? v : null);
	const COLUMNS = [
		['date', 'date', 17, s => above0(s.timepost)],
		['song', 'text', 34, s => s.song],
		['artist', 'text', 22, s => s.artist],
		['mapper', 'text', 20, s => s.mapper],
		['mode', 'text', 11, s => s.mode],
		['difficulty', 'text', 11, s => s.diff.replace('ExpertPlus', 'Expert+')],
		['stars', 'number', 8, s => above0(s.stars)],
		['accuracy', 'percent', 10, s => s.accuracy],
		['pp', 'number', 9, s => above0(s.pp)],
		['weightedPp', 'number', 12, s => above0(s.pp * s.weight)],
		['rank', 'int', 8, s => above0(s.rank)],
		['score', 'int', 11, s => s.modifiedScore],
		['modifiers', 'text', 11, s => s.modifiers],
		['fc', 'text', 10, s => t(s.fullCombo ? 'common.yes' : 'common.no')],
		['fcAcc', 'percent', 12, s => above0(s.fcAccuracy)],
		['misses', 'int', 8, s => s.missedNotes],
		['badCuts', 'int', 9, s => s.badCuts],
		['bombs', 'int', 8, s => s.bombCuts],
		['walls', 'int', 8, s => s.wallsHit],
		['pauses', 'int', 8, s => s.pauses],
		['maxCombo', 'int', 11, s => s.maxCombo],
		['left', 'number', 10, s => above0(s.accLeft)],
		['right', 'number', 10, s => above0(s.accRight)],
		['headset', 'text', 13, s => BLP.site.HMD_NAMES[s.hmd] || ''],
		['map', 'link', 44, s => `${location.origin}/leaderboard/global/${encodeURIComponent(s.leaderboardId)}`],
		['replay', 'link', 44, s => U.replayUrl({scoreId: s.id})],
	];

	function open(page) {
		const body = T.openPanel('scoreExport', t('exp.title'));
		T.show(body, t('common.loading'), async progress => {
			const ofPage = page.type === 'profile';
			const player = ofPage ? await T.player(page.playerId) : await T.me();
			if (!player) return ofPage ? h('p', null, t('tool.nobody')) : T.askWhoIAm(() => open(page));
			const pages = [];
			const load = async n => {
				const part = await BLP.send('playerScores', {playerId: player.id, page: n});
				pages[n - 1] = part.scores;
				progress(t('exp.loading', {name: player.name, n: Math.round((pages.filter(Boolean).length / Math.max(1, part.pages)) * 100)}));
				return part.pages;
			};
			await T.eachPage(2, await load(1), load);
			const scores = Array.from(new Map(pages.flat().map(s => [s.leaderboardId, s])).values());
			if (!scores.length) return h('p', null, t('exp.none', {name: player.name}));
			const table = {
				name: t('exp.sheet'),
				columns: COLUMNS.map(([id, type, width]) => ({label: t('exp.' + id), type, width})),
				rows: scores.map(s => COLUMNS.map(([, , , value]) => value(s))),
			};
			const name = U.sanitizeFilename(`BeatLeader scores - ${player.name} - ${BLP.calendar.dayKey(new Date())}`);
			const save = async ([extension, type, write]) => {
				U.downloadBlob(new Blob([await write(table)], {type}), `${name}.${extension}`);
				BLP.site.toast(t('exp.saved', {file: `${name}.${extension}`}), 'success');
			};
			return [
				h('p', null, t('exp.ready', {n: U.formatNumber(scores.length), name: player.name})),
				h('div', {class: 'blp-row-actions'}, FORMATS.map(format => h('button', {class: 'blp-btn', type: 'button', onclick: () => save(format)}, t('exp.' + format[0])))),
				h('p', {class: 'blp-muted'}, t('exp.note')),
				h('p', {class: 'blp-muted'}, t('exp.note.csv')),
			];
		});
	}

	T.register({id: 'scoreExport', chip: page => (page.type === 'profile' ? t('exp.chip') : null), open});
})();
