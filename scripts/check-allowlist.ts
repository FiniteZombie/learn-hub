import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface PackageJsonLike {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

export interface DependencyAllowlist {
  runtime: string[];
  dev: string[];
}

export function checkAllowlist(
  pkg: PackageJsonLike,
  allowlist: DependencyAllowlist,
): string[] {
  const violations: string[] = [];
  const runtimeAllowed = new Set(allowlist.runtime);
  const devAllowed = new Set([...allowlist.dev, ...allowlist.runtime]);

  for (const name of Object.keys(pkg.dependencies ?? {})) {
    if (!runtimeAllowed.has(name)) {
      violations.push(
        `dependencies: "${name}" is not in dependency-allowlist.json runtime list. Open a dep-request PR before adding it.`,
      );
    }
  }

  for (const name of Object.keys(pkg.devDependencies ?? {})) {
    if (!devAllowed.has(name)) {
      violations.push(
        `devDependencies: "${name}" is not in dependency-allowlist.json runtime/dev lists. Open a dep-request PR before adding it.`,
      );
    }
  }

  for (const section of ['optionalDependencies', 'peerDependencies'] as const) {
    for (const name of Object.keys(pkg[section] ?? {})) {
      if (!devAllowed.has(name)) {
        violations.push(
          `${section}: "${name}" is not in dependency-allowlist.json runtime/dev lists. Open a dep-request PR before adding it.`,
        );
      }
    }
  }

  return violations;
}

function main(): void {
  const rootDir = process.cwd();
  const pkgPath = path.join(rootDir, 'package.json');
  const allowlistPath = path.join(rootDir, '.github', 'dependency-allowlist.json');

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as PackageJsonLike;
  const allowlist = JSON.parse(readFileSync(allowlistPath, 'utf8')) as DependencyAllowlist;

  const violations = checkAllowlist(pkg, allowlist);
  if (violations.length > 0) {
    console.error('Dependency allowlist check failed:');
    for (const violation of violations) {
      console.error(`  - ${violation}`);
    }
    process.exit(1);
  }

  console.log('Dependency allowlist check passed.');
}

const isCli =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isCli) {
  main();
}
