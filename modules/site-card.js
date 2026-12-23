(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || BLP.card) return;
	const {utils: U} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
	const INK = {bg: '#14141c', panel: '#1f1f2b', empty: '#34344a', text: '#f2f2f7', muted: '#a3a3b8', brand: '#ff3d9a', good: '#53c556', bad: '#ff7a8c', line: '#40c4ff'};

	function create(width, height, label) {
		const canvas = h('canvas', {class: 'blp-picture', role: 'img', 'aria-label': label});
		canvas.width = width;
		canvas.height = height;
		return {canvas, x: canvas.getContext('2d')};
	}

	function picture(url) {
		return new Promise(resolve => {
			if (!url) return resolve(null);
			const img = new Image();
			img.crossOrigin = 'anonymous';
			img.onload = () => resolve(img);
			img.onerror = () => resolve(null);
			img.src = url;
		});
	}

	function box(x, left, top, width, height, radius, color) {
		x.fillStyle = color;
		x.beginPath();
		x.roundRect(left, top, width, height, radius);
		x.fill();
	}

	function text(x, value, left, top, {size = 24, weight = 400, color = INK.text, width = Infinity, align = 'left'} = {}) {
		x.font = `${weight} ${size}px ${FONT}`;
		x.fillStyle = color;
		x.textAlign = align;
		x.textBaseline = 'alphabetic';
		let s = String(value);
		if (x.measureText(s).width > width) {
			const letters = Array.from(s);
			while (letters.length && x.measureText(letters.join('') + '…').width > width) letters.pop();
			s = letters.join('').trimEnd() + '…';
		}
		x.fillText(s, left, top);
		return x.measureText(s).width;
	}

	function cover(x, img, left, top, width, height) {
		const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
		const [w, hgt] = [width / scale, height / scale];
		x.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - hgt) / 2, w, hgt, left, top, width, height);
	}

	function image(x, img, left, top, size, radius, letter) {
		if (!img) {
			box(x, left, top, size, size, radius, INK.empty);
			return text(x, letter, left + size / 2, top + size * 0.66, {size: size * 0.45, weight: 700, align: 'center'});
		}
		x.save();
		x.beginPath();
		x.roundRect(left, top, size, size, radius);
		x.clip();
		cover(x, img, left, top, size, size);
		x.restore();
	}

	function line(x, points, width, color) {
		x.strokeStyle = color;
		x.lineWidth = width;
		x.lineJoin = x.lineCap = 'round';
		x.beginPath();
		points.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p));
		x.stroke();
	}

	function brand(x, right, top) {
		text(x, 'BL+', right, top, {size: 42, weight: 800, align: 'right', color: INK.brand});
		text(x, 'BeatLeaderPlus', right, top + 38, {size: 24, align: 'right', color: INK.muted});
	}

	const png = canvas => new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));

	async function copy(canvas) {
		try {
			await navigator.clipboard.write([new ClipboardItem({'image/png': Promise.resolve(canvas).then(png)})]);
			BLP.site.toast(t('card.copied'), 'success');
		} catch (e) {
			BLP.log.debug('copying a picture failed', e);
			BLP.site.toast(t('card.copyFailed'), 'error');
		}
	}

	const save = async (canvas, name) => U.downloadBlob(await png(canvas), U.sanitizeFilename(name) + '.png');

	function buttons(canvas, name) {
		return h(
			'div',
			{class: 'blp-row-actions'},
			h('button', {class: 'blp-btn', type: 'button', onclick: () => copy(canvas)}, t('card.copy')),
			h('button', {class: 'blp-btn', type: 'button', onclick: () => save(canvas, name)}, t('card.download'))
		);
	}

	BLP.card = {INK, FONT, create, picture, box, text, cover, image, line, brand, copy, buttons};
})();
