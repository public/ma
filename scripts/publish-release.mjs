// Makes a GitHub release for a version of ma from the tarball the build job packed.
// .github/workflows/package.yml runs this in a write job after the read-only build job (which runs
// npm ci --ignore-scripts, npm pack and records the tarball's sha256). This script runs no npm and
// nothing out of the tarball: it imports only Node's built-in modules and reads the tarball with
// package-tarball.mjs, which accepts only regular files and directories under package/.
//
// It checks whether the version in main's package.json already has a published release: if so it
// leaves it untouched and succeeds, so merges without a version change do nothing. 0.0.0 never
// releases. Otherwise it uses the notes in releases/<version>.md, deletes any leftover draft with
// that tag (a draft was never public), creates a fresh draft release with tag v<version> at the
// built commit, uploads the tarball, checks the file's sha256, then publishes it, so a run that
// breaks off leaves nothing public and the next run makes the version's release. GitHub creates
// the tag when the draft is published; a published release and its file are never replaced.
// Versions must be plain x.y.z. If publishing answers with an error, the script reads the release
// again and ends green if the tag and file are right; it fails unless GitHub reports it immutable.
// Written to be testable against a stand-in GitHub API: GITHUB_API_URL points at it and the upload
// URL comes from the API's response. Requires GITHUB_TOKEN (or GH_TOKEN).
//
// Run from a ma checkout:
//   node scripts/publish-release.mjs --repo public/ma --main <commit> --tarball <file> --sha256 <hex>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unpackPackageTarball } from './package-tarball.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const argv = process.argv.slice(2);
const option = name => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? undefined : argv[i + 1];
};
const repo = option('repo') ?? 'public/ma';
const mainArg = option('main') ?? 'HEAD';
const tarballArg = option('tarball');
const expectedArg = option('sha256') ?? process.env.EXPECTED_SHA256;
const api = (process.env.GITHUB_API_URL ?? 'https://api.github.com').replace(/\/+$/, '');
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
delete gitEnv.GITHUB_TOKEN;
delete gitEnv.GH_TOKEN;
for (const key of Object.keys(gitEnv)) if (key.startsWith('GIT_CONFIG_')) delete gitEnv[key];
function git(args, allowFailure = false) {
  try {
    return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-C', root, ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv,
    }).trim();
  } catch (e) {
    if (allowFailure) return null;
    throw new Error(`git ${args.join(' ')} failed: ${String(e.stderr || e.message).trim()}`);
  }
}
function readAt(commit, path) {
  try {
    return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-C', root, 'show', `${commit}:${path}`], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv,
    });
  } catch (e) {
    const err = String(e.stderr || '');
    if (/does not exist in|exists on disk, but not in|unknown revision|invalid object name|bad revision/.test(err)) return null;
    throw new Error(`git show ${commit}:${path} failed: ${err.trim() || e.message}`);
  }
}
function readJsonAt(commit, path) {
  const text = readAt(commit, path);
  if (text === null) throw new Error(`${path} is not in commit ${commit}`);
  try { return JSON.parse(text); }
  catch { throw new Error(`${path} at ${commit} is not valid JSON`); }
}

async function request(method, target, { body, headers = {}, allow = [] } = {}) {
  const url = /^https?:\/\//.test(target) ? target : `${api}${target}`;
  const reqHeaders = {
    accept: 'application/vnd.github+json',
    authorization: `Bearer ${token ?? ''}`,
    'user-agent': 'ma-publish-release',
    'x-github-api-version': '2022-11-28',
    ...headers,
  };
  let payload;
  if (body !== undefined) {
    if (Buffer.isBuffer(body)) payload = body;
    else { payload = JSON.stringify(body); reqHeaders['content-type'] ??= 'application/json'; }
  }
  let res;
  try { res = await fetch(url, { method, headers: reqHeaders, body: payload, redirect: 'follow' }); }
  catch (e) { throw new Error(`GitHub API ${method} ${target} failed: ${e.message}`); }
  const buffer = Buffer.from(await res.arrayBuffer());
  const text = buffer.toString('utf8');
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!res.ok && !allow.includes(res.status)) {
    const errors = Array.isArray(json?.errors)
      ? json.errors.map(e => (typeof e === 'string' ? e : [e?.code, e?.message].filter(Boolean).join(': ') || JSON.stringify(e))).filter(Boolean).join(', ')
      : '';
    const detail = [json?.message ?? text, errors].filter(Boolean).join(': ').trim().slice(0, 500);
    const err = new Error(`GitHub API ${method} ${target} returned ${res.status}${detail ? `: ${detail}` : ''}`);
    err.status = res.status;
    throw err;
  }
  return { status: res.status, ok: res.ok, buffer, text, json };
}

async function listReleases() {
  const all = [];
  for (let page = 1; page <= 20; page++) {
    const res = await request('GET', `/repos/${repo}/releases?per_page=100&page=${page}`);
    if (!Array.isArray(res.json)) throw new Error('GitHub API releases response is not a list');
    all.push(...res.json);
    if (res.json.length < 100) break;
  }
  return all;
}

async function tagCommit(tag) {
  const res = await request('GET', `/repos/${repo}/git/ref/tags/${encodeURIComponent(tag)}`, { allow: [404] });
  if (res.status === 404) return null;
  let object = res.json?.object;
  if (!object?.sha) throw new Error(`GitHub API tag ${tag} response has no object`);
  if (object.type === 'tag') {
    const deref = await request('GET', `/repos/${repo}/git/tags/${object.sha}`);
    object = deref.json?.object;
    if (!object?.sha) throw new Error(`GitHub API tag object ${tag} response has no target`);
  }
  return object.sha;
}

function uploadUrlFor(release, filename) {
  const fallback = `${api}/repos/${repo}/releases/${release.id}/assets`;
  const template = typeof release.upload_url === 'string' && release.upload_url ? release.upload_url : fallback;
  const base = template.replace(/\{\?[^}]*\}$/, '');
  return `${base}${base.includes('?') ? '&' : '?'}name=${encodeURIComponent(filename)}`;
}

async function verifyUploaded(uploaded, name, expected) {
  let digest = typeof uploaded?.digest === 'string' ? uploaded.digest : null;
  if (!digest && uploaded?.id) {
    try {
      const meta = await request('GET', `/repos/${repo}/releases/assets/${uploaded.id}`);
      if (typeof meta.json?.digest === 'string') digest = meta.json.digest;
    } catch { /* the download below is the fallback */ }
  }
  if (digest) {
    const match = /^sha256:([0-9a-f]{64})$/i.exec(digest);
    if (!match || match[1].toLowerCase() !== expected.toLowerCase()) {
      throw new Error(`asset ${name} reports sha256 ${digest}, expected sha256:${expected}`);
    }
    return;
  }
  if (!uploaded?.id) throw new Error(`asset ${name} returned no id or sha256 digest`);
  const downloaded = await request('GET', `/repos/${repo}/releases/assets/${uploaded.id}`, {
    headers: { accept: 'application/octet-stream' },
  });
  const actual = createHash('sha256').update(downloaded.buffer).digest('hex');
  if (actual !== expected.toLowerCase()) {
    throw new Error(`downloaded asset ${name} has sha256 ${actual}, expected ${expected}`);
  }
}

async function getRelease(id) {
  const res = await request('GET', `/repos/${repo}/releases/${id}`);
  if (!res.json?.id) throw new Error(`GitHub API release ${id} response has no release`);
  return res.json;
}

async function publishedProblem(release, tag, main, name, expected) {
  if (release.draft !== false) return 'it is still a draft';
  if (release.tag_name !== tag) return `its tag is ${release.tag_name}, expected ${tag}`;
  let at;
  try { at = await tagCommit(tag); }
  catch (e) { return `cannot read tag ${tag}: ${e.message}`; }
  if (at !== main) return `tag ${tag} is ${at ?? 'missing'}, expected ${main}`;
  const asset = (Array.isArray(release.assets) ? release.assets : []).find(a => a?.name === name);
  if (!asset) return `it has no file ${name}`;
  try { await verifyUploaded(asset, name, expected); }
  catch (e) { return e.message; }
  return null;
}

function requireImmutable(release, tag) {
  if (release?.immutable !== true) {
    throw new Error(`GitHub did not report release ${tag} as immutable: true; enable "Release immutability" in Settings > General > Releases. The live release is left as it is.`);
  }
}

async function main() {
  const main = git(['rev-parse', '--verify', `${mainArg}^{commit}`]);
  const pkg = readJsonAt(main, 'package.json');
  const version = pkg.version;
  if (typeof version !== 'string' || !version) throw new Error(`package.json at ${main} has no version`);
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
    throw new Error(`version ${JSON.stringify(version)} in package.json at ${main} is not a plain x.y.z version`);
  }
  if (version === '0.0.0') {
    console.log('publish-release: version 0.0.0 is unversioned; no release');
    return;
  }

  const tag = `v${version}`;
  if (!token) throw new Error('GITHUB_TOKEN (or GH_TOKEN) is required to make a release');
  const releases = await listReleases();
  const published = releases.find(r => r && r.tag_name === tag && !r.draft);
  if (published) {
    console.log(`publish-release: ${tag} is already published; leaving it untouched`);
    return;
  }
  const leftoverDrafts = releases.filter(r => r && r.tag_name === tag && r.draft);

  if (!tarballArg) throw new Error('missing --tarball');
  if (!expectedArg || !/^[0-9a-f]{64}$/i.test(expectedArg)) throw new Error('missing or invalid --sha256 (64 hex digits)');
  const expected = expectedArg.toLowerCase();
  const notesPath = `releases/${version}.md`;
  const notes = readAt(main, notesPath);
  if (notes === null) {
    throw new Error(`version ${version} has no release notes at ${notesPath} in ${main}; add short notes (what is new, what breaks, what to change in an app)`);
  }
  if (!notes.trim()) throw new Error(`version ${version} has empty release notes at ${notesPath} in ${main}`);

  const tarball = tarballArg;
  if (!existsSync(tarball)) throw new Error(`no tarball at ${tarball}`);
  const bytes = readFileSync(tarball);
  const localSha = createHash('sha256').update(bytes).digest('hex');
  if (localSha !== expected) throw new Error(`tarball sha256 is ${localSha}, expected ${expected}`);
  const tmp = mkdtempSync(join(tmpdir(), 'ma-release-'));
  try {
    unpackPackageTarball(tarball, tmp);
    const packedFile = join(tmp, 'package', 'package.json');
    if (!existsSync(packedFile)) throw new Error('tarball has no package/package.json');
    let packed;
    try { packed = JSON.parse(readFileSync(packedFile, 'utf8')); }
    catch { throw new Error('tarball package/package.json is not valid JSON'); }
    if (packed.version !== version) {
      throw new Error(`tarball is version ${packed.version}, but ${main} is version ${version}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  const existingTag = await tagCommit(tag);
  if (existingTag && existingTag !== main) {
    throw new Error(`tag ${tag} points at ${existingTag}, not at the built commit ${main}; a tag is never moved. ` +
      `Delete tag ${tag}, then run the workflow on main (workflow_dispatch) again.`);
  }

  for (const draft of leftoverDrafts) {
    try {
      await request('DELETE', `/repos/${repo}/releases/${draft.id}`);
    } catch (e) {
      throw new Error(`could not delete leftover draft release ${draft.id} for ${tag}: ${e.message}. ` +
        `Delete that draft release, then run the workflow on main (workflow_dispatch) again.`);
    }
    console.log(`publish-release: deleted leftover draft release ${draft.id} for ${tag}`);
  }

  const name = basename(tarball);
  let draft;
  try {
    const created = await request('POST', `/repos/${repo}/releases`, {
      body: { tag_name: tag, target_commitish: main, name: tag, body: notes, draft: true, prerelease: false },
    });
    draft = created.json;
  } catch (e) {
    if (e.status === 422 && /already_exists/i.test(e.message)) {
      throw new Error(`${tag} already exists as a release; a release and its file are never replaced. ` +
        `Bump the version for a new release, or delete any leftover draft for ${tag} and run the workflow on main (workflow_dispatch) again.`);
    }
    throw e;
  }
  if (!draft?.id) throw new Error('creating the draft release returned no release id');

  try {
    const uploaded = await request('POST', uploadUrlFor(draft, name), {
      body: bytes,
      headers: { 'content-type': 'application/gzip', 'content-length': String(bytes.length) },
    });
    if (!uploaded.json) throw new Error('uploading the release asset returned no JSON');
    await verifyUploaded(uploaded.json, name, expected);
  } catch (e) {
    throw new Error(`${e.message}. Draft release ${draft.id} was left unpublished; ` +
      `the next run deletes that draft and makes the release for ${main} again.`);
  }

  let publishResult = null;
  let publishError = null;
  try {
    publishResult = await request('PATCH', `/repos/${repo}/releases/${draft.id}`, {
      body: { draft: false, make_latest: 'legacy' },
    });
    if (publishResult.json?.draft !== false) publishError = new Error(`publishing release ${draft.id} did not clear draft`);
  } catch (e) {
    publishError = e;
  }
  if (!publishError) {
    requireImmutable(publishResult.json, tag);
    console.log(`publish-release: published ${tag} (${publishResult.json?.html_url ?? draft.id})`);
    return;
  }

  let live = null;
  try {
    live = await getRelease(draft.id);
  } catch (readError) {
    throw new Error(`${publishError.message}. Reading release ${draft.id} back failed: ${readError.message}; ` +
      `it may be published, so check it on GitHub before doing anything.`);
  }
  const problem = live.draft === false ? await publishedProblem(live, tag, main, name, expected) : 'it is still a draft';
  if (!problem) {
    requireImmutable(live, tag);
    console.log(`publish-release: published ${tag} (${live.html_url ?? draft.id}); the publish answer failed: ${publishError.message}`);
    return;
  }
  if (live.draft === true) {
    throw new Error(`${publishError.message}. Draft release ${draft.id} is still unpublished; ` +
      `the next run deletes that draft and makes the release for ${main} again.`);
  }
  throw new Error(`${publishError.message}. Release ${draft.id} for ${tag} is not a correct published release ` +
    `(${problem}); check it on GitHub before changing anything: a live release is never deleted.`);
}

try { await main(); }
catch (e) {
  console.error(`publish-release: ${e.message}`);
  process.exitCode = 1;
}
