import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync, linkSync, lstatSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { regularFiles, readCheckedFile, replaceGeneratedFile } from '../lib/files.mjs';
import { generateAssets } from '../gen-sw-assets.mjs';

test('release manifests reject linked directories and outside inputs before generating assets', () => {
  const base = mkdtempSync(join(tmpdir(), 'runway-release-'));
  const root = join(base,'repo'), outside = join(base,'outside');
  mkdirSync(root); mkdirSync(outside);
  writeFileSync(join(outside,'private.txt'),'synthetic outside sentinel');
  for (const sub of ['site','tools','docs']) mkdirSync(join(root,sub));
  writeFileSync(join(root,'site','index.html'),'synthetic game');
  writeFileSync(join(root,'site','sw.js'),'// worker');
  writeFileSync(join(root,'site','sw-assets.js'),'original manifest');
  try {
    assert.deepEqual(regularFiles(root,['site']),['site/index.html','site/sw-assets.js','site/sw.js']);
    assert.equal(readCheckedFile(root,'site/index.html').toString(),'synthetic game');
    assert.throws(() => readCheckedFile(root,'../outside/private.txt'), /escapes/);
    for (const sub of ['site','tools','docs']) {
      const link = join(root,sub,'linked');
      symlinkSync(outside,link,process.platform === 'win32' ? 'junction' : 'dir');
      assert.throws(() => regularFiles(root,['site','tools','docs']), /Linked/);
      if (sub === 'site') {
        assert.throws(() => generateAssets(join(root,'site')), /Linked/);
        assert.equal(readFileSync(join(root,'site','sw-assets.js'),'utf8'),'original manifest');
        assert.throws(() => readCheckedFile(root,'site/linked/private.txt'), /Linked/);
      }
      rmSync(link);
    }
    assert.equal(readFileSync(join(outside,'private.txt'),'utf8'),'synthetic outside sentinel');
  } finally {
    const target = realpathSync(base);
    assert.equal(dirname(target), realpathSync(tmpdir()));
    assert.ok(basename(target).startsWith('runway-release-'));
    rmSync(target,{recursive:true,force:true});
  }
});

test('release manifests reject file links without reading the target', (t) => {
  const base = mkdtempSync(join(tmpdir(),'runway-release-'));
  const root=join(base,'repo'); mkdirSync(root);
  const secret=join(base,'secret.txt'); writeFileSync(secret,'synthetic sentinel');
  try {
    try { symlinkSync(secret,join(root,'linked.txt'),'file'); }
    catch(e) { if(process.platform==='win32' && e.code==='EPERM') { t.skip('Windows file symlinks require a privilege unavailable here; junction coverage ran separately.'); return; } throw e; }
    assert.throws(() => regularFiles(root), /Linked/);
    assert.throws(() => readCheckedFile(root,'linked.txt'), /Linked/);
  } finally {
    const target=realpathSync(base);
    assert.equal(dirname(target),realpathSync(tmpdir()));
    assert.ok(basename(target).startsWith('runway-release-'));
    rmSync(target,{recursive:true,force:true});
  }
});

test('atomic generated output replaces a linked entry without overwriting its target', (t) => {
  const base=mkdtempSync(join(tmpdir(),'runway-release-'));
  const root=join(base,'repo');mkdirSync(root);
  const target=join(base,'sentinel.txt'),output=join(root,'sw-assets.js');
  writeFileSync(target,'synthetic outside sentinel');
  try {
    // Hard links work without Windows symlink privileges and expose destructive
    // reopening just as clearly: truncating output would modify this sentinel.
    linkSync(target,output);
    replaceGeneratedFile(root,'sw-assets.js','generated manifest');
    assert.equal(readFileSync(target,'utf8'),'synthetic outside sentinel');
    assert.equal(readFileSync(output,'utf8'),'generated manifest');
    rmSync(output);
    try {symlinkSync(target,output,'file');}
    catch(e) {if(process.platform==='win32'&&e.code==='EPERM'){t.diagnostic('Hard-link safety passed; file symlink privilege unavailable.');return;}throw e;}
    replaceGeneratedFile(root,'sw-assets.js','new manifest');
    assert.equal(lstatSync(output).isSymbolicLink(),false);
    assert.equal(readFileSync(target,'utf8'),'synthetic outside sentinel');
    assert.equal(readFileSync(output,'utf8'),'new manifest');
  }finally{
    const clean=realpathSync(base);assert.equal(dirname(clean),realpathSync(tmpdir()));
    assert.ok(basename(clean).startsWith('runway-release-'));rmSync(clean,{recursive:true,force:true});
  }
});
