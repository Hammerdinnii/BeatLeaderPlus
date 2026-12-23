(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.changelog) return;

	const LOG = [
		{
			version: '2.0',
			title: 'The biggest update yet',
			changes: {
				'Replay viewer': [
					{text: 'Works in BeatLeader\'s new replay viewer: cameras and camera paths, frame stepping, loops, bookmarks, mistake effects, score HUD, sounds and screenshots', where: 'Settings → BL+ in any replay, or the ` key'},
					{text: 'Live rank: the players around you by name while a replay plays, and you move up and down between them, or one line ("On pace for #42")', where: 'on screen in every replay. R switches it; more under Settings → BL+ → Live rank', picture: 'live-rank'},
					{text: 'Live stats: each hand\'s average cut, where points are lost, and an accuracy grid', where: 'press Y in a replay, or Settings → BL+ → Stats panel'},
					{text: 'Replay report: what cost the most accuracy, and the worst sections to loop', where: 'press Y in a replay, then Report'},
					{text: 'Jump to the next or previous mistake', where: 'E and Q in a replay'},
					{text: 'Auto camera: switches angles with the music', where: 'new viewer: Settings → BL+ → Camera. Classic viewer: the Camera menu. Or press V until it says Auto', picture: 'auto-camera'},
					{text: 'Clean screen: hides everything but the replay', where: 'Shift+H in a replay, or right-click → Clean screen'},
					{text: 'New viewer: turn off the trail built into your custom saber and keep BeatLeader\'s normal one', where: 'Settings → BL+ → Display, or the viewer\'s own Sabers tab', picture: 'saber-trail'},
				],
				Website: [
					{text: 'Most of the new website tools are together in the BL+ button', where: 'at the edge of every beatleader.com page. Click it to open the bar', picture: 'website-tools'},
					{text: 'What should I play next: ranked maps that raise your PP the most, to save as a playlist', where: 'BL+ button → Play next'},
					{text: 'New ranked maps for you, to save as a playlist', where: 'BL+ button → New maps'},
					{text: 'Snipe list: every map a player beat you on, ranked or not, to save as a playlist', where: 'BL+ button → Snipe list. Open it on that player\'s profile, or search for them'},
					{text: 'Goals for your PP, rank or a map', where: 'BL+ button → Goals, and a card on your own profile'},
					{text: 'Weekly recap to share', where: 'BL+ button → Weekly recap'},
					{text: 'Recently viewed players and maps', where: 'BL+ button → Recent'},
					{text: 'Download all of a player\'s scores as an Excel or CSV file', where: 'BL+ button → Download scores, on a player\'s profile'},
					{text: 'Score cards: copy any score as a picture to share', where: 'the picture icon next to a score'},
					{text: 'PP calculator, your place on the map, and a button that jumps to your score', where: 'above the scores on a map\'s leaderboard'},
					{text: 'Activity calendar: the days a player played, longest streak and busiest day', where: 'on every player\'s profile'},
					{text: 'The BL+ button can be hidden, always or only while a replay is open', where: 'the crossed-out eye at the end of its bar, or All options → Website enhancements'},
				],
				Extension: [
					{text: 'Keyboard shortcuts for the website tools, for example Alt+Shift+L for the snipe list', where: 'All options → Keyboard shortcuts lists all of them and lets you change them'},
					{text: 'The BL+ shortcuts are on the replay viewer\'s own shortcut page', where: 'F2 in a replay'},
					{text: 'What is new is shown once after each update, and all past versions are kept', where: 'All options → Change log, at the bottom'},
				],
				Fixed: ['The PP estimate in the score HUD was too high'],
			},
		},
		{
			version: '1.1.1',
			title: 'First person fix',
			changes: ['Fixed: first person smoothing works again after BeatLeader updated its viewer'],
		},
		{
			version: '1.1.0',
			title: 'Custom sabers and better stats',
			changes: [
				'Load Beat Saber .saber files as your sabers, with adjustable bloom',
				'Rebuilt profile stats: more numbers, and charts that show the details when you point at them',
				'FPS limit for the replay viewer',
				'The replay options moved into the viewer\'s own Settings and Camera menus',
				'The BL+ button on the website can be moved and resized',
				'Removed: favorites and Follow, which BeatLeader has itself',
			],
		},
		{
			version: '1.0.0',
			title: 'First version',
			changes: ['Cameras, saber and note looks, playback tools and clips for the replay viewer', 'Themes, score comparison and profile stats for the website'],
		},
	];
	const FIRST_TIME = 3;

	function newer(a, b) {
		const [x, y] = [a, b].map(v => String(v).split('.').map(Number));
		for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
		return false;
	}

	const since = last => (last ? LOG.filter(entry => newer(entry.version, last)) : LOG.slice(0, FIRST_TIME));

	async function takeNews() {
		const {storage, defaults} = BLP;
		const {version} = chrome.runtime.getManifest();
		const last = await storage.getLocal(defaults.KEYS.changelog, null);
		if (last === version) return [];
		await storage.setLocal(defaults.KEYS.changelog, version);
		return since(last);
	}

	function elements(log) {
		const h = BLP.utils.h;
		const picture = name => {
			const src = chrome.runtime.getURL(`images/changelog/${name}.webp`);
			const label = BLP.i18n.t('log.picture');
			return h('a', {class: 'shot', href: src, target: '_blank', title: label}, h('img', {src, alt: label}));
		};
		const item = change => {
			const {text, where, picture: name} = typeof change === 'string' ? {text: change} : change;
			return h('li', null, text, where && h('small', {class: 'where'}, h('b', null, BLP.i18n.t('log.where')), ' ' + where), name && picture(name));
		};
		const list = changes => h('ul', null, changes.map(item));
		return log.map(({version, title, changes}) =>
			h(
				'article',
				{class: 'release'},
				h('h3', null, title, h('span', null, version)),
				Array.isArray(changes) ? list(changes) : Object.entries(changes).map(([heading, part]) => [h('h4', null, heading), list(part)])
			)
		);
	}

	BLP.changelog = {LOG, since, takeNews, elements};
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
