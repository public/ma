// Packs ma and commits the package to the "package" branch of its remote (the GitHub Action's
// .github/workflows/package.yml runs this on each push to main). One commit per run, on top of the
// last; the branch is created on the first run. The branch is never force-pushed and never deleted,
// and main is never written.
//
// The commit's tree is exactly what npm pack makes (plus gitHead in package.json): dist/, styles,
// fonts, docs, skills, licences, and the bundled wet-ink. Its message names the main commit, and its
// package.json gitHead is that commit, so an app can compare the two to see how far behind main it
// is. An older run that finishes after a newer one packed skips instead of putting an older ma on
// top of a newer one; a push that races another run re-reads the branch and adds its commit on top.
//
// Run from anywhere in a ma checkout:
//   node scripts/publish-package.mjs --remote <url-or-path> [--main <commit>] [--branch package]
// --main defaults to HEAD; --tarball <file> reuses an npm pack tarball instead of packing again.
// For a GitHub https remote, GITHUB_TOKEN (or GH_TOKEN) authenticates the git calls to the remote
// without putting the token on a command line or in .git/config. The script refuses to run npm pack
// while GITHUB_TOKEN or GH_TOKEN is set: the workflow packs in a read-only job and runs this with
// --tarball in the write job. The script unpacks the tarball itself, accepting only regular files
// and directories under package/ (no .git entry or symlinks), and keeps its bare git repository
// outside that tree with hooks disabled, so nothing from the tarball runs.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = fileURLToPath(new URL('..', import.meta.url));
const argv = process.argv.slice(2);
const option = name => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? undefined : argv[i + 1];
};
const remoteArg = option('remote') ?? process.env.MA_PACKAGE_REMOTE ?? 'origin';
const remote = /^(https?|ssh|git):/.test(remoteArg) || remoteArg === 'origin' ? remoteArg : resolve(remoteArg);
const branch = option('branch') ?? 'package';
if (!/^[A-Za-z0-9._-]+$/.test(branch)) throw new Error(`package: bad branch name ${branch}`);

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const hasTokenEnv = 'GITHUB_TOKEN' in process.env || 'GH_TOKEN' in process.env;
const safeEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
delete safeEnv.GITHUB_TOKEN;
delete safeEnv.GH_TOKEN;
for (const key of Object.keys(safeEnv)) if (key.startsWith('GIT_CONFIG_')) delete safeEnv[key];
const remoteEnv = () => {
  const env = { ...safeEnv };
  if (token && /^https:\/\/github\.com\//.test(remote)) {
    env.GIT_CONFIG_COUNT = '1';
    env.GIT_CONFIG_KEY_0 = 'http.https://github.com/.extraheader';
    env.GIT_CONFIG_VALUE_0 = 'AUTHORIZATION: basic ' + Buffer.from(`x-access-token:${token}`).toString('base64');
  }
  return env;
};

function git(args, opts = {}) {
  return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: safeEnv, ...opts });
}
function isAncestor(a, b) {
  try {
    execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-C', root, 'merge-base', '--is-ancestor', a, b], { stdio: 'ignore', env: safeEnv });
    return true;
  } catch (e) {
    if (e.status === 1) return false;
    throw new Error(`package: cannot compare ${a} and ${b} in ma's history`);
  }
}

function tarString(buf, start, length) {
  const field = buf.subarray(start, start + length);
  const end = field.indexOf(0);
  return field.subarray(0, end === -1 ? field.length : end).toString('utf8');
}
function tarOctal(buf, start, length) {
  const text = tarString(buf, start, length).trim();
  if (!/^[0-7]*$/.test(text)) throw new Error('package: tarball has a non-octal number');
  return text ? parseInt(text, 8) : 0;
}
function tarPax(data) {
  const out = {};
  let at = 0;
  while (at < data.length) {
    const space = data.indexOf(0x20, at);
    if (space === -1) throw new Error('package: tarball has a malformed pax header');
    const lenText = data.subarray(at, space).toString('ascii');
    if (!/^[0-9]+$/.test(lenText)) throw new Error('package: tarball has a malformed pax record');
    const length = Number(lenText);
    if (!Number.isSafeInteger(length) || length < space - at + 2 || at + length > data.length || data[at + length - 1] !== 0x0a) {
      throw new Error('package: tarball has a malformed pax record');
    }
    const record = data.subarray(space + 1, at + length - 1).toString('utf8');
    const eq = record.indexOf('=');
    if (eq === -1) throw new Error('package: tarball has a malformed pax record');
    out[record.slice(0, eq)] = record.slice(eq + 1);
    at += length;
  }
  return out;
}

/* Only regular files and directories under package/ are unpacked, by this parser rather than tar,
   so a tarball can't smuggle a symlink, a .git directory or any other way to run code. */
function unpackPackageTarball(tgz, destination) {
  const tar = gunzipSync(readFileSync(tgz));
  if (tar.length % 512 !== 0) throw new Error('package: tarball is not a whole number of tar blocks');
  const root = resolve(destination);
  const packageRoot = join(root, 'package');
  const writeEntry = (name, type, data, mode) => {
    if (!name || name.includes('\0')) throw new Error('package: tarball entry has an empty or NUL name');
    const endsWithSlash = name.endsWith('/');
    const parts = (endsWithSlash ? name.slice(0, -1) : name).split('/');
    if (parts[0] !== 'package' || parts.length < 1) throw new Error(`package: tarball entry ${JSON.stringify(name)} is outside package/`);
    for (const part of parts) {
      if (!part || part === '.' || part === '..' || part.toLowerCase() === '.git') {
        throw new Error(`package: tarball entry ${JSON.stringify(name)} has a refused path`);
      }
    }
    if (type === 'directory') {
      mkdirSync(join(root, ...parts), { recursive: true });
      return;
    }
    if (endsWithSlash) throw new Error(`package: tarball entry ${JSON.stringify(name)} is a file with a directory name`);
    const target = join(root, ...parts);
    if (target === packageRoot || !target.startsWith(packageRoot + sep)) throw new Error(`package: tarball entry ${JSON.stringify(name)} is outside package/`);
    mkdirSync(dirname(target), { recursive: true });
    const fileMode = (mode & 0o111) ? 0o755 : 0o644;
    writeFileSync(target, data, { flag: 'wx', mode: fileMode });
    chmodSync(target, fileMode);
  };
  let offset = 0;
  let ended = false;
  let pendingPath = null;
  let pendingSize = null;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every(byte => byte === 0)) {
      ended = true;
      offset += 512;
      break;
    }
    const expected = tarOctal(header, 148, 8);
    let sum = 0;
    for (let i = 0; i < 512; i++) sum += (i >= 148 && i < 156) ? 0x20 : header[i];
    if (sum !== expected) throw new Error('package: tarball has a bad header checksum');
    const magic = tarString(header, 257, 6);
    const prefix = magic.startsWith('ustar') ? tarString(header, 345, 155) : '';
    const nameInHeader = prefix ? `${prefix}/${tarString(header, 0, 100)}` : tarString(header, 0, 100);
    const headerSize = tarOctal(header, 124, 12);
    const typeflag = String.fromCharCode(header[156] || 0x30);
    const dataStart = offset + 512;
    const extended = typeflag === 'x' || typeflag === 'g' || typeflag === 'L' || typeflag === 'K';
    const size = extended ? headerSize : (pendingSize ?? headerSize);
    const dataEnd = dataStart + Math.ceil(size / 512) * 512;
    if (dataEnd > tar.length) throw new Error('package: tarball entry is truncated');
    const data = tar.subarray(dataStart, dataStart + size);
    offset = dataEnd;
    if (extended) {
      if (typeflag === 'g' || typeflag === 'K') throw new Error('package: tarball has an unsupported extended header');
      if (pendingPath !== null || pendingSize !== null) throw new Error('package: tarball has stacked extended headers');
      if (typeflag === 'L') {
        pendingPath = data.toString('utf8').replace(/\0+$/, '');
      } else {
        const pax = tarPax(data);
        if ('path' in pax) pendingPath = pax.path;
        if ('size' in pax) {
          if (!/^[0-9]+$/.test(pax.size)) throw new Error('package: tarball pax size is not a number');
          pendingSize = Number(pax.size);
        }
      }
      continue;
    }
    const name = pendingPath ?? nameInHeader;
    const mode = tarOctal(header, 100, 8);
    pendingPath = null;
    pendingSize = null;
    if (typeflag === '0' || typeflag === '\0') writeEntry(name, 'file', data, mode);
    else if (typeflag === '5') writeEntry(name, 'directory', null, mode);
    else throw new Error(`package: tarball entry ${JSON.stringify(name)} is not a regular file or directory`);
  }
  if (!ended) throw new Error('package: tarball has no end marker');
  for (let i = offset; i < tar.length; i++) if (tar[i] !== 0) throw new Error('package: tarball has data after its end');
}

const main = git(['-C', root, 'rev-parse', '--verify', `${option('main') ?? 'HEAD'}^{commit}`]).trim();
const tarballOption = option('tarball');
if (!tarballOption && hasTokenEnv) {
  throw new Error('package: refusing to run npm pack while GITHUB_TOKEN or GH_TOKEN is set; pack without the token and pass --tarball');
}
const tmp = mkdtempSync(join(tmpdir(), 'ma-publish-'));
try {
  let tgz = tarballOption && resolve(tarballOption);
  if (tgz) {
    if (!existsSync(tgz)) throw new Error(`package: no tarball at ${tgz}`);
  } else {
    /* npm pack in the checkout: prepack builds dist/, and bundledDependencies puts wet-ink with its licences in the package */
    const packDir = join(tmp, 'pack');
    mkdirSync(packDir);
    const packed = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', packDir], {
      cwd: root, encoding: 'utf8', env: safeEnv, stdio: ['ignore', 'pipe', 'inherit'],
    }));
    const pack = Array.isArray(packed) ? packed[0] : packed;
    tgz = join(packDir, pack.filename);
  }
  const pkgDir = join(tmp, 'package');
  unpackPackageTarball(tgz, tmp);
  const pkgJson = join(pkgDir, 'package.json');
  if (!existsSync(pkgJson) || !lstatSync(pkgJson).isFile()) throw new Error('package: npm pack made no package/package.json');

  /* the branch's package.json names the main commit it was packed from */
  const pkg = JSON.parse(readFileSync(pkgJson, 'utf8'));
  pkg.gitHead = main;
  writeFileSync(pkgJson, JSON.stringify(pkg, null, 2) + '\n');

  /* the tree is the package's content; a bare repository outside it keeps ma's checkout untouched
     and never takes a git directory from the tarball */
  const repoDir = join(tmp, 'repo.git');
  git(['init', '--bare', '-q', repoDir]);
  const repoGit = (args, opts = {}) => git([`--git-dir=${repoDir}`, ...args], opts);
  git([`--git-dir=${repoDir}`, `--work-tree=${pkgDir}`, 'add', '-A', '-f', '.'], { cwd: pkgDir });
  const tree = git([`--git-dir=${repoDir}`, `--work-tree=${pkgDir}`, 'write-tree'], { cwd: pkgDir }).trim();
  const author = {
    GIT_AUTHOR_NAME: process.env.GIT_AUTHOR_NAME || 'github-actions[bot]',
    GIT_AUTHOR_EMAIL: process.env.GIT_AUTHOR_EMAIL || '41898282+github-actions[bot]@users.noreply.github.com',
    GIT_COMMITTER_NAME: process.env.GIT_COMMITTER_NAME || 'github-actions[bot]',
    GIT_COMMITTER_EMAIL: process.env.GIT_COMMITTER_EMAIL || '41898282+github-actions[bot]@users.noreply.github.com',
  };
  const message = `package: ma main ${main}\n\nPacked from public/ma main commit ${main}.\n`;

  const remoteRef = `refs/remotes/package-tip/${branch}`;
  const fetchTip = () => {
    const listed = repoGit(['ls-remote', '--heads', remote, `refs/heads/${branch}`], { env: remoteEnv() }).trim();
    if (!listed) return null;
    try { repoGit(['update-ref', '-d', remoteRef]); } catch { /* no such ref */ }
    repoGit(['fetch', '--no-tags', remote, `refs/heads/${branch}:${remoteRef}`], { env: remoteEnv() });
    return repoGit(['rev-parse', '--verify', `${remoteRef}^{commit}`]).trim();
  };

  for (let attempt = 1; attempt <= 8; attempt++) {
    const tip = fetchTip();
    if (tip) {
      let tipMain;
      try { tipMain = JSON.parse(repoGit(['show', `${tip}:package.json`]).toString()).gitHead; }
      catch { throw new Error(`package: ${branch} tip ${tip} has no package.json gitHead`); }
      if (!/^[0-9a-f]{40,64}$/.test(tipMain ?? '')) throw new Error(`package: ${branch} tip ${tip} has no usable gitHead`);
      if (tipMain === main) {
        console.log(`publish-package: ${branch} is already at main ${main}`);
        break;
      }
      if (!isAncestor(tipMain, main) && isAncestor(main, tipMain)) {
        console.log(`publish-package: ${branch} already has newer main ${tipMain}; leaving it (this run is ${main})`);
        break;
      }
      if (!isAncestor(tipMain, main)) {
        throw new Error(`package: ${branch} is packed from ${tipMain}, which is not in ${main}'s history; refusing to rewrite it`);
      }
    }
    const commitArgs = ['commit-tree', tree];
    if (tip) commitArgs.push('-p', tip);
    commitArgs.push('-m', message);
    const commit = repoGit(commitArgs, { env: { ...safeEnv, ...author } }).trim();
    try {
      repoGit(['push', '--porcelain', remote, `${commit}:refs/heads/${branch}`], { env: remoteEnv() });
      console.log(`publish-package: committed main ${main} to ${branch} as ${commit}`);
      break;
    } catch (e) {
      const stderr = String(e.stderr ?? '');
      const now = fetchTip();
      /* another run moved the branch between our fetch and push: retry on the new tip */
      if (now && now !== tip) {
        if (attempt === 8) throw new Error(`package: push to ${branch} was refused after 8 attempts:\n${stderr}`);
        continue;
      }
      throw new Error(`package: push to ${branch} failed:\n${stderr}`);
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
