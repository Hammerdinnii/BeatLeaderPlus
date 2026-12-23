(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.zip) return;

	const SIG_EOCD = 0x06054b50;
	const SIG_CENTRAL = 0x02014b50;
	const SIG_LOCAL = 0x04034b50;

	const through = async (bytes, transform) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(transform)).arrayBuffer());
	const inflateRaw = bytes => through(bytes, new DecompressionStream('deflate-raw'));
	const deflateRaw = bytes => through(bytes, new CompressionStream('deflate-raw'));

	function findEocd(view) {
		const min = Math.max(0, view.byteLength - 65557);
		for (let i = view.byteLength - 22; i >= min; i--) {
			if (view.getUint32(i, true) === SIG_EOCD) return i;
		}
		return -1;
	}

	async function readZip(buffer, filter) {
		const view = new DataView(buffer);
		const eocd = findEocd(view);
		if (eocd < 0) throw new Error('Not a zip file (end of central directory not found).');
		const count = view.getUint16(eocd + 10, true);
		let ptr = view.getUint32(eocd + 16, true);
		const decoder = new TextDecoder();
		const out = [];

		for (let i = 0; i < count; i++) {
			if (view.getUint32(ptr, true) !== SIG_CENTRAL) throw new Error('Corrupt zip central directory.');
			const flags = view.getUint16(ptr + 8, true);
			const method = view.getUint16(ptr + 10, true);
			const compSize = view.getUint32(ptr + 20, true);
			const size = view.getUint32(ptr + 24, true);
			const nameLen = view.getUint16(ptr + 28, true);
			const extraLen = view.getUint16(ptr + 30, true);
			const commentLen = view.getUint16(ptr + 32, true);
			const localOffset = view.getUint32(ptr + 42, true);
			const name = decoder.decode(new Uint8Array(buffer, ptr + 46, nameLen));
			ptr += 46 + nameLen + extraLen + commentLen;

			if (name.endsWith('/')) continue;
			if (flags & 0x1) continue;
			if (filter && !filter(name)) continue;
			if (view.getUint32(localOffset, true) !== SIG_LOCAL) throw new Error('Corrupt zip local header for ' + name);
			const lNameLen = view.getUint16(localOffset + 26, true);
			const lExtraLen = view.getUint16(localOffset + 28, true);
			const start = localOffset + 30 + lNameLen + lExtraLen;
			const raw = new Uint8Array(buffer, start, compSize);

			let data;
			if (method === 0) data = new Uint8Array(raw);
			else if (method === 8) data = await inflateRaw(raw);
			else continue;
			out.push({name, size, data});
		}
		return out;
	}

	const CRC_TABLE = Uint32Array.from({length: 256}, (_, n) => {
		for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
		return n;
	});

	function crc32(bytes) {
		let crc = 0xffffffff;
		for (const b of bytes) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
		return (crc ^ 0xffffffff) >>> 0;
	}

	const UTF8_NAMES = 0x0800;
	const DATE_1980 = 0x0021;

	async function writeZip(files) {
		const parts = [];
		const central = [];
		let offset = 0;
		for (const {name, data} of files) {
			const path = new TextEncoder().encode(name);
			const packed = await deflateRaw(data);
			const fields = new DataView(new ArrayBuffer(26));
			[20, UTF8_NAMES, 8, 0, DATE_1980].forEach((v, i) => fields.setUint16(i * 2, v, true));
			[crc32(data), packed.length, data.length].forEach((v, i) => fields.setUint32(10 + i * 4, v, true));
			fields.setUint16(22, path.length, true);

			const local = new Uint8Array(30);
			new DataView(local.buffer).setUint32(0, SIG_LOCAL, true);
			local.set(new Uint8Array(fields.buffer), 4);
			parts.push(local, path, packed);

			const entry = new Uint8Array(46);
			const view = new DataView(entry.buffer);
			view.setUint32(0, SIG_CENTRAL, true);
			view.setUint16(4, 20, true);
			entry.set(new Uint8Array(fields.buffer), 6);
			view.setUint32(42, offset, true);
			central.push(entry, path);
			offset += local.length + path.length + packed.length;
		}
		const size = central.reduce((sum, p) => sum + p.length, 0);
		const end = new DataView(new ArrayBuffer(22));
		end.setUint32(0, SIG_EOCD, true);
		end.setUint16(8, files.length, true);
		end.setUint16(10, files.length, true);
		end.setUint32(12, size, true);
		end.setUint32(16, offset, true);
		return new Uint8Array(await new Blob([...parts, ...central, end.buffer]).arrayBuffer());
	}

	BLP.zip = {readZip, writeZip};
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
