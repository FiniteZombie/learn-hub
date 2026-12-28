import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';
import {
  ChangeEntryYamlSchema,
  CompiledWhatsNewSchema,
  IdSchema,
} from '../src/contract/index.ts';
import type { CompiledWhatsNew, CompiledWhatsNewEntry } from '../src/contract/index.ts';

export type CompileChangesResult =
  | { ok: true; whatsNew: CompiledWhatsNew }
  | { ok: false; errors: string[] };

function getEntrySortEpochMs(entry: CompiledWhatsNewEntry): number {
  return Date.parse(entry.timestamp ?? `${entry.date}T00:00:00Z`);
}

export function compileChanges(options: {
  changesDir: string;
  appVersion: string;
  outputPath?: string;
}): CompileChangesResult {
  const { changesDir, appVersion, outputPath } = options;
  const errors: string[] = [];

  if (!existsSync(changesDir)) {
    return { ok: false, errors: [`Changes directory not found: ${changesDir}`] };
  }

  const files = readdirSync(changesDir)
    .filter((name) => name.endsWith('.yaml'))
    .sort();

  if (files.length === 0) {
    return { ok: false, errors: ['changes/ must contain at least one <slug>.yaml entry.'] };
  }

  const entries: CompiledWhatsNewEntry[] = [];
  for (const fileName of files) {
    const slug = fileName.slice(0, -'.yaml'.length);
    const slugCheck = IdSchema.safeParse(slug);
    if (!slugCheck.success) {
      errors.push(`changes/${fileName}: invalid slug "${slug}" (must be lowercase id).`);
      continue;
    }

    const filePath = path.join(changesDir, fileName);
    let raw: unknown;
    try {
      raw = parseYaml(readFileSync(filePath, 'utf8'));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`changes/${fileName}: failed to read or parse YAML (${message}).`);
      continue;
    }

    const parsed = ChangeEntryYamlSchema.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const issuePath = issue.path.length > 0 ? issue.path.join('.') : '(root)';
        errors.push(`changes/${fileName}: ${issuePath}: ${issue.message}`);
      }
      continue;
    }

    entries.push({
      slug,
      ...parsed.data,
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  entries.sort((a, b) => {
    const timeDiff = getEntrySortEpochMs(b) - getEntrySortEpochMs(a);
    if (timeDiff !== 0) {
      return timeDiff;
    }
    if (a.date !== b.date) {
      return b.date.localeCompare(a.date);
    }
    return a.slug.localeCompare(b.slug);
  });

  const parsedBundle = CompiledWhatsNewSchema.safeParse({
    schemaVersion: 1,
    appVersion,
    entries,
  });
  if (!parsedBundle.success) {
    return {
      ok: false,
      errors: parsedBundle.error.issues.map(
        (issue) => `whats-new.json: ${issue.path.join('.') || '(root)'}: ${issue.message}`,
      ),
    };
  }

  if (outputPath !== undefined) {
    mkdirSync(path.dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, `${JSON.stringify(parsedBundle.data, null, 2)}\n`, 'utf8');
  }

  return { ok: true, whatsNew: parsedBundle.data };
}

export function deriveAppVersion(baseVersion: string, entryCount: number): string {
  const match = /^(\d+)\.(\d+)/.exec(baseVersion.trim());
  if (!match) {
    throw new Error(`Invalid base version "${baseVersion}" (expected major.minor prefix).`);
  }
  if (!Number.isInteger(entryCount) || entryCount < 0) {
    throw new Error(`Invalid change entry count "${entryCount}" (expected non-negative integer).`);
  }
  return `${match[1]}.${match[2]}.${entryCount}`;
}

function main(): void {
  const rootDir = process.cwd();
  const pkg = JSON.parse(readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as {
    version: string;
  };
  const changesDir = path.join(rootDir, 'changes');
  const outputPath = path.join(rootDir, 'src', 'generated', 'whats-new.json');

  const initial = compileChanges({
    changesDir,
    appVersion: pkg.version,
  });

  if (!initial.ok) {
    console.error(`Changes compile failed (${initial.errors.length} error(s)):`);
    for (const error of initial.errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  const appVersion = deriveAppVersion(pkg.version, initial.whatsNew.entries.length);
  const result = compileChanges({
    changesDir,
    appVersion,
    outputPath,
  });

  if (!result.ok) {
    console.error(`Changes compile failed (${result.errors.length} error(s)):`);
    for (const error of result.errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }

  console.log(
    `Compiled ${result.whatsNew.entries.length} change entry/entries (v${result.whatsNew.appVersion}) -> ${path.relative(rootDir, outputPath)}.`,
  );
}

const isCli =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isCli) {
  main();
}
