import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { PUBLIC_SITE_FILES, publicFiles } from '../lib/public-files.mjs';
import { generateAssets } from '../gen-sw-assets.mjs';

test('release and cache manifest reject every unreviewed public file before generating output', () => {
  const dir=mkdtempSync(join(tmpdir(),'runway-public-test-'));
  try {
    for (const name of PUBLIC_SITE_FILES) { const path=join(dir,name); mkdirSync(dirname(path),{recursive:true}); writeFileSync(path,'synthetic'); }
    assert.equal(publicFiles(dir).length,63); // 58 + the reviewed art thumbnails (js/art/thumb.js), color wheel (js/ui/colorwheel.js), House record screen (js/ui/screens/record.js), Studio alterations (js/content/alterations.js) and the content-version history (js/content/history.js)
    for (const name of ['backup.json','private.txt','private.png','app.js.map','private.zip','unreviewed.js']) {
      writeFileSync(join(dir,name),'synthetic private data');
      assert.throws(()=>publicFiles(dir),/Unreviewed/);
      assert.throws(()=>generateAssets(dir),/Unreviewed/);
      assert.equal(readFileSync(join(dir,'sw-assets.js'),'utf8'),'synthetic');
      rmSync(join(dir,name));
    }
    rmSync(join(dir,'index.html'));
    assert.throws(()=>publicFiles(dir),/missing: index.html/);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
