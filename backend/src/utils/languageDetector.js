const DEVANAGARI_RE = /[\u0900-\u097F]/g;
const ROMAN_NEPALI_WORDS = new Set([
  'chha', 'cha', 'chaa', 'ho', 'haina', 'garnuhos', 'garnus', 'pathaunu',
  'paisa', 'khata', 'bank', 'otp', 'code', 'login', 'garne', 'mero', 'tapai',
  'tapaiko', 'chhito', 'turunt', 'baki', 'chhut', 'prize', 'jitnu', 'lagxa',
  'bhayo', 'garnu', 'sath', 'sanga', 'kripaya', 'mahattwapurna', 'suraksha',
]);
const ENGLISH_WORDS = new Set([
  'the', 'and', 'your', 'account', 'verify', 'password', 'click', 'here',
  'urgent', 'bank', 'security', 'suspended', 'login', 'update', 'prize',
  'winner', 'transfer', 'payment', 'refund', 'support', 'team', 'confirm',
]);

export function detectLanguage(text = '') {
  const input = String(text || '').trim();
  if (!input) return 'english';

  const devanagariMatches = input.match(DEVANAGARI_RE) || [];
  if (devanagariMatches.length >= 2) {
    return 'nepali';
  }

  const tokens = input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let nepaliScore = 0;
  let englishScore = 0;

  for (const token of tokens) {
    if (ROMAN_NEPALI_WORDS.has(token)) nepaliScore += 1;
    if (ENGLISH_WORDS.has(token)) englishScore += 1;
  }

  if (nepaliScore >= 2 && nepaliScore >= englishScore) {
    return 'romanized_nepali';
  }
  return 'english';
}
