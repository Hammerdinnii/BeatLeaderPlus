(function () {
	'use strict';

	const R = window.BLPR;
	if (!R || R.floatingPanel) return;
	const {utils: U} = window.BLP;

	const EDGE = 8;

	R.floatingPanel = function (key, start) {
		let el = null;
		let pos = null;

		function place() {
			if (!el || !el.isConnected) return;
			const at = pos || R.runtime[key] || start;
			const room = [window.innerWidth - el.offsetWidth - 2 * EDGE, window.innerHeight - el.offsetHeight - 2 * EDGE];
			el.style.left = EDGE + Math.max(0, room[0]) * U.clamp(Number(at.x) || 0, 0, 1) + 'px';
			el.style.top = EDGE + Math.max(0, room[1]) * U.clamp(Number(at.y) || 0, 0, 1) + 'px';
		}

		function startDrag(e) {
			if (e.button !== 0 || e.target.closest('button')) return;
			e.preventDefault();
			const box = el.getBoundingClientRect();
			const grab = {x: e.clientX - box.left, y: e.clientY - box.top};
			const fraction = (at, size, space) => (space - size - 2 * EDGE > 0 ? U.clamp((at - EDGE) / (space - size - 2 * EDGE), 0, 1) : 0);
			const move = ev => {
				pos = {x: fraction(ev.clientX - grab.x, box.width, window.innerWidth), y: fraction(ev.clientY - grab.y, box.height, window.innerHeight)};
				place();
			};
			const stop = () => {
				window.removeEventListener('pointermove', move);
				window.removeEventListener('pointerup', stop);
				window.removeEventListener('pointercancel', stop);
				if (pos) R.setRuntime(key, pos);
			};
			window.addEventListener('pointermove', move);
			window.addEventListener('pointerup', stop);
			window.addEventListener('pointercancel', stop);
		}

		window.addEventListener('resize', U.debounce(place, 100));

		return {
			place,
			show(next) {
				el = next;
				el.querySelector('header').addEventListener('pointerdown', startDrag);
				for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick', 'wheel', 'touchstart', 'contextmenu']) el.addEventListener(type, e => e.stopPropagation(), {passive: true});
				document.body.appendChild(el);
				place();
			},
		};
	};
})();
