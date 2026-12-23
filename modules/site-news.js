(function () {
	'use strict';

	const BLP = globalThis.BLP;
	if (!BLP || BLP.siteNews) return;
	const {utils: U, changelog} = BLP;
	const t = (k, v) => BLP.i18n.t(k, v);
	const h = U.h;

	const visible = () =>
		new Promise(resolve => {
			const look = () => {
				if (document.visibilityState !== 'visible') return;
				document.removeEventListener('visibilitychange', look);
				resolve();
			};
			document.addEventListener('visibilitychange', look);
			look();
		});

	function open(log) {
		const title = t('news.title');
		const close = () => dialog.close();
		const all = () => {
			close();
			BLP.send('openOptions', {section: 'changelog'}).catch(err => BLP.log.warn(err));
		};
		const dialog = h(
			'dialog',
			{id: 'blp-news', class: 'blp-modal', 'data-blp-ui': '', 'aria-label': title, onclose: () => dialog.remove(), onclick: e => e.target === dialog && close()},
			h('div', {class: 'blp-modal-head'}, h('strong', null, title), h('button', {class: 'blp-btn blp-icon-btn', type: 'button', title: t('common.close'), 'aria-label': t('common.close'), onclick: close}, '✕')),
			h('div', {class: 'blp-modal-body', tabindex: '0'}, changelog.elements(log)),
			h('div', {class: 'blp-news-foot'}, h('button', {class: 'blp-btn', type: 'button', onclick: all}, t('popup.allChanges')), h('button', {class: 'blp-btn blp-primary', type: 'button', autofocus: true, onclick: close}, t('popup.gotIt')))
		);
		document.body.appendChild(dialog);
		dialog.showModal();
	}

	BLP.siteNews = {
		async start() {
			if (window !== window.top) return;
			await visible();
			const log = await changelog.takeNews();
			if (log.length) open(log);
		},
	};
})();
