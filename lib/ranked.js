(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.ranked) return;

	const RATING_FIELDS = ['stars', 'accRating', 'passRating', 'techRating', 'predictedAcc', 'sliderPercentage', 'notes', 'noteSpan'];

	const EXPLICIT_COVER = 2;

	const coverOf = song => (song.explicity & EXPLICIT_COVER ? '' : song.coverImage || '');

	function mapFrom(leaderboard) {
		const {song = {}, difficulty: d = {}} = leaderboard;
		const rating = {};
		for (const k of RATING_FIELDS) rating[k] = typeof d[k] === 'number' ? Math.round(d[k] * 1e6) / 1e6 : undefined;
		return {
			id: leaderboard.id,
			hash: song.hash,
			name: song.name + (song.subName ? ' ' + song.subName : ''),
			author: song.author || '',
			mapper: song.mapper || '',
			cover: coverOf(song),
			mode: d.modeName || 'Standard',
			diff: d.difficultyName || '',
			rating,
		};
	}

	const diffLabel = map => (map.mode === 'Standard' ? '' : map.mode + ' ') + map.diff.replace('ExpertPlus', 'Expert+');

	const comparable = score => !/\b(SS|FS|SF|BFS|BSF|NF)\b/.test(score.mods || '');

	const MIN_EVIDENCE = 2;
	const errorOf = acc => 1 - Math.min(acc, 0.9999);

	function similarity(a, b) {
		const distance = (a.accRating - b.accRating) ** 2 + (a.passRating - b.passRating) ** 2 + ((a.techRating - b.techRating) / 1.5) ** 2;
		return Math.exp(-distance / 4);
	}

	function predictor(scores, maps) {
		const known = [];
		for (const s of scores) {
			const map = maps.get(s.id);
			if (map && s.acc > 0 && comparable(s)) known.push({id: s.id, rating: map.rating, ratio: errorOf(s.acc) / errorOf(map.rating.predictedAcc)});
		}
		known.sort((a, b) => a.ratio - b.ratio);
		return {
			size: known.length,
			predict(map, chance = 0.5, except = null) {
				const weights = known.map(k => (k.id === except ? 0 : similarity(k.rating, map.rating)));
				const total = weights.reduce((a, b) => a + b, 0);
				if (total < MIN_EVIDENCE) return null;
				let sum = 0;
				const i = weights.findIndex(w => (sum += w) >= chance * total);
				return Math.max(0, 1 - known[i].ratio * errorOf(map.rating.predictedAcc));
			},
		};
	}

	function passLimit(scores, maps) {
		const passed = scores
			.filter(s => comparable(s) && maps.has(s.id))
			.map(s => maps.get(s.id).rating.passRating)
			.sort((a, b) => b - a);
		return passed.length ? passed[Math.min(4, passed.length - 1)] + 0.3 : 0;
	}

	function outlook(scores, maps) {
		const pps = scores.map(s => s.pp);
		const own = new Map(scores.map(s => [s.id, s]));
		const modes = new Set(scores.map(s => maps.get(s.id)).map(m => m && m.mode));
		const limit = passLimit(scores, maps);
		const player = predictor(scores, maps);
		return {
			played: map => own.has(map.id),
			inReach: map => modes.has(map.mode) && map.rating.passRating <= limit,
			worth(map, chance) {
				const acc = player.predict(map, chance);
				if (acc === null) return null;
				const score = own.get(map.id) || null;
				const pp = BLP.pp.value(acc, BLP.pp.ratings(map.rating));
				const now = score ? score.pp : 0;
				return {map, score, acc, pp, gain: pp > now ? BLP.pp.gain(pps, now, pp) : 0};
			},
		};
	}

	function suggest(scores, maps, {chance = 0.5, which = 'all', minStars = 0, maxStars = Infinity, count = 50} = {}) {
		const player = outlook(scores, maps);
		const out = [];
		for (const map of maps.values()) {
			if (which === (player.played(map) ? 'new' : 'improve')) continue;
			if (!player.inReach(map) || map.rating.stars < minStars || map.rating.stars > maxStars) continue;
			const row = player.worth(map, chance);
			if (row && row.gain >= 0.01) out.push(row);
		}
		return out.sort((a, b) => b.gain - a.gain).slice(0, count);
	}

	function fresh(scores, maps, recent, chance = 0.5) {
		const player = outlook(scores, maps);
		const rows = recent.filter(map => !player.played(map)).map(map => (player.inReach(map) && player.worth(map, chance)) || {map, acc: null, pp: 0, gain: 0});
		rows.sort((a, b) => (b.acc !== null) - (a.acc !== null) || b.gain - a.gain || a.map.rating.stars - b.map.rating.stars);
		return {rows, played: recent.length - rows.length};
	}

	const PARTS = [0.5, 0.4, 0.3, 0.2, 0.1, 0.05, 0.03, 0.02, 0.01];
	const PLACES = [10, 5, 3, 2, 1];

	const betterThan = (rank, total) => (total > 1 ? Math.min(1, Math.max(0, (total - rank) / (total - 1))) : null);

	function nextPlaces(rank, total, count = 3) {
		const parts = new Map(PARTS.map(part => [Math.floor(total * part), part]));
		return Array.from(parts, ([place, part]) => ({rank: place, part}))
			.filter(p => p.rank > PLACES[0])
			.concat(PLACES.map(place => ({rank: place, part: null})))
			.filter(p => p.rank < rank)
			.sort((a, b) => b.rank - a.rank)
			.slice(0, count);
	}

	function ahead(a, b) {
		if (a.pp !== b.pp) return a.pp > b.pp;
		const groups = BLP.liveRank.group(a.mods) - BLP.liveRank.group(b.mods);
		return groups ? groups > 0 : a.score > b.score;
	}

	function snipe(mine, theirs) {
		const own = new Map(mine.map(s => [s.id, s]));
		const out = [];
		for (const other of theirs) {
			const score = own.get(other.id);
			if (!score || !ahead(other, score)) continue;
			const {map, maxScore} = score;
			const ratings = other.pp > 0 ? BLP.pp.ratings(map.rating) : null;
			const exact = ratings ? BLP.pp.accuracyFor(other.pp + 0.01, ratings) : (other.score + 1) / maxScore;
			const need = exact === null || exact > 1 ? null : Math.min(1, Math.ceil(exact * 1e4) / 1e4);
			const worth = !ratings ? score.score / maxScore : score.pp > 0 ? BLP.pp.accuracyFor(score.pp, ratings) : score.acc;
			out.push({map, mine: score, theirs: other, need, gap: need === null ? Infinity : Math.max(0, need - worth)});
		}
		return out.sort((a, b) => a.gap - b.gap || a.theirs.pp - a.mine.pp - (b.theirs.pp - b.mine.pp));
	}

	function playlist({title, author, description = '', image = '', maps}) {
		const songs = new Map();
		for (const m of maps) {
			const key = m.hash.toLowerCase();
			if (!songs.has(key)) songs.set(key, {hash: m.hash, songName: m.name, levelAuthorName: m.mapper, difficulties: []});
			songs.get(key).difficulties.push({characteristic: m.mode, name: m.diff[0].toLowerCase() + m.diff.slice(1)});
		}
		return {playlistTitle: title, playlistAuthor: author, playlistDescription: description, image, songs: Array.from(songs.values())};
	}

	BLP.ranked = {coverOf, mapFrom, diffLabel, predictor, suggest, fresh, snipe, betterThan, nextPlaces, playlist};
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
