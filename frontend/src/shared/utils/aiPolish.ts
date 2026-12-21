/**
 * Frontend-only text polishing for free-text remarks fields.
 *
 * Converts common Thanglish (Tamil written in English letters) workplace
 * phrases into formal corporate English, fixes common spelling typos,
 * capitalizes sentence starts, cleans extra spaces, and ensures a proper
 * ending period. No backend, API keys, or network calls involved.
 */

const PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\btraining\s+mudi\w*/gi, 'completed mandatory training'],
  [/\bjoin\s+pann\w*/gi, 'joined the organization'],
  [/\bcheck\s+panni\w*/gi, 'verified'],
  [/\b(?:issue|problem)\s+iruk\w*/gi, 'an issue was noted'],
  [/\bmudi(?!yala|yaadhu|yadhu)\w*/gi, 'completed'],
  [/\bpanni\w*/gi, 'completed'],
  [/\b(?:seithachu|seydhachu|seidhaachu|seythachu)\b/gi, 'completed'],
  [/\birukanga\b/gi, 'is available'],
  [/\birukku\b/gi, 'is available'],
  [/\biruku\b/gi, 'is available'],
  [/\billa\b/gi, 'not available'],
  [/\bkonjam\b/gi, 'slightly'],
  [/\bromba\b/gi, 'very'],
  [/\bnalla+\b/gi, 'well'],
];

const SPELLING_FIXES: Record<string, string> = {
  employe: 'employee',
  employes: 'employees',
  deparetment: 'department',
  departement: 'department',
  deparment: 'department',
  mobial: 'mobile',
  recieved: 'received',
  recieve: 'receive',
  saftey: 'safety',
  compleated: 'completed',
  traning: 'training',
  verifed: 'verified',
  verifide: 'verified',
  adress: 'address',
  emial: 'email',
  desingation: 'designation',
  desigation: 'designation',
  informaton: 'information',
  requred: 'required',
  pendng: 'pending',
  aproved: 'approved',
  submited: 'submitted',
  documnet: 'document',
  teh: 'the',
};

const SPELLING_RE = new RegExp(`\\b(${Object.keys(SPELLING_FIXES).join('|')})\\b`, 'gi');

/**
 * Polishes raw remarks text into clean, professional corporate English.
 * Returns an empty string for empty input.
 */
export function aiPolishRemarks(text: string): string {
  let result = String(text ?? '').trim();
  if (!result) return '';

  // 1. Thanglish phrases -> formal English (longest/most-specific first).
  for (const [pattern, replacement] of PHRASE_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }

  // 2. Common spelling typos.
  result = result.replace(SPELLING_RE, (match) => SPELLING_FIXES[match.toLowerCase()] ?? match);

  // 3. Standalone pronoun + spacing cleanup.
  result = result.replace(/\bi\b/g, 'I');
  result = result.replace(/\s+/g, ' ').trim();
  result = result.replace(/\s+([.,!?])/g, '$1');
  result = result.replace(/([.,!?])([A-Za-z])/g, '$1 $2');

  // 4. Capitalize the first letter of every sentence.
  result = result.replace(/(^\s*)([a-z])/g, (_m, lead: string, ch: string) => lead + ch.toUpperCase());
  result = result.replace(/([.!?]\s+)([a-z])/g, (_m, lead: string, ch: string) => lead + ch.toUpperCase());

  // 5. Proper ending punctuation.
  if (result && !/[.!?]$/.test(result)) {
    result += '.';
  }

  return result;
}
