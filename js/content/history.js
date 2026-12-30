// Content tables from earlier versions, kept so older saves still import and their scores still verify.
// Each entry lists only what differs from the current tables.

const STOLE_010 = Object.freeze({
  region: 'us', from: 1953, to: 1953, basis: 'worn', ev: 'DOCUMENTED',
  src: 'New York S35 (Met 2009.300.784: Charles James stole made for a Washington ball, 1953)', provisional: false, note: null,
});

export function legacyContent(current) {
  const items010 = { ...current.items, 'b-stole': Object.freeze({ ...current.items['b-stole'], uses: Object.freeze([STOLE_010]) }) };
  const content010 = Object.freeze({ ...current, version: 'content-0.1.0', items: Object.freeze(items010) });
  return {
    'content-0.1.0': Object.freeze({
      content: content010,
      briefStatus: Object.freeze({ HA: 'candidate', HB: 'candidate', FA: 'preview', FB: 'preview', LA: 'preview', LB: 'preview' }),
    }),
  };
}
