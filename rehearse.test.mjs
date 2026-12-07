import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const rehearse = fileURLToPath(new URL('./rehearse.mjs', import.meta.url));

for (const packed of [false, true]) {
  test('CLI starts without API-generated files (' + (packed ? 'packed' : 'source') + ')', () => {
    const temp = mkdtempSync(join(tmpdir(), 'helpii-isolation-test-'));
    try {
      const repo = join(temp, 'repo');
      mkdirSync(repo);
      const git = (...args) => {
        const result = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
        assert.equal(result.status, 0, result.stderr || result.error?.message);
      };
      git('init', '-q');
      writeFileSync(join(repo, 'package.json'), '{"name":"helpii-isolation-fixture","version":"1.0.0"}');
      writeFileSync(join(repo, 'target.js'), '// Candidate for removal\n');
      git('add', '.');
      git('-c', 'user.name=helpii test', '-c', 'user.email=test@example.invalid',
        '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=' + join(temp, 'hooks'), 'commit', '-qm', 'fixture');

      const checks = join(temp, 'checks.json');
      writeFileSync(checks, JSON.stringify({
        packed,
        api: [process.execPath, '-e', "require('node:fs').writeFileSync('api-marker', 'ok')"],
        cli: [process.execPath, '-e',
          "require('node:assert/strict').equal(require('node:fs').existsSync('api-marker'), false)"]
      }));

      const result = spawnSync(process.execPath, [rehearse, repo, 'target.js', '--checks-json', checks],
        { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stdout + result.stderr);
      assert.match(result.stdout, /\| CLI \| PASS[^\n]*\| PASS/);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  });
}
