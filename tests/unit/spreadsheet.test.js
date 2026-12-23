const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
require(path.join(ROOT, 'lib/zip.js'));
require(path.join(ROOT, 'lib/spreadsheet.js'));
const {zip, spreadsheet, csv} = globalThis.BLP;

const unpack = async bytes => new Map((await zip.readZip(bytes.buffer)).map(f => [f.name, f]));
const read = file => new TextDecoder().decode(file.data);

test('a written zip reads back the same', async () => {
	const data = Uint8Array.from({length: 5000}, (_, i) => (i * i) % 251);
	const files = await unpack(await zip.writeZip([{name: 'a/bytes.bin', data}, {name: 'ü.txt', data: new TextEncoder().encode('hi')}, {name: 'empty', data: new Uint8Array(0)}]));
	assert.deepStrictEqual([...files.keys()], ['a/bytes.bin', 'ü.txt', 'empty']);
	assert.strictEqual(read(files.get('ü.txt')), 'hi');
});

test('cells keep their type, and odd names do not break the file', async () => {
	const time = Math.floor(new Date(2026, 11, 23, 12, 0) / 1000);
	const bytes = await spreadsheet({
		name: 'Scores: a/b',
		columns: [{label: 'Song', type: 'text'}, {label: 'Date', type: 'date'}, {label: 'Acc', type: 'percent'}, {label: 'Link', type: 'link'}, {label: 'PP', type: 'number'}],
		rows: [['<b> & "x" \u0001\ud800 ☆', time, 0.9512, 'https://x/?a=1&b="2"', null], ['=1+1', time, 1, null, 0]],
	});
	const files = await unpack(bytes);
	const sheet = read(files.get('xl/worksheets/sheet1.xml'));
	assert.ok(sheet.includes('&lt;b&gt; &amp; &quot;x&quot;  ☆</t>'));
	assert.ok(sheet.includes('<c r="B2" s="5"><v>46379.5</v></c>'));
	assert.ok(sheet.includes('<c r="C2" s="4"><v>0.9512</v></c>'));
	assert.ok(sheet.includes('<f>HYPERLINK("https://x/?a=1&amp;b=&quot;&quot;2&quot;&quot;")</f>'));
	assert.ok(!sheet.includes('r="E2"') && sheet.includes('<c r="E3" s="3"><v>0</v></c>'));
	assert.ok(sheet.includes('<c r="A3" t="inlineStr" s="0">'));
	assert.ok(sheet.includes('<autoFilter ref="A1:E3"/>'));
	assert.ok((read(files.get('xl/workbook.xml'))).includes('name="Scores  a b"'));
});

test('CSV: plain numbers, local dates, quoted names, and no name that runs as a formula', () => {
	const time = Math.floor(new Date(2026, 11, 3, 9, 5, 7) / 1000);
	const text = csv({
		columns: [{label: 'Song', type: 'text'}, {label: 'Date', type: 'date'}, {label: 'Accuracy', type: 'percent'}, {label: 'PP', type: 'number'}, {label: 'Rank', type: 'int'}, {label: 'Link', type: 'link'}],
		rows: [['A, "B" ☆', time, 0.9464968, 412.123456, 12, 'https://x/?a=1'], ['=1+1', time, 1, null, 0, null], ['-ERROR', null, null, null, null, null]],
	});
	assert.strictEqual(text, '\ufeffSong,Date,Accuracy (%),PP,Rank,Link\r\n"A, ""B"" ☆",2026-12-03 09:05:07,94.6497,412.1235,12,https://x/?a=1\r\n\'=1+1,2026-12-03 09:05:07,100,,0,\r\n\'-ERROR,,,,,\r\n');
});
