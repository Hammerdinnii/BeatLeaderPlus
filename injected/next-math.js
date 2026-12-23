(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || R.math) return;

	const clamp1 = v => Math.max(-1, Math.min(1, v));

	class Vector3 {
		constructor(x = 0, y = 0, z = 0) {
			this.set(x, y, z);
		}
		set(x, y, z) {
			this.x = x;
			this.y = y;
			this.z = z;
			return this;
		}
		copy(v) {
			return this.set(v.x, v.y, v.z);
		}
		clone() {
			return new Vector3(this.x, this.y, this.z);
		}
		add(v) {
			return this.set(this.x + v.x, this.y + v.y, this.z + v.z);
		}
		sub(v) {
			return this.set(this.x - v.x, this.y - v.y, this.z - v.z);
		}
		multiplyScalar(s) {
			return this.set(this.x * s, this.y * s, this.z * s);
		}
		lerp(v, k) {
			return this.set(this.x + (v.x - this.x) * k, this.y + (v.y - this.y) * k, this.z + (v.z - this.z) * k);
		}
		lengthSq() {
			return this.x * this.x + this.y * this.y + this.z * this.z;
		}
		normalize() {
			return this.multiplyScalar(1 / (Math.sqrt(this.lengthSq()) || 1));
		}
		crossVectors(a, b) {
			return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
		}
		applyQuaternion(q) {
			const tx = 2 * (q.y * this.z - q.z * this.y);
			const ty = 2 * (q.z * this.x - q.x * this.z);
			const tz = 2 * (q.x * this.y - q.y * this.x);
			return this.set(this.x + q.w * tx + q.y * tz - q.z * ty, this.y + q.w * ty + q.z * tx - q.x * tz, this.z + q.w * tz + q.x * ty - q.y * tx);
		}
		applyAxisAngle(axis, angle) {
			const s = Math.sin(angle / 2);
			return this.applyQuaternion(new Quaternion(axis.x * s, axis.y * s, axis.z * s, Math.cos(angle / 2)));
		}
	}

	class Quaternion {
		constructor(x = 0, y = 0, z = 0, w = 1) {
			this.set(x, y, z, w);
		}
		set(x, y, z, w) {
			this.x = x;
			this.y = y;
			this.z = z;
			this.w = w;
			return this;
		}
		copy(q) {
			return this.set(q.x, q.y, q.z, q.w);
		}
		clone() {
			return new Quaternion(this.x, this.y, this.z, this.w);
		}
		setFromEuler(e) {
			const cx = Math.cos(e.x / 2);
			const cy = Math.cos(e.y / 2);
			const cz = Math.cos(e.z / 2);
			const sx = Math.sin(e.x / 2);
			const sy = Math.sin(e.y / 2);
			const sz = Math.sin(e.z / 2);
			return this.set(sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz);
		}
		setFromRotationMatrix(m) {
			const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = m.axes;
			const trace = xx + yy + zz;
			if (trace > 0) {
				const s = 0.5 / Math.sqrt(trace + 1);
				return this.set((yz - zy) * s, (zx - xz) * s, (xy - yx) * s, 0.25 / s);
			}
			if (xx > yy && xx > zz) {
				const s = 2 * Math.sqrt(1 + xx - yy - zz);
				return this.set(0.25 * s, (yx + xy) / s, (zx + xz) / s, (yz - zy) / s);
			}
			if (yy > zz) {
				const s = 2 * Math.sqrt(1 + yy - xx - zz);
				return this.set((yx + xy) / s, 0.25 * s, (zy + yz) / s, (zx - xz) / s);
			}
			const s = 2 * Math.sqrt(1 + zz - xx - yy);
			return this.set((zx + xz) / s, (zy + yz) / s, 0.25 * s, (xy - yx) / s);
		}
		slerp(q, k) {
			if (k <= 0) return this;
			if (k >= 1) return this.copy(q);
			let cos = this.x * q.x + this.y * q.y + this.z * q.z + this.w * q.w;
			const sign = cos < 0 ? -1 : 1;
			cos *= sign;
			let a = 1 - k;
			let b = k;
			if (cos < 0.9995) {
				const angle = Math.acos(cos);
				const sin = Math.sin(angle);
				a = Math.sin(a * angle) / sin;
				b = Math.sin(b * angle) / sin;
			}
			b *= sign;
			const x = this.x * a + q.x * b;
			const y = this.y * a + q.y * b;
			const z = this.z * a + q.z * b;
			const w = this.w * a + q.w * b;
			const len = Math.hypot(x, y, z, w) || 1;
			return this.set(x / len, y / len, z / len, w / len);
		}
	}

	class Euler {
		constructor(x = 0, y = 0, z = 0) {
			this.set(x, y, z);
		}
		set(x, y, z) {
			this.x = x;
			this.y = y;
			this.z = z;
			return this;
		}
		setFromQuaternion(q) {
			const {x, y, z, w} = q;
			const sinPitch = clamp1(2 * (w * x - y * z));
			if (Math.abs(sinPitch) < 0.9999999) {
				return this.set(Math.asin(sinPitch), Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)), Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z)));
			}
			return this.set(Math.asin(sinPitch), Math.atan2(2 * (w * y - x * z), 1 - 2 * (y * y + z * z)), 0);
		}
	}

	class Matrix4 {
		constructor() {
			this.axes = [1, 0, 0, 0, 1, 0, 0, 0, 1];
		}
		lookAt(eye, target, up) {
			const z = new Vector3().copy(eye).sub(target);
			if (z.lengthSq() === 0) z.z = 1;
			z.normalize();
			const x = new Vector3().crossVectors(up, z);
			if (x.lengthSq() < 1e-12) {
				z.z += 1e-4;
				z.normalize();
				x.crossVectors(up, z);
			}
			x.normalize();
			const y = new Vector3().crossVectors(z, x);
			this.axes = [x.x, x.y, x.z, y.x, y.y, y.z, z.x, z.y, z.z];
			return this;
		}
	}

	R.math = {Vector3, Quaternion, Euler, Matrix4};
})();
