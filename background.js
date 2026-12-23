'use strict';

importScripts('lib/i18n.js', 'lib/defaults.js', 'lib/utils.js', 'lib/storage.js', 'lib/ranked.js');

const {utils: U, storage, defaults: D, i18n, ranked} = self.BLP;

let debugEnabled = false;
const log = U.createLogger('[BLP:bg]', () => debugEnabled);

const FETCH_ALLOW = /^https:\/\/(api\.beatleader\.(com|xyz|net)|cdn\.scorestats\.beatleader\.(com|xyz|net))\//i;
const INJECT_ALLOW = /^(injected\/[a-z0-9-]+\.js|injected-replay\.js|lib\/(i18n|utils|pp|cut-stats|auto-camera|saber-trail|unity-saber)\.js)$/i;
const REPLAY_LINK_PATTERNS = ['replay', 'replayer'].flatMap(sub => ['com', 'xyz', 'net'].map(tld => `*://${sub}.beatleader.${tld}/*`));

async function loadSettings() {
	const s = await storage.loadSettings();
	debugEnabled = !!s.general.debug;
	i18n.setLocale(s.general.language);
	return s;
}

const MAX_TRIES = 4;
const RANKED = 3;

async function requestJson(url) {
	for (let tries = 1; ; tries++) {
		const res = await fetch(url, {credentials: 'omit'});
		if (res.ok) return res.json();
		if (res.status !== 429 || tries === MAX_TRIES) throw new Error('HTTP ' + res.status + ' for ' + url);
		await U.sleep(U.clamp(Number(res.headers.get('Retry-After')) || 5, 1, 15) * 1000);
	}
}

const fetchCache = new Map();
const FETCH_TTL = 60 * 1000;

async function fetchJson(url, {fresh = false} = {}) {
	if (!FETCH_ALLOW.test(url)) throw new Error('URL not allowed: ' + url);
	const now = Date.now();
	const cached = fetchCache.get(url);
	if (!fresh && cached && now - cached.time < FETCH_TTL) return cached.promise;
	const promise = requestJson(url);
	fetchCache.set(url, {time: now, promise});
	promise.catch(() => fetchCache.delete(url));
	if (fetchCache.size > 200) fetchCache.delete(fetchCache.keys().next().value);
	return promise;
}

async function fetchScore(scoreId) {
	return fetchJson(`${U.API_BASE}/score/${encodeURIComponent(scoreId)}`);
}

function replayFilename(score, fallbackId) {
	const player = (score && score.player && score.player.name) || 'player';
	const song = (score && score.song && score.song.name) || 'song';
	const diff = (score && score.difficulty && (score.difficulty.difficultyName || score.difficulty.value)) || '';
	const id = (score && score.id) || fallbackId || Date.now();
	return 'BeatLeader/' + U.sanitizeFilename(`${player} - ${song}${diff ? ' (' + diff + ')' : ''} [${id}]`) + '.bsor';
}

async function downloadUrl(url, filename) {
	if (!/^https:\/\//i.test(url)) throw new Error('Only https downloads are allowed.');
	return chrome.downloads.download({url, filename, conflictAction: 'uniquify', saveAs: false});
}

async function downloadReplay({scoreId, link}) {
	let url = link || null;
	let score = null;
	if (scoreId) {
		score = await fetchScore(scoreId);
		url = score && score.replay ? score.replay : url;
	}
	if (!url) throw new Error('No replay URL available for this score.');
	return downloadUrl(url, replayFilename(score, scoreId || (url.split('/').pop() || '').replace(/\.bsor$/i, '')));
}

function setupContextMenus() {
	chrome.contextMenus.removeAll(() => {
		chrome.contextMenus.create({
			id: 'blp-download-bsor',
			title: i18n.t('bg.ctxDownload'),
			contexts: ['link'],
			targetUrlPatterns: REPLAY_LINK_PATTERNS,
		});
	});
}

chrome.contextMenus.onClicked.addListener(async info => {
	const parsed = U.parseReplayUrl(info.linkUrl || '');
	if (!parsed) return;
	try {
		if (info.menuItemId === 'blp-download-bsor') {
			await downloadReplay(parsed);
		}
	} catch (e) {
		log.error('context menu action failed', e);
	}
});

const handlers = {
	async getSettings(msg) {
		return storage.loadEffective(msg.host);
	},
	async openOptions(msg) {
		const url = chrome.runtime.getURL('options.html') + (msg.section ? '#' + encodeURIComponent(msg.section) : '');
		const existing = await chrome.tabs.query({url: chrome.runtime.getURL('options.html') + '*'});
		if (existing.length) {
			await chrome.tabs.update(existing[0].id, {active: true, url});
			await chrome.windows.update(existing[0].windowId, {focused: true});
		} else {
			await chrome.tabs.create({url});
		}
		return true;
	},
	async fetchJson(msg) {
		return fetchJson(msg.url, {fresh: !!msg.fresh});
	},
	async rankedMaps({page, since}) {
		const count = 100;
		const newer = since ? `&date_range=ranked&date_from=${Number(since)}` : '';
		const {metadata, data} = await requestJson(`${U.API_BASE}/leaderboards?type=ranked&sortBy=stars&order=asc&count=${count}&page=${Number(page)}${newer}`);
		return {pages: Math.ceil(metadata.total / count), maps: data.map(ranked.mapFrom)};
	},
	async playerScores({playerId, page}) {
		const count = 100;
		const {metadata, data} = await requestJson(`${U.API_BASE}/player/${encodeURIComponent(playerId)}/scores?sortBy=date&order=desc&count=${count}&page=${Number(page)}`);
		return {
			pages: Math.ceil(metadata.total / count),
			scores: data.map(s => {
				const {song, difficulty} = s.leaderboard;
				const own = {song: song.name + (song.subName ? ' ' + song.subName : ''), artist: song.author, mapper: song.mapper, mode: difficulty.modeName, diff: difficulty.difficultyName, stars: difficulty.stars, leaderboardId: s.leaderboard.id};
				for (const key of ['id', 'timepost', 'accuracy', 'fcAccuracy', 'pp', 'weight', 'rank', 'modifiedScore', 'modifiers', 'fullCombo', 'missedNotes', 'badCuts', 'bombCuts', 'wallsHit', 'pauses', 'maxCombo', 'accLeft', 'accRight', 'hmd']) own[key] = s[key];
				return own;
			}),
		};
	},
	async playedMaps({playerId, page}) {
		const count = 100;
		const {metadata, data} = await requestJson(`${U.API_BASE}/player/${encodeURIComponent(playerId)}/scores?sortBy=date&order=desc&count=${count}&page=${Number(page)}`);
		return {
			pages: Math.ceil(metadata.total / count),
			scores: data.map(s => {
				const {difficulty} = s.leaderboard;
				const map = Object.assign(ranked.mapFrom(s.leaderboard), {unranked: difficulty.status !== RANKED});
				return {id: map.id, map, acc: s.accuracy, pp: s.pp, mods: s.modifiers || '', score: s.modifiedScore, maxScore: difficulty.maxScore || Math.round(s.baseScore / s.accuracy)};
			}),
		};
	},
	async resolveScore(msg) {
		return fetchScore(msg.scoreId);
	},
	async leaderboardScores({leaderboardId}) {
		const all = await requestJson(`${U.API_BASE}/leaderboard/${encodeURIComponent(leaderboardId)}/scoregraph`);
		return all.map(({playerId, playerName, accuracy, pp, modifiers, timepost}) => ({playerId, playerName, accuracy, pp, modifiers, timepost}));
	},
	async downloadReplay(msg) {
		return downloadReplay(msg);
	},
	async injectMain(msg, sender) {
		if (!sender.tab) throw new Error('No tab');
		const files = (msg.files || []).filter(f => INJECT_ALLOW.test(f));
		if (!files.length) throw new Error('Nothing to inject');
		await chrome.scripting.executeScript({
			target: {tabId: sender.tab.id, frameIds: [sender.frameId || 0]},
			files,
			world: 'MAIN',
			injectImmediately: true,
		});
		return true;
	},
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	const handler = msg && handlers[msg.type];
	if (!handler) return false;
	Promise.resolve()
		.then(() => handler(msg, sender))
		.then(
			data => sendResponse({ok: true, data}),
			err => {
				log.warn('handler failed', msg.type, err);
				sendResponse({ok: false, error: String((err && err.message) || err)});
			}
		);
	return true;
});

chrome.runtime.onInstalled.addListener(async details => {
	const settings = await loadSettings();
	await storage.saveSettings(settings, {force: details.reason === 'install'});
	setupContextMenus();
	await chrome.action.setBadgeText({text: ''});
	const {previousVersion} = details;
	if (previousVersion && previousVersion !== chrome.runtime.getManifest().version) await storage.updateLocal(D.KEYS.changelog, null, last => last || previousVersion);
	if (details.reason === 'install') chrome.tabs.create({url: chrome.runtime.getURL('options.html#general')});
	log.info('installed/updated', details.reason);
});

storage.onSettingsChanged(() => setupContextMenus());
