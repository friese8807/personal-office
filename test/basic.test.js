const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('첫 화면 파일이 있고 제목이 "개인 사무실"이다', () => {
  assert.match(html, /<title>개인 사무실<\/title>/);
  assert.match(html, /<h1>개인 사무실<\/h1>/);
});

test('첫 화면이 연결한 스타일 파일이 실제로 있다', () => {
  const links = [...html.matchAll(/href="([^"]+\.css)"/g)].map(m => m[1]);
  assert.ok(links.length > 0);
  for (const href of links) assert.ok(fs.existsSync(path.join(root, href)), href + ' 없음');
});

const { formatToday } = require('../date.js');

test('오늘 날짜가 "YYYY년 M월 D일 (요일)" 모양으로 만들어진다', () => {
  assert.strictEqual(formatToday(new Date(2026, 11, 5)), '2026년 12월 5일 (토)');
  assert.strictEqual(formatToday(new Date(2026, 0, 1)), '2026년 1월 1일 (목)');
  assert.strictEqual(formatToday(new Date(2026, 11, 6)), '2026년 12월 6일 (일)');
});

test('첫 화면에 날짜 요소가 제목 다음, 안내 문구 앞에 있다', () => {
  const h1 = html.indexOf('<h1>');
  const today = html.indexOf('id="today"');
  const sub = html.indexOf('class="sub"');
  assert.ok(h1 < today && today < sub);
  assert.match(html, /<script src="date\.js"><\/script>/);
});
