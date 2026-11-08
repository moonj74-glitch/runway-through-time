// Restyle feedback: what Inés says when no single change helps, and the comparison with the last walk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT, BRIEFS, BRIEF_ORDER, STARTER } from '../../site/js/content/index.js';
import { score } from '../../site/js/core/scorer.js';
import { judgeLines, inesNext, walkDelta } from '../../site/js/core/feedback.js';
import { suggest } from '../../site/js/core/suggest.js';
import { groupPool, generateCandidate } from '../../site/js/core/rivals.js';
import { mulberry32, fnv1a32 } from '../../site/js/core/hash.js';
import { BANNED } from '../../site/js/content/comments.js';

const line = (judge, s) => ({ judge, score: s });

test('inesNext names the lowest scored category and its judge; Craft counts only when scored', () => {
  const t = inesNext([line('odette', 88), line('jun', 62), line('nana', null), line('marcus', 70)]);
  assert.equal(t.judge.id, 'jun');
  assert.equal(t.text, 'Start with color, the lowest score (62): Jun\'s note says what is missing. Changing two pieces together may help more than one.');
  assert.equal(inesNext([line('odette', 50), line('jun', 80), line('nana', 50), line('marcus', 90)]).judge.id, 'odette', 'ties go in judging order');
  assert.equal(inesNext([line('odette', 95), line('jun', 90), line('nana', null), line('marcus', 100)]).line, null);
  assert.match(inesNext([line('odette', 95), line('jun', 90), line('nana', null), line('marcus', 100)]).text, /already close to its best/);
});

test('walkDelta reports the total and every category that moved', () => {
  const a = { total: 78, T: 80, C: 62, K: null, P: 90 }, b = { total: 84, T: 80, C: 80, K: null, P: 85 };
  assert.equal(walkDelta(a, b), 'Up 6 from your last walk (78 to 84). Color 62 to 80 (+18), Creativity 90 to 85 (−5).');
  assert.equal(walkDelta(b, a), 'Down 6 from your last walk (84 to 78). Color 80 to 62 (−18), Creativity 85 to 90 (+5).');
  assert.equal(walkDelta(a, { ...a }), 'Same total as your last walk (78). No category changed.');
  assert.equal(walkDelta(a, { ...a, K: 70, total: 76 }), 'Down 2 from your last walk (78 to 76). Craft now scored (70).');
});

test('every dead end in a Restyle chain still gets a pointer that names a real judge note', () => {
  let deadEnds = 0;
  for (const bid of BRIEF_ORDER) {
    const brief = BRIEFS[bid], bySlot = groupPool([...STARTER], CONTENT), stream = mulberry32(fnv1a32('dead:' + bid));
    for (let n = 0; n < 40; n++) {
      let look = generateCandidate(stream, bySlot);
      if (!look) continue;
      for (let step = 0; step < 8; step++) {
        const sg = suggest(look, brief, CONTENT, [...STARTER], () => true);
        if (!sg.ok) break;
        if (sg.best) { look = sg.best.look; continue; }
        deadEnds++;
        const r = score(look, brief, CONTENT);
        const lines = judgeLines(r, look, brief, CONTENT, `s-${bid}-${n}`, step + 1);
        const next = inesNext(lines);
        assert.ok(next && next.text.length > 20);
        const scored = lines.filter((l) => l.score !== null).map((l) => l.score);
        if (Math.min(...scored) >= 90) assert.equal(next.line, null);
        else { assert.equal(next.line.score, Math.min(...scored)); assert.ok(next.line.template, 'that judge has a note to point to'); }
        assert.ok(!new RegExp(`\\b(${BANNED.join('|')})\\b`, 'i').test(next.text));
        break;
      }
    }
  }
  assert.ok(deadEnds > 50, `dead ends found: ${deadEnds}`);
});

test('judge lines agree in number: items named in the plural are named as a pair', async () => {
  const { BANK } = await import('../../site/js/content/comments.js');
  const { fill, judgeItemName } = await import('../../site/js/core/feedback.js');
  const { ITEMS_LIST } = await import('../../site/js/content/items.js');
  const plural = ITEMS_LIST.filter((i) => judgeItemName(i.name) !== i.name);
  // names ending in s whose main noun is singular keep their name
  for (const n of ['Cloche with velvet leaves', 'Lace gown with gold spangles']) assert.equal(judgeItemName(n), n);
  assert.deepEqual(plural.map((i) => i.name).sort(), ['Elbow-length suede gloves', 'Embroidered satin pumps', 'Leather oxfords', 'Loafers', 'Relaxed trousers', 'Silk stockings', 'Simple sandals', 'T-strap evening shoes', 'Tuxedo trousers']);
  const templates = Object.values(BANK).flatMap((codes) => Object.values(codes).flatMap((bands) => Object.values(bands).flat())).filter((t) => t.includes('{item}') || t.includes('{other}'));
  for (const it of plural) for (const t of templates) {
    const text = fill(t, { item: judgeItemName(it.name), other: judgeItemName(it.name), swatch: 'black', rule: 'An agbada is worn over other clothing.' }, 'they');
    assert.match(text, /[Pp]air of /, text);
    assert.doesNotMatch(text, /s's\b/, `no "s's" possessive: ${text}`);
    assert.doesNotMatch(text, /\b(That|The) (tuxedo|relaxed|leather|simple|silk|embroidered|elbow|T-strap)\b[^.?!]*\b(trousers|shoes|pumps|gloves|sandals|loafers|oxfords|stockings) (is|has|was|carries|isn't|doesn't)\b/i, text);
  }
  assert.equal(fill('That {item}? Memorable.', { item: judgeItemName('Tuxedo trousers') }, 'they'), 'That pair of tuxedo trousers? Memorable.');
  assert.equal(fill('{item} sealed it.', { item: judgeItemName('T-strap evening shoes') }, 'they'), 'Pair of T-strap evening shoes sealed it.');
  assert.equal(judgeItemName('Cloche with velvet leaves'), 'Cloche with velvet leaves', 'singular names are unchanged');
  assert.equal(judgeItemName('Sokoto'), 'Sokoto');
  // no template puts a possessive straight after an item placeholder ("gloves's")
  for (const t of templates) assert.doesNotMatch(t, /\{(item|other)\}'s/, t);
});

test('rival comparison names only the categories a rival won, and skips unscored Craft', async () => {
  const { rivalEdges, scoreLine } = await import('../../site/js/core/feedback.js');
  const mine = { T: 80, C: 70, K: null, P: 90 };
  assert.deepEqual(rivalEdges(mine, { T: 85, C: 70, K: 60, P: 95 }).map((e) => [e.name, e.theirs, e.mine]), [['Theme', 85, 80], ['Creativity', 95, 90]]);
  assert.deepEqual(rivalEdges(mine, { T: 80, C: 60, K: 100, P: 90 }), [], 'ties and lower scores are not edges; Craft unscored for the player is skipped');
  assert.deepEqual(rivalEdges({ T: 50, C: 50, K: 50, P: 50 }, { T: 50, C: 50, K: null, P: 50 }), []);
  assert.equal(scoreLine(mine), 'Theme 80 · Color 70 · Craft not scored · Creativity 90');
});
