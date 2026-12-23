(function (root) {
	'use strict';

	const BLP = (root.BLP = root.BLP || {});
	if (BLP.spreadsheet) return;

	const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
	const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
	const RELS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
	const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
	const TYPES = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';

	const STYLE = {text: 0, head: 1, int: 2, number: 3, percent: 4, date: 5, link: 6};

	const xml = value =>
		String(value)
			.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
			.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);

	function columnName(i) {
		let name = '';
		for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
		return name;
	}

	const excelDate = seconds => (seconds - new Date(seconds * 1000).getTimezoneOffset() * 60) / 86400 + 25569;

	function cell(ref, type, value) {
		if (value === null || value === undefined || value === '') return '';
		if (type === 'text' || type === 'head') return `<c r="${ref}" t="inlineStr" s="${STYLE[type]}"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
		if (type === 'link') return `<c r="${ref}" t="str" s="${STYLE.link}"><f>HYPERLINK("${xml(String(value).replace(/"/g, '""'))}")</f><v>${xml(value)}</v></c>`;
		return `<c r="${ref}" s="${STYLE[type]}"><v>${type === 'date' ? excelDate(value) : Number(value)}</v></c>`;
	}

	function sheet(columns, rows) {
		const row = (values, n, typeOf) => `<row r="${n}">${values.map((v, i) => cell(columnName(i) + n, typeOf(i), v)).join('')}</row>`;
		const range = `A1:${columnName(columns.length - 1)}${rows.length + 1}`;
		return (
			`${HEAD}<worksheet xmlns="${MAIN}"><dimension ref="${range}"/>` +
			'<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
			`<cols>${columns.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.width || 10}" customWidth="1"/>`).join('')}</cols>` +
			`<sheetData>${row(columns.map(c => c.label), 1, () => 'head')}${rows.map((r, i) => row(r, i + 2, k => columns[k].type)).join('')}</sheetData>` +
			`<autoFilter ref="${range}"/></worksheet>`
		);
	}

	const styles =
		`${HEAD}<styleSheet xmlns="${MAIN}">` +
		'<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts>' +
		'<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/></font></fonts>' +
		'<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
		'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
		'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
		'<cellXfs count="7">' +
		[[0, 0], [0, 1], [1, 0], [2, 0], [10, 0], [164, 0], [0, 2]].map(([format, font]) => `<xf numFmtId="${format}" fontId="${font}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>`).join('') +
		'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

	const sheetName = name => xml(name).replace(/[[\]:*?/\\]/g, ' ').slice(0, 31).trim() || 'Sheet1';

	BLP.spreadsheet = function ({name, columns, rows}) {
		const text = new TextEncoder();
		const file = (path, content) => ({name: path, data: text.encode(content)});
		return BLP.zip.writeZip([
			file(
				'[Content_Types].xml',
				`${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
					`<Override PartName="/xl/workbook.xml" ContentType="${TYPES}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPES}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPES}styles+xml"/></Types>`
			),
			file('_rels/.rels', `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
			file('xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${RELS}"><sheets><sheet name="${sheetName(name)}" sheetId="1" r:id="rId1"/></sheets></workbook>`),
			file(
				'xl/_rels/workbook.xml.rels',
				`${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${RELS}/styles" Target="styles.xml"/></Relationships>`
			),
			file('xl/styles.xml', styles),
			file('xl/worksheets/sheet1.xml', sheet(columns, rows)),
		]);
	};

	const two = n => String(n).padStart(2, '0');

	function dateText(seconds) {
		const d = new Date(seconds * 1000);
		return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
	}

	function csvField(value, type) {
		if (value === null || value === undefined) return '';
		if (type === 'date') return dateText(value);
		if (type === 'number' || type === 'int') return String(Number(value.toFixed(4)));
		if (type === 'percent') return String(Number((value * 100).toFixed(4)));
		const text = type === 'text' ? String(value).replace(/^(?=[=+\-@\t\r])/, "'") : String(value);
		return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
	}

	BLP.csv = ({columns, rows}) =>
		'\ufeff' + [columns.map(c => csvField(c.label + (c.type === 'percent' ? ' (%)' : ''), 'text')), ...rows.map(row => row.map((value, i) => csvField(value, columns[i].type)))].map(fields => fields.join(',') + '\r\n').join('');
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
