(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || R.module('playback')) return;
	const U = window.BLP.utils;
	const t = (k, v) => R.t(k, v);

	let ctx = null;
	const pb = {
		reverse: {active: false, timer: null},
		loop: {a: null, b: null},
		mistakes: {notes: null, kinds: '', stops: [], current: -1},
		bookmarks: {key: null, title: '', scoreId: null, items: []},
		lastKnownSpeed: null,
		restoredFor: null,
		tl: null,
		lastSlowSetting: null,
	};

	const cfg = () => R.settings.playback;
	const fmt = sec => U.formatTime(sec, true);
	const refreshUi = () => R.ui && R.ui.refresh(true);

	function frameStep(dir) {
		stopReverse();
		R.api.pause();
		const now = R.api.time();
		const replay = R.api.replay();
		let target;
		if (cfg().frameStepMode === 'replay' && replay && replay.frames && replay.frames.length > 1) {
			const frames = replay.frames;
			let lo = 0;
			let hi = frames.length - 1;
			let idx = 0;
			while (lo <= hi) {
				const mid = (lo + hi) >> 1;
				if (frames[mid].time <= now + 1e-4) {
					idx = mid;
					lo = mid + 1;
				} else hi = mid - 1;
			}
			if (dir > 0) target = frames[Math.min(frames.length - 1, idx + 1)].time;
			else target = frames[idx].time < now - 1e-4 ? frames[idx].time : frames[Math.max(0, idx - 1)].time;
		} else {
			target = now + (dir * (Number(cfg().frameStepMs) || 16.7)) / 1000;
		}
		R.api.seek(target);
	}

	function startReverse() {
		if (pb.reverse.active) return;
		R.api.pause();
		pb.reverse.active = true;
		const rate = U.clamp(Number(cfg().reverseRate) || 30, 5, 60);
		pb.reverse.timer = setInterval(() => {
			if (!pb.reverse.active) return;
			if (R.api.isPlaying()) return stopReverse();
			if (R.api.seekBusy()) return;
			const next = R.api.time() - (Number(cfg().reverseSpeed) || 1) / rate;
			if (next <= 0) {
				R.api.seek(0);
				stopReverse();
				return;
			}
			R.api.seek(next);
		}, 1000 / rate);
		R.api.notify(t('r.reverseOn'), 'fas fa-backward');
		refreshUi();
	}

	function stopReverse(announce) {
		if (!pb.reverse.active) return;
		pb.reverse.active = false;
		clearInterval(pb.reverse.timer);
		pb.reverse.timer = null;
		if (announce) R.api.notify(t('r.reverseOff'), 'fas fa-pause');
		refreshUi();
	}

	const toggleReverse = () => (pb.reverse.active ? stopReverse(true) : startReverse());

	function setLoopA(time = R.api.time()) {
		pb.loop.a = time;
		if (pb.loop.b !== null && pb.loop.b <= time) pb.loop.b = null;
		R.api.notify(t('r.loopA', {time: fmt(time)}), 'fas fa-repeat');
		loopChanged();
	}

	function setLoopB(time = R.api.time()) {
		if (pb.loop.a === null) return setLoopA(time);
		if (time < pb.loop.a) [pb.loop.a, time] = [time, pb.loop.a];
		if (time - pb.loop.a < 0.05) return;
		pb.loop.b = time;
		R.api.notify(t('r.loopB', {a: fmt(pb.loop.a), b: fmt(pb.loop.b)}), 'fas fa-repeat');
		loopChanged();
	}

	function clearLoop(silent) {
		pb.loop.a = pb.loop.b = null;
		if (!silent) R.api.notify(t('r.loopCleared'), 'fas fa-xmark');
		loopChanged();
	}

	function setLoop(a, b) {
		if (a === null) return clearLoop();
		pb.loop.a = a;
		pb.loop.b = null;
		setLoopB(b);
		R.api.seek(a);
		R.api.play();
	}

	function loopCycle() {
		if (pb.loop.a === null) setLoopA();
		else if (pb.loop.b === null) setLoopB();
		else clearLoop();
	}

	function loopChanged() {
		drawTimeline();
		R.emit('loop', pb.loop);
		refreshUi();
	}

	const MISTAKE_KINDS = ['miss', 'bad', 'bomb', 'wall'];
	const MISTAKE_GAP = 0.3;

	function mistakeStops() {
		const m = pb.mistakes;
		const notes = R.api.notes();
		const kinds = MISTAKE_KINDS.filter(k => cfg().jumpTo[k]);
		if (m.notes === notes && m.kinds === kinds.join()) return m.stops;
		Object.assign(m, {notes, kinds: kinds.join(), stops: [], current: -1});
		for (const n of notes) {
			const kind = R.api.noteKind(n);
			if (!kinds.includes(kind)) continue;
			let stop = m.stops[m.stops.length - 1];
			if (!stop || n.time - stop.end > MISTAKE_GAP) m.stops.push((stop = {time: n.time, end: n.time, counts: {}}));
			stop.end = n.time;
			stop.counts[kind] = (stop.counts[kind] || 0) + 1;
		}
		return m.stops;
	}

	const stopStart = stop => Math.max(0, stop.time - U.clamp(Number(cfg().jumpLead) || 0, 0, 10));

	function mistakeLabel(counts) {
		return MISTAKE_KINDS.filter(k => counts[k])
			.map(k => t('r.mistake.' + k) + (counts[k] > 1 ? ' ×' + counts[k] : ''))
			.join(', ');
	}

	function jumpMistake(dir) {
		stopReverse();
		const stops = mistakeStops();
		if (!stops.length) return R.api.notify(t('r.noMistakes'), 'fas fa-check');
		const m = pb.mistakes;
		const now = R.api.time();
		const last = stops[m.current];
		let i;
		if (last && now > stopStart(last) - 0.05 && now <= last.time + 0.02) i = m.current + dir;
		else if (dir > 0) i = stops.findIndex(s => s.time > now + 0.02);
		else i = stops.filter(s => s.time < now - 0.02).length - 1;
		if (i < 0 || i >= stops.length) return R.api.notify(t(dir > 0 ? 'r.noLaterMistake' : 'r.noEarlierMistake'), 'fas fa-check');
		m.current = i;
		R.api.seek(stopStart(stops[i]));
		R.api.notify(t('r.atMistake', {what: mistakeLabel(stops[i].counts), time: fmt(stops[i].time), i: i + 1, n: stops.length}), 'fas fa-xmark');
	}

	async function loadBookmarks(info) {
		pb.bookmarks = {key: info.key, title: info.title, scoreId: info.scoreId, items: []};
		try {
			const res = await R.request('getBookmarks', {key: info.key});
			pb.bookmarks.items = (res.items || []).slice().sort((a, b) => a.t - b.t);
		} catch (e) {
			R.log.warn('could not load bookmarks', e);
		}
		drawTimeline();
		refreshUi();
	}

	const saveBookmarks = U.debounce(() => {
		const b = pb.bookmarks;
		if (!b.key) return;
		R.request('saveBookmarks', {key: b.key, title: b.title, scoreId: b.scoreId, items: b.items}).catch(err => R.log.warn('bookmark save failed', err));
	}, 500);

	function addBookmark(note = '') {
		if (!pb.bookmarks.key) return;
		const time = R.api.time();
		pb.bookmarks.items.push({t: U.round(time, 3), note, created: Date.now()});
		pb.bookmarks.items.sort((a, b) => a.t - b.t);
		saveBookmarks();
		R.api.notify(t('r.bookmarkAdded', {time: fmt(time)}), 'fas fa-bookmark');
		drawTimeline();
		refreshUi();
	}

	function removeBookmark(item) {
		pb.bookmarks.items = pb.bookmarks.items.filter(b => b !== item);
		saveBookmarks();
		drawTimeline();
		refreshUi();
	}

	function nextBookmark() {
		const now = R.api.time();
		const next = pb.bookmarks.items.find(b => b.t > now + 0.05);
		if (!next) return R.api.notify(t('r.noMoreBookmarks'), 'fas fa-bookmark');
		R.api.seek(next.t);
	}

	function withLowAccWindows(windows, notes, s) {
		const p = cfg();
		if (!R.active() || !p.slowOnLowAcc || !s.autoSpeedControls || !notes) return windows;
		const startOffset = parseFloat(s.offsetSlowBeginning || 0);
		const endOffset = parseFloat(s.offsetSlowEnding || 0);
		const threshold = Number(p.lowAccThreshold) || 100;
		windows = windows.slice();
		for (const n of notes) {
			if (!n || !(n.score > 0) || n.isChain || n.score >= threshold) continue;
			const start = Math.max(0, n.time + startOffset);
			windows.push([start, Math.max(start, n.time + endOffset)]);
		}
		windows.sort((a, b) => a[0] - b[0]);
		const merged = [];
		for (const w of windows) {
			const last = merged[merged.length - 1];
			if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]);
			else merged.push(w.slice());
		}
		return merged;
	}

	function hookOfficialSlowMo() {
		if (R.api.setSlowWindows) return R.api.setSlowWindows(withLowAccWindows([], R.replayInfo && R.replayInfo.notes, R.official.all()));
		const sc = ctx.songControls();
		if (!sc || typeof sc.computeMissWindows !== 'function') return;
		if (!sc.__blpSlowHooked) {
			const orig = sc.computeMissWindows;
			sc.computeMissWindows = function (...args) {
				const result = orig.apply(this, args);
				try {
					this.missWindows = withLowAccWindows(this.missWindows || [], this.replayData && this.replayData.notes, (this.settings && this.settings.settings) || {});
				} catch (e) {
					R.log.warn('low-acc slow-mo failed', e);
				}
				return result;
			};
			sc.__blpSlowHooked = true;
		}
		sc.computeMissWindows();
	}

	function officialSlowMoOn() {
		return !!R.official.get('autoSpeedControls');
	}

	function linkSlowMo(changed) {
		if (!R.active()) return;
		const ours = !!cfg().slowOnLowAcc;
		const official = officialSlowMoOn();
		let value = official;
		if (ours !== official) {
			const agreed = R.runtime.slowLinked;
			const oursMoved = changed === 'ours' || (changed !== 'official' && typeof agreed === 'boolean' && ours !== agreed);
			value = oursMoved ? ours : official;
			if (oursMoved) R.official.set('autoSpeedControls', ours);
			else R.setPath('playback.slowOnLowAcc', official);
		}
		if (R.runtime.slowLinked !== value) R.setRuntime('slowLinked', value);
	}

	function onOwnSettings() {
		const ours = !!cfg().slowOnLowAcc;
		const changed = pb.lastSlowSetting !== null && ours !== pb.lastSlowSetting;
		pb.lastSlowSetting = ours;
		linkSlowMo(changed ? 'ours' : null);
	}

	function onNote(evt) {
		const p = cfg();
		if (!p.pauseOnMistakes || !p.pauseOn || !p.pauseOn[evt.kind] || !R.api.isPlaying()) return;
		if (pb.reverse.active || R.api.seekBusy()) return;
		R.api.pause();
		const label = {miss: 'r.pausedMiss', bad: 'r.pausedBad', bomb: 'r.pausedBomb', wall: 'r.pausedWall'}[evt.kind];
		R.api.notify(t(label, {time: fmt(evt.note.time)}), 'fas fa-pause');
	}

	function speedList() {
		const seen = new Set();
		return String(cfg().speedButtons || '')
			.split(/[,;\s]+/)
			.map(x => parseFloat(x.replace(/x$/i, '')))
			.filter(v => isFinite(v) && v > 0 && v <= 2 && !seen.has(v) && seen.add(v))
			.slice(0, 8);
	}

	function watchOfficialSpeed() {
		const sp = R.api.getSpeed();
		if (pb.lastKnownSpeed !== null && Math.abs(sp - pb.lastKnownSpeed) > 1e-6 && cfg().persistSpeed) R.setRuntime('lastSpeed', sp);
		pb.lastKnownSpeed = sp;
	}

	function restoreSpeedAndJd() {
		const key = R.replayInfo ? R.replayInfo.key : 'none';
		if (pb.restoredFor === key) return;
		pb.restoredFor = key;
		const params = new URLSearchParams(location.search);
		setTimeout(() => {
			const s = cfg();
			const lastSpeed = Number(R.runtime.lastSpeed);
			if (s.persistSpeed && !params.has('speed') && lastSpeed > 0 && Math.abs(lastSpeed - R.api.getSpeed()) > 1e-4) {
				R.api.setSpeed(lastSpeed, {internal: true});
				pb.lastKnownSpeed = lastSpeed;
			}
			const lastJd = Number(R.runtime.lastJd);
			if (s.persistJd && !params.has('jd') && lastJd > 0) R.api.setJd(lastJd);
		}, 250);
	}

	function ensureTimeline() {
		const host = document.getElementById('timeline');
		if (!host) return null;
		if (pb.tl && pb.tl.host === host && pb.tl.marks.isConnected) return pb.tl;
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
		const marks = document.createElement('div');
		marks.className = 'blp-r-timeline-marks';
		host.appendChild(marks);
		pb.tl = {host, marks};
		return pb.tl;
	}

	function drawTimeline() {
		const tl = ensureTimeline();
		if (!tl) return;
		const s = cfg();
		const show = R.active() && !R.overlaysHidden;
		tl.marks.style.display = show ? '' : 'none';
		const dur = R.api.duration();
		tl.marks.textContent = '';
		if (!show || !(dur > 0)) return;

		if (s.bookmarksOnTimeline) {
			for (const b of pb.bookmarks.items) {
				const m = document.createElement('div');
				m.className = 'blp-r-bookmark-mark';
				m.style.left = U.clamp((b.t / dur) * 100, 0, 100) + '%';
				m.title = fmt(b.t) + (b.note ? ' – ' + b.note : '');
				m.addEventListener('pointerdown', e => e.stopPropagation());
				m.addEventListener('click', e => {
					e.stopPropagation();
					R.api.seek(b.t);
				});
				tl.marks.appendChild(m);
			}
		}
		if (pb.loop.a !== null) {
			const region = document.createElement('div');
			region.className = 'blp-r-loop-region' + (pb.loop.b === null ? ' blp-r-loop-open' : '');
			const a = (pb.loop.a / dur) * 100;
			const b = pb.loop.b !== null ? (pb.loop.b / dur) * 100 : a;
			region.style.left = a + '%';
			region.style.width = Math.max(0.3, b - a) + '%';
			tl.marks.appendChild(region);
		}
	}

	function renderPlayback(body) {
		const ui = R.ui;
		const s = cfg();
		const L = pb.loop;
		body.appendChild(
			ui.row(
				ui.button('', () => frameStep(-1), {icon: 'fas fa-backward-step', title: t('hk.frameBack') + ' (' + U.formatHotkey(R.get('hotkeys.bindings.frameBack')) + ')'}),
				ui.button('', toggleReverse, {icon: 'fas fa-backward', active: pb.reverse.active, title: t('hk.reverse') + ' (' + U.formatHotkey(R.get('hotkeys.bindings.reverse')) + ')'}),
				ui.button('', () => frameStep(1), {icon: 'fas fa-forward-step', title: t('hk.frameForward') + ' (' + U.formatHotkey(R.get('hotkeys.bindings.frameForward')) + ')'})
			)
		);
		body.appendChild(
			ui.row(
				ui.button('A', () => setLoopA(), {active: L.a !== null, title: t('r.setA')}),
				ui.button('B', () => setLoopB(), {active: L.b !== null, title: t('r.setB')}),
				ui.button('✕', () => clearLoop(), {disabled: L.a === null, title: t('r.loopCleared')}),
				L.a !== null ? ui.h('span', {class: 'blp-r-hint blp-r-inline'}, fmt(L.a) + (L.b !== null ? ' → ' + fmt(L.b) : '')) : null
			)
		);
		const key = action => ' (' + U.formatHotkey(R.get('hotkeys.bindings.' + action)) + ')';
		body.appendChild(ui.row(ui.button(t('r.prevMistake'), () => jumpMistake(-1), {title: t('hk.prevMistake') + key('prevMistake')}), ui.button(t('r.nextMistake'), () => jumpMistake(1), {title: t('hk.nextMistake') + key('nextMistake')})));
		body.appendChild(ui.range(t('f.playback.jumpLead'), {min: 0, max: 5, step: 0.25, value: s.jumpLead, unit: 's'}, v => R.setPath('playback.jumpLead', v)));
		const speeds = speedList();
		if (speeds.length) {
			const now = R.api.getSpeed();
			body.appendChild(ui.row(...speeds.map(v => ui.button(v + 'x', () => (R.api.setSpeed(v), refreshUi()), {active: Math.abs(now - v) < 1e-3, title: t('r.setSpeed', {v})}))));
		}
		body.appendChild(ui.toggle(t('f.playback.pauseOnMistakes'), s.pauseOnMistakes, v => R.setPath('playback.pauseOnMistakes', v)));
		if (s.pauseOnMistakes) {
			const grid = ui.h('div', {class: 'blp-r-grid'});
			for (const kind of ['miss', 'bad', 'bomb', 'wall']) grid.appendChild(ui.toggle(t('f.playback.pauseOn.' + kind), s.pauseOn[kind], v => R.setPath('playback.pauseOn.' + kind, v)));
			body.appendChild(grid);
		}
		body.appendChild(ui.toggle(t('f.playback.persistSpeed'), s.persistSpeed, v => R.setPath('playback.persistSpeed', v)));
		body.appendChild(ui.toggle(t('f.playback.persistJd'), s.persistJd, v => R.setPath('playback.persistJd', v)));
		body.appendChild(
			ui.toggle(t('f.playback.slowOnLowAcc'), s.slowOnLowAcc, v => {
				R.setPath('playback.slowOnLowAcc', v);
				R.official.set('autoSpeedControls', v);
			})
		);
		if (s.slowOnLowAcc) {
			body.appendChild(ui.range(t('f.playback.lowAccThreshold'), {min: 60, max: 115, step: 1, value: s.lowAccThreshold}, v => R.setPath('playback.lowAccThreshold', v)));
		}
	}

	function renderTimeline(body) {
		const ui = R.ui;
		const s = cfg();
		body.appendChild(ui.toggle(t('f.playback.bookmarksOnTimeline'), s.bookmarksOnTimeline, v => R.setPath('playback.bookmarksOnTimeline', v)));
		const list = ui.h('div', {class: 'blp-r-list'});
		if (!pb.bookmarks.items.length) list.appendChild(ui.hint(t('r.noBookmarks')));
		for (const b of pb.bookmarks.items) {
			list.appendChild(
				ui.h(
					'div',
					{class: 'blp-r-list-item'},
					ui.button(U.formatTime(b.t, false), () => R.api.seek(b.t), {title: t('common.jump')}),
					ui.input(b.note, {
						placeholder: t('common.notes'),
						onChange: v => {
							b.note = v.slice(0, 500);
							saveBookmarks();
							drawTimeline();
						},
					}),
					ui.button('✕', () => removeBookmark(b), {title: t('common.delete')})
				)
			);
		}
		body.appendChild(list);
		body.appendChild(ui.row(ui.button(t('r.addBookmark'), () => addBookmark(), {icon: 'fas fa-bookmark', disabled: !pb.bookmarks.key})));
	}

	R.playback = {frameStep, jumpMistake, mistakeLabel, addBookmark, loop: () => pb.loop, setLoop, setLoopA, setLoopB, clearLoop, toggleReverse, drawTimeline};

	R.register({
		name: 'playback',
		init(c) {
			ctx = c;
			R.api.onJdInput(v => cfg().persistJd && R.setRuntime('lastJd', v));
			R.on('songstart', restoreSpeedAndJd);
			R.on('overlays', drawTimeline);
			R.on('replayunload', () => {
				stopReverse();
				clearLoop(true);
				pb.bookmarks = {key: null, title: '', scoreId: null, items: []};
				pb.restoredFor = null;
			});
			R.on('note', onNote);
			R.addHotkey('frameBack', () => frameStep(-1), {repeat: true, replayOnly: true});
			R.addHotkey('frameForward', () => frameStep(1), {repeat: true, replayOnly: true});
			R.addHotkey('reverse', toggleReverse);
			R.addHotkey('nextMistake', () => jumpMistake(1));
			R.addHotkey('prevMistake', () => jumpMistake(-1));
			R.addHotkey('loopCycle', loopCycle);
			R.addHotkey('loopClear', () => clearLoop());
			R.addHotkey('addBookmark', () => addBookmark());
			R.addHotkey('nextBookmark', nextBookmark);
			const playlistStep = dir => {
				const pl = ctx.playlist();
				const fn = pl && (dir > 0 ? pl.next : pl.previous);
				if (!fn) return R.api.notify(t('r.noPlaylist'), 'fas fa-list');
				Promise.resolve(fn.call(pl)).catch(() => {});
				R.api.notify(t(dir > 0 ? 'r.nextReplay' : 'r.prevReplay'), dir > 0 ? 'fas fa-forward-step' : 'fas fa-backward-step');
			};
			R.onCommand('nextReplay', () => playlistStep(1));
			R.onCommand('prevReplay', () => playlistStep(-1));
			R.ui.addSettingsSection({id: 'playback', order: 50, title: () => t('r.sect.playback'), render: renderPlayback});
			R.ui.addSettingsSection({id: 'timeline', order: 60, title: () => t('r.sect.timeline'), render: renderTimeline});
			window.addEventListener('resize', U.debounce(drawTimeline, 200));
		},
		onReady() {
			pb.lastKnownSpeed = R.api.getSpeed();
			R.official.onChange(() => {
				linkSlowMo('official');
				if (R.api.setSlowWindows) hookOfficialSlowMo();
			});
			onOwnSettings();
			hookOfficialSlowMo();
			if (R.api.isPlaying()) restoreSpeedAndJd();
		},
		onSettings() {
			if (!ctx) return;
			if (!R.active()) stopReverse();
			onOwnSettings();
			hookOfficialSlowMo();
			drawTimeline();
		},
		onReplay(info) {
			loadBookmarks(info);
			if (R.api.isPlaying()) restoreSpeedAndJd();
			setTimeout(hookOfficialSlowMo, 300);
			setTimeout(drawTimeline, 500);
		},
		tick(frame) {
			const L = pb.loop;
			if (L.a !== null && L.b !== null && frame.playing && frame.time >= L.b && !R.api.seekBusy()) {
				R.api.seek(Math.max(0, L.a - (Number(cfg().loopPreRoll) || 0)));
			}
		},
		maintain() {
			watchOfficialSpeed();
			if (pb.tl && !pb.tl.marks.isConnected) drawTimeline();
		},
	});
})();
