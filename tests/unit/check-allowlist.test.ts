import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkAllowlist } from '../../scripts/check-allowlist.ts';
import type { DependencyAllowlist, PackageJsonLike } from '../../scripts/check-allowlist.ts';

describe('check-allowlist', () => {
  it('passes for the real package.json and .github/dependency-allowlist.json', () => {
    const rootDir = process.cwd();
    const pkg = JSON.parse(readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as PackageJsonLike;
    const allowlist = JSON.parse(
      readFileSync(path.join(rootDir, '.github', 'dependency-allowlist.json'), 'utf8'),
    ) as DependencyAllowlist;

    assert.deepEqual(checkAllowlist(pkg, allowlist), []);
  });

  it('allows pre-approved packages in allowlist that are not yet installed', () => {
    const pkg: PackageJsonLike = {
      dependencies: { react: '^19.0.0' },
      devDependencies: { vite: '^8.0.0' },
    };
    const allowlist: DependencyAllowlist = {
      runtime: ['react', 'zod'],
      dev: ['vite', 'typescript'],
    };

    assert.deepEqual(checkAllowlist(pkg, allowlist), []);
  });

  it('fails when an unallowlisted runtime or dev dependency is added', () => {
    const pkg: PackageJsonLike = {
      dependencies: { react: '^19.0.0', lodash: '^4.17.21' },
      devDependencies: { vite: '^8.0.0', vitest: '^3.0.0' },
    };
    const allowlist: DependencyAllowlist = {
      runtime: ['react'],
      dev: ['vite'],
    };

    const violations = checkAllowlist(pkg, allowlist);
    assert.equal(violations.length, 2);
    assert.match(violations[0] ?? '', /lodash/);
    assert.match(violations[1] ?? '', /vitest/);
  });

  it('fails when a dev-only package is placed in runtime dependencies', () => {
    const pkg: PackageJsonLike = {
      dependencies: { yaml: '^2.0.0' },
    };
    const allowlist: DependencyAllowlist = {
      runtime: ['react'],
      dev: ['yaml'],
    };

    const violations = checkAllowlist(pkg, allowlist);
    assert.equal(violations.length, 1);
    assert.match(violations[0] ?? '', /yaml/);
  });

  it('fails when optionalDependencies or peerDependencies contain unallowlisted packages', () => {
    const pkg: PackageJsonLike = {
      optionalDependencies: { fsevents: '^2.0.0' },
      peerDependencies: { 'some-peer': '^1.0.0' },
    };
    const allowlist: DependencyAllowlist = {
      runtime: ['react'],
      dev: ['vite'],
    };

    const violations = checkAllowlist(pkg, allowlist);
    assert.equal(violations.length, 2);
  });
});
