// Writes docs/content-flags.md from the content tables, so the flag list always matches what ships.
import { writeFileSync } from 'node:fs';
import { BRIEFS, BRIEF_ORDER, ITEMS_LIST, RULES, ARCHIVE_ORDER } from '../site/js/content/index.js';

const L = ['# Content flags (v0.1.0 test candidate)', '',
  'Production scoring is **not** established by the planning dossier alone. Nothing in this build is certified. The game shows these flags to players on each brief and on the Research status screen.', '',
  '## How the build gates them', '',
  '- **Harlem briefs (HA, HB): test candidate.** Their elements come from dossier items labeled DOCUMENTED. Rewards run as a test economy, labeled "test build" in the game.',
  '- **New York and Lagos briefs (FA, FB, LA, LB): preview.** Fully playable and scored, but every committed attempt pays 0 thread, and any surprise is stored as *held* (golden thread or Archive piece shown as "would have been", never granted). The ledger and save validation enforce this.',
  '- **Archive manifests:** Harlem is marked validated for this build\'s internal checks; New York and Lagos are unvalidated, so an Archive surprise there is held, never treated as exhaustion.',
  '- Items whose uses are not established for production carry `provisional: true` and say "still being checked" in their info panel.', '',
  '## Open items named by the coordinator (RTv34, RTv36)', '',
  '1. **LB (Lagos office day): independent office-use corroboration is open.** The BusinessDay citations (Lagos S34, S35, S36) share an author or advice, or describe off-duty wear; they do not prove Lagos office use. LB stays preview; its single element E1 is scored only as a preview.',
  '2. **LA (Lagos owambe): Craft scope is open.** CL1 (agbada worn over other clothing, Met 2014.751.1) is scored in preview only. CL2 (agbada requires sokoto) is **held and not scored**: an ensemble association does not prove a requirement (RTv33).',
  '3. **New York and Lagos item validation is open.** Most New York records say where a piece was *made*, not where it was *worn*; Lagos practice rests on reporting (corroborated-interpretation proposal still pending).',
  '4. **Aso oke 24-hour jacket-weaving claim: unverified.** Removed from the Aso oke card.',
  '5. **LA event cloth colors** (coral and gold) and the LA palette are the game\'s own choice for a fictional event; the documented practice is only that celebrants set colors per event.', '',
  '## Briefs', ''];
for (const id of BRIEF_ORDER) {
  const b = BRIEFS[id];
  L.push(`### ${id} ${b.title} (${b.status})`, '');
  for (const f of b.flags) L.push(`- ${f}`);
  if (b.craft.length) for (const r of b.craft) L.push(`- Craft rule ${r}: ${RULES[r].text} Status: ${RULES[r].status}.`);
  L.push('');
}
L.push('## Craft rules', '');
for (const r of Object.values(RULES)) L.push(`- **${r.id}** (${r.status}): ${r.text} Evidence: ${r.ev}, ${r.src}. ${r.note}`);
L.push('', '## Items with provisional uses', '', '| Item | Use record | Why provisional |', '|---|---|---|');
for (const i of ITEMS_LIST.filter((x) => x.provisional)) {
  for (const u of i.uses.filter((x) => x.provisional)) L.push(`| ${i.name} (\`${i.id}\`) | ${u.region} ${u.from}–${u.to}, ${u.basis}, ${u.ev} (${u.src}) | ${u.note || 'Interpretation, pending validation.'} |`);
}
L.push('', '## Other recorded interpretations', '',
  '- **Retail availability counts as in-region (decision D3).** The T-strap shoes were sold by Saks in New York in 1924–25 (Met 2009.300.3776a,b). This is availability, not proof of wear in Harlem. Under a stricter reading they would score "near" (−5 Period) in HA and HB.',
  '- **Dinner jacket (`n-jacket-dinner`)** models an American 1959–60 jacket (Met 1974.56.1): an evidence gap (RTv5 B.5). Under Pitch v2 9.3 it scores **out** for the 1950s briefs, not "near" as RTv5 0.7 item 4 suggested; the operative rule wins.',
  '- **Watch chain** may have been drawn on the negative (NGA). It is labeled that way in its info panel.',
  '- **Item colors:** every default that isn\'t from a model object is labeled "Colors are the game\'s own interpretation". Only the aso oke types (etu, sanyan) and the event cloth are locked.',
  `- **Archive pieces:** ${Object.entries(ARCHIVE_ORDER).map(([t, a]) => `${t}: ${a.items.join(', ')} (${a.validated ? 'validated for this build' : 'unvalidated'})`).join('; ')}.`,
  '');
writeFileSync(new URL('../docs/content-flags.md', import.meta.url), L.join('\n'));
console.log('wrote docs/content-flags.md');
