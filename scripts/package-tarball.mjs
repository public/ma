// Reads an npm pack tarball without running tar or anything in it. Only regular files and
// directories under package/ are accepted (no .git entry, symlinks or other file types), so a
// tarball cannot smuggle in a hook, a link or code. Used by both package scripts.
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';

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
export function unpackPackageTarball(tgz, destination) {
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
