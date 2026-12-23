(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || !R.math || R.viewer) return;
	const U = window.BLP.utils;
	const {api, official} = R;

	const HIT_RECORD = 48;
	const EVENT_SCORES = [0, -2, -3, -4];
	const WALL_SCORE = -5;
	const FRAME_BYTES = 92;
	const NOTES_PART = 2;
	const NOTE_BYTES = 16;
	const CUT_BYTES = 72;
	const VIEWER_FOV = 80;
	const OFFICIAL_HITSOUND_GAIN = 0.3;

	let b = null;
	let core = null;

	const view = (R.viewer = {
		get bsr() {
			return b;
		},
		hasBadCutSound: true,
	});

	const rep = {load: null, ready: false, started: false, complete: false, notes: [], frames: null, heads: null, bytesFor: null};

	function openReplay() {
		const load = b.load;
		return load && load.session && !load.preview && load.info && load.info.replay ? load : null;
	}

	function buildNotes() {
		const end = (api.duration() || 0) + 3600;
		const data = b.player.hit_scores(end, end * 2) || [];
		const notes = [];
		for (let i = 0; i + HIT_RECORD <= data.length; i += HIT_RECORD) {
			const [kind, part] = [data[i], data[i + 1]];
			const [pre, acc, post] = [data[i + 12], data[i + 13], data[i + 16]];
			const [center, , before, , after, fixed] = data.slice(i + 19, i + 25);
			notes.push({
				time: data[i + 3],
				score: kind === 0 ? pre + acc + post + fixed : EVENT_SCORES[kind],
				eventType: kind,
				isBlock: part !== 3,
				isChain: part === 1 || part === 2,
				max: part === 3 ? 0 : center + before + after + fixed,
				event: data[i + 2],
				pre,
				post,
				acc,
				cutInfo: {saberType: data[i + 38] === 1 ? 1 : 0},
				position: [data[i + 28], data[i + 29], data[i + 30]],
				cutPoint: [data[i + 31], data[i + 32], data[i + 33]],
			});
		}
		for (const m of parseJson(b.player.timeline(), {}).markers || []) {
			if (m.type === 'wall') notes.push({time: m.time, score: WALL_SCORE, eventType: 0, isBlock: false, cutInfo: null});
		}
		return notes.sort((x, y) => x.time - y.time);
	}

	function parseJson(text, fallback) {
		try {
			return JSON.parse(text) || fallback;
		} catch (e) {
			return fallback;
		}
	}

	async function replayBytes(load) {
		const {score, opened, files} = load.loader;
		const file = files && files[0];
		if (file && file.arrayBuffer) return file.arrayBuffer();
		const url = (score && score.replay) || (opened && (opened.link || opened.bsor));
		if (!url) throw new Error('no replay file');
		const res = await fetch(url);
		if (!res.ok) throw new Error('HTTP ' + res.status);
		return res.arrayBuffer();
	}

	async function loadFrames(load) {
		rep.bytesFor = load;
		try {
			const {framesAt, frameCount} = load.info.replay;
			const data = new DataView(await replayBytes(load));
			if (b.load !== load) return;
			const start = framesAt + 4;
			const count = Math.min(frameCount, Math.floor((data.byteLength - start) / FRAME_BYTES));
			const heads = new Float32Array(count * 7);
			const frames = new Array(count);
			for (let i = 0; i < count; i++) {
				const at = start + i * FRAME_BYTES;
				frames[i] = {time: data.getFloat32(at, true)};
				for (let k = 0; k < 7; k++) heads[i * 7 + k] = data.getFloat32(at + 8 + k * 4, true);
			}
			rep.frames = frames;
			rep.heads = heads;
			rep.events = readNoteEvents(data, start + frameCount * FRAME_BYTES);
			placeNotes();
		} catch (e) {
			R.log.warn('recorded frames unavailable: orbit and follow use the middle of the play space', e);
		}
	}

	function readNoteEvents(data, at) {
		if (at + 5 > data.byteLength || data.getUint8(at) !== NOTES_PART) return [];
		const events = new Array(data.getInt32(at + 1, true));
		at += 5;
		for (let i = 0; i < events.length; i++) {
			events[i] = {id: data.getInt32(at, true), time: data.getFloat32(at + 4, true)};
			const type = data.getInt32(at + 12, true);
			at += NOTE_BYTES + (type === 0 || type === 1 ? CUT_BYTES : 0);
		}
		return events;
	}

	function placeNotes() {
		if (!rep.events.length) return;
		for (const n of rep.notes) {
			const event = rep.events[n.event];
			if (event) {
				n.lineIndex = Math.floor(event.id / 1000) % 10;
				n.lineLayer = Math.floor(event.id / 100) % 10;
				n.order = n.event;
			} else {
				n.order = api.noteIndexAt(rep.events, n.time) + 0.5;
			}
		}
		R.emit('notes');
	}

	function frameIndexAt(time) {
		return api.noteIndexAt(rep.frames, time);
	}

	view.replayInfo = function () {
		const load = openReplay();
		if (!load) return null;
		const i = load.info.replay;
		const score = load.loader.score || {};
		return {
			replay: i,
			notes: rep.notes,
			key: [i.playerId, i.hash, i.difficulty, i.mode, score.timeset || i.timestamp].map(v => String(v || '')).join('_'),
			title: `${i.playerName || '?'} – ${i.songName || '?'} (${i.difficulty || ''})`,
			playerName: i.playerName || '',
			songName: i.songName || '',
			difficulty: i.difficulty || '',
			scoreId: api.scoreId(),
		};
	};

	const framesComplete = () => !!parseJson(b.player.replay_status(), {}).framesComplete;

	function watchReplay() {
		if (b.load !== rep.load) {
			const had = rep.ready;
			Object.assign(rep, {load: b.load, ready: false, started: false, complete: false, notes: [], frames: null, heads: null, events: []});
			if (had) core.replayUnloaded();
		}
		const load = openReplay();
		if (!load) return;
		if (!rep.ready) {
			rep.notes = buildNotes();
			if (!rep.notes.length) return;
			rep.complete = framesComplete();
			rep.ready = true;
			core.replayLoaded();
			loadFrames(load);
		} else if (!rep.complete && framesComplete()) {
			rep.complete = true;
			rep.notes = buildNotes();
			if (R.replayInfo) R.replayInfo.notes = rep.notes;
			placeNotes();
			R.frame.seeked = true;
		}
		if (!rep.started && load.started) {
			rep.started = true;
			core.songStarted();
		}
	}

	const actions = () => b.ui.actions;

	api.song = () => null;
	api.duration = () => actions().duration() || 0;
	api.time = () => (render.active ? render.time : R.frame.fresh ? R.frame.time : actions().currentTime() || 0);
	api.rate = () => Number(b.song.speed) || 0;
	api.isPlaying = () => !render.active && !!actions().playing();
	api.play = () => {
		if (!api.isPlaying()) b.ui.togglePlayback();
	};
	api.pause = () => {
		if (api.isPlaying()) b.ui.togglePlayback();
	};
	api.seekBusy = () => false;
	api.seek = function (time) {
		if (!openReplay()) return false;
		const t = U.clamp(Number(time) || 0, 0, Math.max(0, api.duration() - 0.02));
		b.ui.seek(t);
		R.frame.fresh = false;
		R.frame.seeked = true;
		R.emit('seek', t);
		return true;
	};
	api.getSpeed = () => Number(b.ui.speed.base) || 1;
	api.setSpeed = function (value, {internal = false} = {}) {
		const v = U.round(U.clamp(Number(value) || 0, 0, 2), 4);
		b.ui.speed.set(v);
		R.emit('speed', {value: v, internal});
	};

	api.getJd = () => {
		const v = parseFloat(b.gameView.urlParam());
		return isFinite(v) ? v : null;
	};
	api.setJd = v => {
		b.gameView.slide(Number(v), false);
		b.gameView.slide(Number(v), true);
		jd.last = api.getJd();
	};
	const jd = {last: null, load: null, listeners: []};
	api.onJdInput = fn => jd.listeners.push(fn);
	function watchJd() {
		const now = api.getJd();
		if (jd.load !== b.load) jd.load = b.load;
		else if (now !== null && now !== jd.last && rep.started) jd.listeners.forEach(fn => fn(now));
		jd.last = now;
	}

	api.setSlowWindows = windows => (slow.windows = windows);
	const slow = {windows: [], on: false};

	function slowDown(time) {
		if (!slow.windows.length && !slow.on) return;
		if (render.active || !api.isPlaying()) return;
		const span = slow.windows.find(([start, end]) => time >= start && time <= end);
		let speed = b.ui.speed.effectiveSpeed();
		if (span) {
			const factor = Math.max(0.01, parseFloat(b.settings.get('speedSlow') || 0.2));
			const ease = Math.abs(parseFloat(b.settings.get('offsetSlowBeginning') || 0)) / 3;
			const k = ease > 0 ? Math.min(1, (time - span[0]) / ease) : 1;
			speed = Math.min(speed, api.getSpeed() * (1 + (factor - 1) * k));
		}
		if ((span || slow.on) && Math.abs(api.rate() - speed) > 1e-4) actions().setSpeed(speed);
		slow.on = !!span;
	}

	api.replay = () => (R.replayInfo ? {info: R.replayInfo.replay, frames: rep.frames} : null);
	api.notes = () => rep.notes;
	api.scoreId = () => {
		const score = b.load && b.load.loader && b.load.loader.score;
		return (score && score.id && String(score.id)) || new URLSearchParams(location.search).get('scoreId');
	};
	api.hitsoundVolume = () => {
		const gain = b.hitSounds && b.hitSounds.gain && b.hitSounds.gain.gain;
		return gain ? gain.value / OFFICIAL_HITSOUND_GAIN : 0;
	};
	api.notify = function (text, icon = 'fas fa-star') {
		if (R.settings && !R.settings.general.showToasts) return;
		b.ui.notify(text, R.ui.iconName(icon));
	};

	official.all = () => b.settings.settings;
	official.get = key => b.settings.get(key);
	official.input = () => null;
	official.set = (key, value) => {
		if (b.settings.get(key) !== value) b.settings.set(key, value);
	};
	official.onChange = fn => b.settings.onChange(() => fn(b.settings.settings));

	const render = {active: false, time: 0, fresh: false};
	const frames = {dt: 0, shot: null};

	function hookFrames() {
		const {player, cameras} = b;
		const setClock = player.set_frame_clock;
		player.set_frame_clock = now => {
			render.active = now !== undefined;
			render.fresh = render.active;
			return setClock(now);
		};

		const update = cameras.update.bind(cameras);
		cameras.update = dt => {
			frames.dt = dt;
			moveCamera(dt, update);
		};
		rig.refresh = () => update(0);

		const draw = player.frame;
		player.frame = time => {
			render.time = time;
			if (!render.active || render.fresh) {
				render.fresh = false;
				core.tick(performance.now(), frames.dt * 1000);
				slowDown(R.frame.time);
			}
			const shot = !render.active && frames.shot;
			const drawn = shot ? shot(draw, time) : draw(time);
			core.tock();
			return drawn;
		};
	}

	const free = {scale: 1, lock: false};
	const rig = (R.cameraRig = {
		mirrorsOfficial: false,
		ready: () => !!b,
		isCanvas: el => !!el && el === canvas(),
		refresh: () => {},
		read(out) {
			if (b.cameras.active()) {
				const [x, y, z, qx, qy, qz, qw] = b.player.camera_state();
				out.pos.set(x, y, -z);
				out.quat.set(-qx, -qy, qz, qw);
				return out;
			}
			const p = b.cameras.getPose();
			out.pos.set(p.px, p.py, p.pz);
			out.quat.setFromEuler(euler.set(p.rx, p.ry, 0));
			return out;
		},
		write(pos, quat) {
			euler.setFromQuaternion(quat);
			b.cameras.setPose({px: pos.x, py: pos.y, pz: pos.z, rx: euler.x, ry: euler.y});
			rig.refresh();
		},
		hold() {},
		release() {},
		headPos(out) {
			const i = headIndex();
			return i < 0 ? null : out.set(rep.heads[i], rep.heads[i + 1], -rep.heads[i + 2]);
		},
		headQuat(out) {
			const i = headIndex();
			return i < 0 ? null : out.set(-rep.heads[i + 3], -rep.heads[i + 4], rep.heads[i + 5], rep.heads[i + 6]);
		},
		getFov: () => (b.cameras.active() ? b.player.camera_state()[7] : b.cameras.fovOverride) || 0,
		setFov(v) {
			b.cameras.fovOverride = v === VIEWER_FOV ? null : v;
		},
		setFreeCamera(speed, lock) {
			free.scale = speed / 3.25;
			free.lock = lock;
			if (!lock && document.pointerLockElement === canvas()) document.exitPointerLock();
		},
		isPov: () => b.cameras.active(),
		setPov(on) {
			b.cameras.setPov(on, true);
			pov.last = on;
		},
		watch({povChanged, takeOver}) {
			pov.changed = povChanged;
			pov.last = rig.isPov();
			for (const name of ['preset', 'restore', 'toHead']) {
				const orig = b.cameras[name].bind(b.cameras);
				b.cameras[name] = (...args) => {
					takeOver();
					return orig(...args);
				};
			}
			window.addEventListener('keydown', e => {
				if (e.shiftKey && ['KeyQ', 'KeyR', 'KeyE'].includes(e.code) && !U.isTypingTarget(e.target)) takeOver();
			});
			installPointerLock();
		},
	});
	const euler = new R.math.Euler();
	const pov = {last: false, changed: null};
	const canvas = () => document.getElementById('view');

	function headIndex() {
		return rep.heads && rep.heads.length ? Math.max(0, frameIndexAt(api.time())) * 7 : -1;
	}

	function moveCamera(dt, update) {
		if (free.scale === 1 || !R.active() || !R.camera || R.camera.mode !== 'default') return update(dt);
		const from = b.cameras.getPose();
		update(dt);
		const to = b.cameras.getPose();
		if (from.px === to.px && from.py === to.py && from.pz === to.pz) return;
		const flown = k => from[k] + (to[k] - from[k]) * free.scale;
		b.cameras.setPose({px: flown('px'), py: flown('py'), pz: flown('pz')});
		update(0);
	}

	function watchPov() {
		const on = rig.isPov();
		if (on === pov.last) return;
		pov.last = on;
		if (pov.changed) pov.changed(on);
	}

	function installPointerLock() {
		const el = canvas();
		el.addEventListener('mousedown', e => {
			if (e.button === 0 && free.lock && !rig.isPov() && document.pointerLockElement !== el) Promise.resolve(el.requestPointerLock()).catch(() => {});
		});
		window.addEventListener('mousemove', e => {
			if (document.pointerLockElement !== el || !R.camera || R.camera.mode !== 'default') return;
			const p = b.cameras.getPose();
			b.cameras.setPose({rx: U.clamp(p.rx - e.movementY * 0.002, -Math.PI / 2, Math.PI / 2), ry: p.ry - e.movementX * 0.002});
		});
	}

	view.capture = function (width, height) {
		if (view.capturing) return Promise.reject(new Error('A screenshot is already being taken'));
		return new Promise((resolve, reject) => {
			const {player} = b;
			const src = canvas();
			const w = Math.round((width || src.width) / 2) * 2;
			const h = Math.round((height || src.height) / 2) * 2;
			const out = document.createElement('canvas');
			out.width = w;
			out.height = h;
			const g = out.getContext('2d', {willReadFrequently: true});
			const started = performance.now();
			const {resize} = player;
			let readBack = 0;
			const done = (fn, value) => {
				clearTimeout(timer);
				player.resize = resize;
				frames.shot = null;
				view.capturing = false;
				if (R.hud) R.hud.refresh();
				fn(value);
			};
			const timer = setTimeout(() => {
				if (readBack) player.stop_video_frames();
				done(reject, new Error('Screenshot timed out'));
			}, 20000);
			view.capturing = true;
			if (R.hud) R.hud.refresh();
			frames.shot = (draw, time) => {
				if (src.width !== w || src.height !== h) Object.assign(src, {width: w, height: h});
				resize(w, h);
				player.resize = () => {};
				if (readBack === 1) player.start_video_frames(1);
				const row = readBack ? player.video_frame_row() : 0;
				const drawn = draw(time);
				if (drawn === false && performance.now() - started < 10000) return drawn;
				if (!readBack) {
					g.drawImage(src, 0, 0, w, h);
					if (!isBlank(g, w, h)) done(resolve, out);
					else readBack = 1;
				} else if (++readBack === 3) {
					frames.shot = null;
					const buffer = player.take_video_frame();
					if (!buffer) {
						player.stop_video_frames();
						done(reject, new Error('Screenshot failed'));
						return drawn;
					}
					buffer.mapAsync(1).then(
						() => {
							g.putImageData(imageFromNv12(new Uint8Array(buffer.getMappedRange()), row, w, h), 0, 0);
							buffer.unmap();
							player.stop_video_frames();
							done(resolve, out);
						},
						e => done(reject, e)
					);
				}
				return drawn;
			};
		});
	};

	function isBlank(g, w, h) {
		const {data} = g.getImageData(0, h >> 1, w, 1);
		return !data.some(v => v !== 0);
	}

	function imageFromNv12(src, row, w, h) {
		const img = new ImageData(w, h);
		const out = img.data;
		for (let y = 0; y < h; y++) {
			const uvRow = (h + (y >> 1)) * row;
			for (let x = 0; x < w; x++) {
				const l = 1.164 * (src[y * row + x] - 16);
				const u = src[uvRow + (x & ~1)] - 128;
				const v = src[uvRow + (x | 1)] - 128;
				const o = (y * w + x) * 4;
				out[o] = l + 1.793 * v;
				out[o + 1] = l - 0.213 * u - 0.533 * v;
				out[o + 2] = l + 2.112 * u;
				out[o + 3] = 255;
			}
		}
		return img;
	}

	function whenReady() {
		return new Promise(resolve => {
			const check = () => {
				const x = window.__bsr;
				if (!window.__bsrReady || !x || !x.player || !x.ui || !x.cameras || !x.settings || !x.song || !x.gameView) return false;
				b = x;
				resolve();
				return true;
			};
			if (check()) return;
			const timer = setInterval(() => check() && clearInterval(timer), 100);
		});
	}

	view.start = async function (hooks) {
		await whenReady();
		core = hooks;
		R.on('ready', () => {
			hookFrames();
			const guarded = fn => {
				let failed = false;
				return () => {
					try {
						fn();
					} catch (e) {
						if (!failed) R.log.warn('viewer watcher failed', e);
						failed = true;
					}
				};
			};
			setInterval(guarded(watchReplay), 200);
			setInterval(guarded(watchPov), 100);
			setInterval(guarded(watchJd), 500);
		});
		return {
			THREE: R.math,
			bsr: b,
			get canvas() {
				return canvas();
			},
			scene: null,
			state: () => ({}),
			songControls: () => null,
			playlist: () => ({next: () => b.ui.next(), previous: () => b.ui.previous()}),
		};
	};
})();
