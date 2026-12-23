'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('../../lib/changelog.js');
const {LOG, since} = globalThis.BLP.changelog;
const versions = log => log.map(entry => entry.version);

test('the newest entry is the version in manifest.json', () => {
	assert.equal(LOG[0].version, require('../../manifest.json').version);
});

test('newest first, each version once and with changes', () => {
	for (const [i, entry] of LOG.entries()) {
		const lists = Array.isArray(entry.changes) ? [entry.changes] : Object.values(entry.changes);
		assert.ok(entry.title && lists.length && lists.every(list => list.length), entry.version);
		if (i) assert.deepEqual(versions(since(entry.version)), versions(LOG.slice(0, i)));
	}
});

test('everything new in 2.0 says where it is', () => {
	const {Fixed, ...features} = LOG.find(entry => entry.version === '2.0').changes;
	for (const change of Object.values(features).flat()) assert.ok(change.text && change.where, JSON.stringify(change));
});

test('every picture is there, and none is left over', () => {
	const pictures = LOG.flatMap(entry => (Array.isArray(entry.changes) ? entry.changes : Object.values(entry.changes).flat())).flatMap(change => (change.picture ? [change.picture + '.webp'] : []));
	const folder = path.join(__dirname, '../../images/changelog');
	assert.deepEqual(pictures.sort(), fs.existsSync(folder) ? fs.readdirSync(folder).sort() : []);
});

test('only what is new since the version shown last', () => {
	assert.deepEqual(since(LOG[0].version), []);
	assert.deepEqual(since('99.0.0'), []);
	assert.deepEqual(since('2.0.0').filter(entry => entry.version === '2.0'), []);
	assert.equal(since('1.1.1').at(-1).version, '2.0');
	assert.deepEqual(versions(since('1.0.0')).slice(-2), ['1.1.1', '1.1.0']);
	assert.deepEqual(versions(since('0.9')), versions(LOG));
	assert.equal(since(null).length, 3);
	assert.equal(since(null)[0], LOG[0]);
});
