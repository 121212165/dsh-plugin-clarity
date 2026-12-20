import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('client remains a single ModuleLoader artifact', () => {
  assert.equal((client.match(/__ModuleLoader__\.load\(/g) || []).length, 1);
  assert.match(client, /id:\s*['"]dsh-plugin-clarity['"]/);
  assert.match(client, /require\(['"]react['"]\)/);
  assert.doesNotMatch(client, /fetch\(|XMLHttpRequest|window\.location/);
});

test('manifest has matching web client and package files', () => {
  assert.equal(manifest.name, 'dsh-plugin-clarity');
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.repository.url, 'https://github.com/121212165/dsh-plugin-clarity.git');
  assert.equal(manifest.private, undefined);
  assert.equal(manifest.dsh.client.platform, 'web');
  assert.equal(manifest.dsh.client.immediately, true);
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-conversation'));
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-locale'));
  for (const file of ['index.js', 'client.js', 'cordis.patch.yml', 'README.md', 'LICENSE']) {
    assert.ok(manifest.files.includes(file));
    assert.ok(fs.existsSync(path.join(root, file)), `missing package file: ${file}`);
  }
});
