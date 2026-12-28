// Minimal Node built-in declarations for scripts/ and tests/unit/ so @types/node stays out of the allowlist.
declare const process: {
  argv: string[];
  execPath: string;
  cwd(): string;
  exit(code?: number): never;
};

declare module 'node:fs' {
  export interface Dirent {
    name: string;
    isDirectory(): boolean;
    isFile(): boolean;
  }
  export function existsSync(filePath: string): boolean;
  export function readFileSync(filePath: string, encoding: 'utf8'): string;
  export function writeFileSync(filePath: string, data: string, encoding?: 'utf8'): void;
  export function mkdirSync(dirPath: string, options?: { recursive?: boolean }): void;
  export function mkdtempSync(prefix: string): string;
  export function rmSync(
    targetPath: string,
    options?: { recursive?: boolean; force?: boolean },
  ): void;
  export function readdirSync(dirPath: string): string[];
  export function readdirSync(dirPath: string, options: { withFileTypes: true }): Dirent[];
}

declare module 'node:path' {
  const path: {
    join(...paths: string[]): string;
    resolve(...paths: string[]): string;
    dirname(p: string): string;
    basename(p: string, ext?: string): string;
    relative(from: string, to: string): string;
  };
  export default path;
}

declare module 'node:crypto' {
  export interface Hash {
    update(data: string): Hash;
    digest(encoding: 'hex'): string;
  }
  export function createHash(algorithm: 'sha256'): Hash;
}

declare module 'node:url' {
  export function pathToFileURL(filePath: string): { href: string };
}

declare module 'node:os' {
  export function tmpdir(): string;
}

declare module 'node:test' {
  export function describe(name: string, fn: () => void | Promise<void>): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
}

declare module 'node:child_process' {
  export function spawnSync(
    command: string,
    args: string[],
    options: { encoding: 'utf8' },
  ): { status: number | null; stdout: string; stderr: string };
}

declare module 'node:assert/strict' {
  const assert: {
    ok(value: unknown, message?: string): asserts value;
    equal<T>(actual: unknown, expected: T, message?: string): asserts actual is T;
    notEqual(actual: unknown, expected: unknown, message?: string): void;
    deepEqual(actual: unknown, expected: unknown, message?: string): void;
    match(value: string, regExp: RegExp, message?: string): void;
    throws(fn: () => unknown, message?: string): void;
  };
  export default assert;
}
