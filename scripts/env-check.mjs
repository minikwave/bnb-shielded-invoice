#!/usr/bin/env node
// Environment check: local package versions, importability, and (with --registry)
// public npm registry metadata for the packages this scaffold relies on.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const withRegistry = process.argv.includes('--registry');

async function pkgVersion(name) {
  try {
    const pkg = JSON.parse(await readFile(path.join(root, 'node_modules', name, 'package.json'), 'utf8'));
    return { version: pkg.version, license: pkg.license ?? null };
  } catch {
    return null;
  }
}

async function tryImport(specifier) {
  try {
    const mod = await import(specifier);
    return { ok: true, exports: Object.keys(mod).length };
  } catch (error) {
    return { ok: false, error: `${error.code ?? ''} ${error.message}`.trim() };
  }
}

async function registryLatest(name) {
  try {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}/latest`, {
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { ok: false, status: res.status };
    const json = await res.json();
    return {
      ok: true,
      version: json.version,
      license: json.license ?? null,
      description: json.description,
      distTarball: json.dist?.tarball ?? null,
    };
  } catch (error) {
    return { ok: false, error: error?.message ?? String(error) };
  }
}

const out = {
  checkedAt: new Date().toISOString(),
  node: process.version,
  platform: `${process.platform}/${process.arch}`,
  local: {
    adapter: await pkgVersion('@rhea-finance/zcash-wallet-adapter'),
    viem: await pkgVersion('viem'),
    zod: await pkgVersion('zod'),
    hinkalCommon: await pkgVersion('@hinkal/common'),
  },
  imports: {
    'adapter/noir-wallet': await tryImport('@rhea-finance/zcash-wallet-adapter/noir-wallet'),
    'adapter/core': await tryImport('@rhea-finance/zcash-wallet-adapter/core'),
    'adapter root (expected to fail in plain Node: imports styles.css)': await tryImport('@rhea-finance/zcash-wallet-adapter'),
  },
  registry: null,
};

if (withRegistry) {
  out.registry = {
    '@rhea-finance/zcash-wallet-adapter': await registryLatest('@rhea-finance/zcash-wallet-adapter'),
    '@hinkal/common': await registryLatest('@hinkal/common'),
  };
}

await mkdir(path.join(root, 'report'), { recursive: true });
await writeFile(path.join(root, 'report', 'env-check.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out, null, 2));
