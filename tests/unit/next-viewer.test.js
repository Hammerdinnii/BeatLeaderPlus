const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

const page = {BLPR: {}};
page.window = page;
vm.runInNewContext(read('injected/next-math.js'), page);
const {Vector3, Quaternion, Euler, Matrix4} = page.BLPR.math;

const near = (got, want, eps = 1e-9) => got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < eps, `${got} should be ${want}`));
const xyz = v => [v.x, v.y, v.z];
const UP = new Vector3(0, 1, 0);

test('pitch, yaw and roll survive the trip through a quaternion', () => {
	for (const angles of [[0, 0, 0], [0.4, 1.2, -0.3], [-1.2, -2.8, 0.7], [1.5, 3.1, 0]]) {
		near(xyz(new Euler().setFromQuaternion(new Quaternion().setFromEuler(new Euler(...angles)))), angles);
	}
});

test('a camera without rotation looks along -Z; positive yaw turns it left, positive pitch up', () => {
	const forward = (pitch, yaw) => xyz(new Vector3(0, 0, -1).applyQuaternion(new Quaternion().setFromEuler(new Euler(pitch, yaw, 0))));
	near(forward(0, 0), [0, 0, -1]);
	near(forward(0, Math.PI / 2), [-1, 0, 0]);
	near(forward(Math.PI / 2, 0), [0, 1, 0]);
});

test('lookAt points the camera at its target from every side, also straight down', () => {
	const target = new Vector3(0.2, 1.7, -0.1);
	for (const eye of [[3, 1.8, 0], [-3, 1.8, 0], [0, 1.8, 3], [0, 1.8, -3], [2, 5, -2], [0.2, 6, -0.1]]) {
		const from = new Vector3(...eye);
		const q = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, target, UP));
		near(xyz(new Vector3(0, 0, -1).applyQuaternion(q)), xyz(target.clone().sub(from).normalize()), 1e-3);
	}
});

test('slerp goes the short way and stays a rotation', () => {
	const yaw = a => new Quaternion().setFromEuler(new Euler(0, a, 0));
	const half = (a, b) => new Euler().setFromQuaternion(yaw(a).slerp(yaw(b), 0.5)).y;
	near([half(0, 1)], [0.5]);
	near([Math.abs(half(3, -3))], [Math.PI]);
	const q = yaw(0.5);
	near(xyz(q.clone().slerp(q, 0.3)), xyz(q));
});

test('both replay viewers are recognised, and only the new one as new', () => {
	const g = {URL, URLSearchParams, setTimeout, clearTimeout, console};
	g.globalThis = g.window = g.self = g;
	vm.runInNewContext(read('lib/utils.js'), g);
	const U = g.BLP.utils;
	assert.ok(U.NEXT_VIEWER_HOST_RE.test('replayer.beatleader.com'));
	for (const host of ['replay.beatleader.com', 'beatleader.com', 'api.beatleader.com', 'replayer.beatleader.com.example.org']) assert.ok(!U.NEXT_VIEWER_HOST_RE.test(host), host);
	assert.ok(U.REPLAY_HOST_RE.test('replay.beatleader.com') && U.REPLAY_HOST_RE.test('replayer.beatleader.com'));
	assert.ok(!U.REPLAY_HOST_RE.test('beatleader.com'));
});
