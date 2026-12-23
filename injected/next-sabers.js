(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || !R.viewer || R.module('sabers')) return;
	const T = window.BLP.saberTrail;
	const t = (k, v) => R.t(k, v);

	const KIND = 'saber';
	const SETTING = 'visuals.sabers.customTrail';
	const OWN = '';
	const DONE = 2;
	const STEP_MS = 6;
	const TIMEOUT_MS = 120000;
	const CHECK_MS = 250;
	const CHIRALITY = /^(Vertical|Horizontal|Inverse|Inverted)(?=Standard$)/;

	let b = null;
	const st = {
		loading: OWN,
		installed: OWN,
		failed: null,
		seen: OWN,
		serial: 0,
		busy: false,
	};

	const ownTrail = () => !R.active() || R.settings.visuals.sabers.customTrail;
	const model = () => b.customModels && b.customModels[KIND];

	const colors = {chosen: [null, null], asked: false, schemes: null, load: null, map: null};

	function chosenColors(json) {
		try {
			const c = JSON.parse(json);
			colors.chosen = [T.fromHex(c.saberA), T.fromHex(c.saberB)];
		} catch (e) {
			colors.chosen = [null, null];
		}
	}

	async function getJson(url) {
		const res = await fetch(url);
		if (!res.ok) throw new Error('HTTP ' + res.status);
		return JSON.parse((await res.text()).trim());
	}

	async function readMap(load) {
		const {folderUrl, mode, difficulty} = load.loader;
		if (!folderUrl) return {known: false};
		const standard = String(mode).replace(CHIRALITY, '');
		const capability = JSON.parse(b.player.map_chroma_capability()) || {};
		const [info, map] = await Promise.all([getJson(folderUrl + 'info.dat'), capability.active ? getJson(`${folderUrl}${standard}/${difficulty}.dat`) : null]);
		return {known: true, chroma: !!map && T.colorsNotes(map), colors: T.mapColors(info, standard, difficulty)};
	}

	function saberColors() {
		if (!colors.asked) {
			colors.asked = true;
			getJson('assets/color-schemes.json').then(
				list => (colors.schemes = list),
				e => {
					R.log.warn('environment colors unavailable', e);
					colors.schemes = [];
				}
			);
		}
		const load = b.load;
		if (colors.load !== load) {
			Object.assign(colors, {load, map: null});
			const done = map => colors.load === load && (colors.map = map);
			(load && load.loader ? readMap(load) : Promise.resolve({known: false})).then(done, e => {
				R.log.warn('map colors unavailable', e);
				done({known: false});
			});
		}
		const map = colors.map;
		if (!map || !colors.schemes) return undefined;
		if (map.chroma) return [null, null];
		const environment = T.schemeColors(colors.schemes, b.env);
		return [0, 1].map(i => colors.chosen[i] || (map.known ? map.colors[i] || environment[i] : null));
	}

	function wanted() {
		if (ownTrail()) return OWN;
		const get = key => b.settings.get(key);
		if (get('trailType') !== 'bright') return '[[],[]]';
		const saber = saberColors();
		return saber && gameTrails(saber);
	}

	const gameTrails = saber => JSON.stringify(T.gameTrails({length: b.settings.get('gameTrailLength'), width: b.settings.get('trailWidth'), colors: saber}));

	function hookEngine() {
		const {player} = b;
		const {custom_begin: begin, custom_step: step, custom_cancel: cancel, custom_clear: clear, set_colors: setColors} = player;
		player.custom_begin = (kind, pack) => {
			if (kind !== KIND) return begin(kind, pack);
			st.serial++;
			let key = wanted();
			if (key === undefined) key = gameTrails([]);
			const changed = key !== OWN && T.withTrails(pack, JSON.parse(key));
			st.loading = changed ? key : OWN;
			st.failed = key !== OWN && !changed ? key : null;
			if (st.failed) R.log.warn("this saber's trail can't be changed");
			return begin(kind, changed || pack);
		};
		player.custom_step = (kind, ms) => {
			const result = step(kind, ms);
			if (kind === KIND && result === DONE) {
				st.installed = st.loading;
				R.ui.refresh(false);
			}
			return result;
		};
		player.custom_cancel = kind => {
			if (kind === KIND) st.serial++;
			return cancel(kind);
		};
		player.custom_clear = kind => {
			if (kind === KIND) st.serial++;
			return clear(kind);
		};
		player.set_colors = json => {
			chosenColors(json);
			return setColors(json);
		};
		b.colors.apply();
	}

	const pause = () => new Promise(resolve => setTimeout(resolve, 0));

	async function reinstall(record, key) {
		st.busy = true;
		try {
			b.player.custom_begin(KIND, new Uint8Array(record.pack));
			const mine = st.serial;
			const until = performance.now() + TIMEOUT_MS;
			while (b.player.custom_step(KIND, STEP_MS) !== DONE) {
				await pause();
				if (mine !== st.serial) return;
				if (performance.now() > until) {
					b.player.custom_cancel(KIND);
					throw new Error('timed out');
				}
			}
		} catch (e) {
			st.failed = key;
			R.log.warn("couldn't change the saber's trail", e);
		} finally {
			st.busy = false;
		}
	}

	function check(now) {
		const m = model();
		if (st.busy || !m || !m.active || m.state !== 'active') return;
		const key = wanted();
		if (key === undefined || key === st.installed || key === st.failed) return;
		if (key !== st.seen && !now) st.seen = key;
		else reinstall(m.active, (st.seen = key));
	}

	const toggle = () => R.ui.toggle(t('f.' + SETTING), ownTrail(), on => R.setPath(SETTING, on), t('r.customTrailHint'));

	function render(body) {
		body.appendChild(toggle());
		body.appendChild(R.ui.hint(t(st.failed && !ownTrail() ? 'r.customTrailFailed' : 'r.customTrailHint')));
	}

	function officialRow() {
		const input = document.querySelector('#customModel-saber .switch input');
		return input && input.closest('.row');
	}

	R.register({
		name: 'sabers',
		init(ctx) {
			b = ctx.bsr;
			if (!model() || !b.player.custom_begin) return;
			hookEngine();
			setInterval(() => {
				try {
					check(false);
				} catch (e) {
					R.log.warn('saber trail check failed', e);
				}
			}, CHECK_MS);
			R.ui.addSettingsSection({id: 'sabers', order: 20, title: () => t('r.sect.customSabers'), render});
			R.ui.addOfficialRow({id: 'blp-custom-trail', after: officialRow, render: toggle, update: el => (el.querySelector('input').checked = ownTrail())});
		},
		onSettings() {
			if (b) check(true);
		},
	});
})();
