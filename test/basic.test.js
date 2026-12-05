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
