import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

test('HTML metadata and self-hosted fonts are configured without Google Fonts CDN', () => {
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('<html lang="id">'), 'HTML lang must be id');
  assert.ok(html.includes('name="theme-color"'), 'HTML must define theme-color');
  assert.ok(!html.includes('user-scalable=no'), 'Viewport must not disable zoom');
  assert.ok(!html.includes('fonts.googleapis.com'), 'Must not link Google Fonts CDN');

  for (const fontFile of ['caveat-latin.woff2', 'silkscreen-latin.woff2', 'vt323-latin.woff2']) {
    assert.ok(fs.existsSync(path.resolve('public/fonts', fontFile)), `public/fonts/${fontFile} must exist`);
    assert.ok(
      html.includes('rel="preload"') && html.includes(`/fonts/${fontFile}`),
      `index.html must preload /fonts/${fontFile}`
    );
  }
});
