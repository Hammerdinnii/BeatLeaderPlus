const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

require(path.resolve(__dirname, '..', '..', 'lib/saber-trail.js'));
const T = globalThis.BLP.saberTrail;

function makePack(header, data) {
	const json = new TextEncoder().encode(JSON.stringify(header));
	const start = Math.ceil((16 + json.length) / 16) * 16;
	const out = new Uint8Array(start + data.length);
	out.set(new TextEncoder().encode('BSRVIVPK'));
	new DataView(out.buffer).setUint32(8, 21, true);
	new DataView(out.buffer).setUint32(12, json.length, true);
	out.set(json, 16);
	out.set(data, start);
	return out;
}
function readPack(pack) {
	const length = new DataView(pack.buffer, pack.byteOffset).getUint32(12, true);
	return {version: new DataView(pack.buffer, pack.byteOffset).getUint32(8, true), header: JSON.parse(new TextDecoder().decode(pack.subarray(16, 16 + length))), data: pack.subarray(Math.ceil((16 + length) / 16) * 16)};
}
const own = () => [{material: 'custom-saber/trail/0/0', bottom: [0, 0, 0.0038], top: [0, 0, 1.0087], kind: {Frames: {length: 16, granularity: 70, white_step: 0}}}];
const header = {version: 21, saber: {name: 'Test', sides: ['left', 'right'], trails: [own(), own()]}, sections: {textures: {offset: 0, len: 7}}, windows_crc: 4294967295};
const data = Uint8Array.from({length: 50}, (_, i) => i * 5);

test('replaces only the trails, whatever the header length becomes', () => {
	const pack = makePack(header, data);
	for (const trails of [[[], []], T.gameTrails({length: 24, width: 100, colors: [[0.8, 0.1, 0.1], [0.1, 0.5, 0.8]]}), [own().concat(own(), own()), []]]) {
		const {version, header: h, data: d} = readPack(T.withTrails(pack, trails));
		assert.equal(version, 21);
		assert.deepEqual(h.saber.trails, trails);
		assert.deepEqual(d, data);
		assert.deepEqual({...h, saber: {...h.saber, trails: header.saber.trails}}, header);
	}
	assert.deepEqual(readPack(pack).header, header, 'the original is untouched');
	const big = new Uint8Array(pack.length + 8);
	big.set(pack, 8);
	assert.deepEqual(readPack(T.withTrails(big.subarray(8), [[], []])).data, data);
});

test("leaves packs alone that it doesn't know", () => {
	assert.equal(T.withTrails(new Uint8Array(4), [[], []]), null);
	assert.equal(T.withTrails(makePack({version: 21, note: {}}, data), [[], []]), null);
	assert.equal(T.withTrails(makePack({version: 21, saber: {name: 'x'}}, data), [[], []]), null);
	const other = makePack(header, data);
	other[0] = 65;
	assert.equal(T.withTrails(other, [[], []]), null);
});

test("draws the game's trail with the viewer's length, width and the saber's color", () => {
	const [[left], [right]] = T.gameTrails({length: 24, width: 100, colors: [[1, 0.5, 0], null]});
	assert.equal(left.material, null);
	assert.deepEqual([left.bottom, left.top], [[0, 0, 0], [0, 0, 1]]);
	assert.equal(left.kind.Timed.duration, 0.4);
	assert.deepEqual(left.kind.Timed.color, {Saber: 0});
	assert.deepEqual(right.kind.Timed.color, {Saber: 1});
	const [r, g, blue, a] = left.kind.Timed.multiplier;
	assert.equal(r, 1);
	assert.ok(Math.abs(g * 0.5 - 0.2140411) < 1e-6, 'half brightness in linear light');
	assert.deepEqual([blue, a], [0, 1]);
	assert.equal(new Set(right.kind.Timed.multiplier.slice(0, 3)).size, 1, 'an unknown color keeps its hue');
	const [[t]] = T.gameTrails({length: 60, width: 25});
	assert.equal(t.kind.Timed.duration, 1);
	assert.equal(t.bottom[2], 0.75, 'from the tip');
	assert.equal(T.gameTrails({length: 9999})[0][0].kind.Timed.duration, 2);
	assert.equal(T.gameTrails({length: undefined, width: null})[0][0].kind.Timed.duration, 0.4);
	assert.equal(T.gameTrails({length: 0})[0][0].kind.Timed.duration, 1 / 60);
});

test("reads the map's saber colors from both Info.dat formats", () => {
	const v2 = (custom, extra, schemes) => ({_colorSchemes: schemes, _difficultyBeatmapSets: [{_beatmapCharacteristicName: 'Standard', _difficultyBeatmaps: [{_difficulty: 'Hard'}, {_difficulty: 'ExpertPlus', _customData: custom, ...extra}]}]});
	const red = {r: 1, g: 0, b: 0.5};
	assert.deepEqual(T.mapColors(v2({_colorLeft: red}), 'Standard', 'ExpertPlus'), [[1, 0, 0.5], null]);
	assert.deepEqual(T.mapColors(v2({_colorRight: {r: '0.25', g: '1', b: '0'}}), 'Standard', 'ExpertPlus'), [null, [0.25, 1, 0]]);
	assert.deepEqual(T.mapColors(v2({_colorLeft: red}), 'Standard', 'Hard'), [null, null]);
	assert.deepEqual(T.mapColors(v2({_colorLeft: red}), 'OneSaber', 'ExpertPlus'), [null, null]);
	const scheme = {useOverride: true, colorScheme: {saberAColor: {r: 0, g: 1, b: 0, a: 1}, saberBColor: {r: 0, g: 0, b: 1, a: 1}}};
	assert.deepEqual(T.mapColors(v2({_colorLeft: red}, {_beatmapColorSchemeIdx: 0}, [scheme]), 'Standard', 'ExpertPlus'), [[0, 1, 0], [0, 0, 1]]);
	assert.deepEqual(T.mapColors(v2({_colorLeft: red}, {_beatmapColorSchemeIdx: 0}, [{...scheme, useOverride: false}]), 'Standard', 'ExpertPlus'), [[1, 0, 0.5], null]);
	const v4 = {version: '4.0.0', colorSchemes: [{overrideNotes: true, saberAColor: '#FF000080', saberBColor: '00FF00FF'}, {overrideNotes: false, saberAColor: '#FFFFFFFF'}], difficultyBeatmaps: [{characteristic: 'Standard', difficulty: 'Easy', beatmapColorSchemeIdx: 0}, {characteristic: 'Standard', difficulty: 'Hard', beatmapColorSchemeIdx: 1}]};
	assert.deepEqual(T.mapColors(v4, 'Standard', 'Easy'), [[1, 0, 0], [0, 1, 0]]);
	assert.deepEqual(T.mapColors(v4, 'Standard', 'Hard'), [null, null]);
});

test("finds the environment's colors in the viewer's list", () => {
	const list = [{id: 'thefirst', saberAColor: '#ff0000', saberBColor: '#0000ff', also: ['Big Mirror', 'Triangle']}, {id: 'kda', saberAColor: '#00ff00', saberBColor: '#ffffff'}];
	assert.deepEqual(T.schemeColors(list, 'kda'), [[0, 1, 0], [1, 1, 1]]);
	assert.deepEqual(T.schemeColors(list, 'bigmirror'), [[1, 0, 0], [0, 0, 1]]);
	assert.deepEqual(T.schemeColors(list, 'unknown'), [null, null]);
	assert.deepEqual(T.schemeColors(null, 'kda'), [null, null]);
	assert.ok(T.schemeColors([], 'classic')[0]);
});

test('knows when a map colors its notes, not just its lights', () => {
	assert.equal(T.colorsNotes({_notes: [{_time: 1}, {_time: 2, _customData: {_color: [1, 0, 0]}}]}), true);
	assert.equal(T.colorsNotes({colorNotes: [{b: 1, customData: {color: [1, 0, 0]}}]}), true);
	assert.equal(T.colorsNotes({colorNotes: [{b: 1, customData: {animation: {color: 'rainbow'}}}]}), true);
	assert.equal(T.colorsNotes({customData: {customEvents: [{t: 'AnimateTrack', d: {track: 'a', color: [[1, 1, 1, 1, 0]]}}]}}), true);
	assert.equal(T.colorsNotes({colorNotes: [{b: 1}], basicBeatmapEvents: [{customData: {color: [1, 0, 0]}}], obstacles: [{customData: {color: [1, 1, 1]}}]}), false);
	assert.equal(T.colorsNotes({}), false);
});
