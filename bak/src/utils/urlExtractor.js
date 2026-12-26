const EXPLICIT_URL_RE = /https?:\/\/[^\s<>"')]+/gi;
const BARE_URL_RE = /(?:^|\s)((?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"')]*)?)/gi;

const SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'cutt.ly',
  'rb.gy',
]);

const HIGH_ABUSE_TLDS = new Set([
  'tk', 'ml', 'ga', 'cf', 'gq',
  'zip', 'mov', 'top', 'xyz', 'click', 'rest',
]);

const BRAND_KEYWORDS = [
  'paypal', 'apple', 'microsoft', 'google',
  'amazon', 'esewa', 'khalti', 'nic',
  'nabil', 'binance',
];

const CREDENTIAL_PATH_RE =
  /\/(?:login|signin|verify|update|wallet|reset|auth|confirm|otp|kyc)(?:[/?#]|$)/i;

function looksLikeRandomHostname(host) {
  const labels = host.split('.');
  const domainLabel = labels.length >= 2 ? labels[labels.length - 2] : '';

  if (!/^[a-z]{5,12}$/.test(domainLabel)) {
    return false;
  }

  const vowels = (domainLabel.match(/[aeiou]/g) || []).length;
  const vowelRatio = vowels / domainLabel.length;

  return vowelRatio <= 0.2;
}

export function extractUrls(text = '', extraUrls = []) {
  const found = new Set();

  for (const url of Array.isArray(extraUrls) ? extraUrls : []) {
    if (typeof url === 'string' && url.trim()) {
      found.add(url.trim());
    }
  }

  const raw = String(text || '');

  for (const match of raw.match(EXPLICIT_URL_RE) || []) {
    found.add(match.replace(/[.,;!?]+$/, ''));
  }

  for (const match of raw.matchAll(BARE_URL_RE)) {
    const candidate = (match[1] || '').replace(/[.,;!?]+$/, '');

    if (!candidate || candidate.includes('@')) {
      continue;
    }

    if (!/^https?:\/\//i.test(candidate)) {
      found.add(`http://${candidate}`);
    } else {
      found.add(candidate);
    }
  }

  return Array.from(found);
}

export function scoreUrlStructure(rawUrl) {
  const reasons = [];
  let score = 0;
  let parsed;

  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      url: rawUrl,
      host: '',
      score: 25,
      reasons: ['malformed_url'],
    };
  }

  const host = parsed.hostname.toLowerCase();
  const full = String(rawUrl).toLowerCase();

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    score += 30;
    reasons.push('unsupported_protocol');
  }

  if (parsed.protocol !== 'https:') {
    score += 15;
    reasons.push('non_https_scheme');
  }

  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    score += 30;
    reasons.push('raw_ipv4_host');
  }

  if (parsed.username || parsed.password || full.includes('@')) {
    score += 25;
    reasons.push('embedded_credentials_or_at');
  }

  if (host.includes('xn--')) {
    score += 25;
    reasons.push('punycode_domain');
  }

  const labels = host.split('.').filter(Boolean);

  if (labels.length >= 4) {
    score += 15;
    reasons.push('deep_subdomains');
  }

  if (SHORTENERS.has(host)) {
    score += 20;
    reasons.push('url_shortener');
  }

  const tld = labels[labels.length - 1] || '';

  if (HIGH_ABUSE_TLDS.has(tld)) {
    score += 15;
    reasons.push('high_abuse_tld');
  }

  const hasBrandKeyword = BRAND_KEYWORDS.some((brand) =>
    host.includes(brand),
  );

  const isExpectedBrandDomain = BRAND_KEYWORDS.some(
    (brand) => host === `${brand}.com` || host.endsWith(`.${brand}.com`),
  );

  if (hasBrandKeyword && !isExpectedBrandDomain) {
    score += 25;
    reasons.push('brand_lookalike_domain');
  }

  if (CREDENTIAL_PATH_RE.test(parsed.pathname + parsed.search)) {
    score += 20;
    reasons.push('credential_harvest_path');
  }

  if (host.length > 35) {
    score += 10;
    reasons.push('long_hostname');
  }

  if (looksLikeRandomHostname(host)) {
    score += 15;
    reasons.push('random_looking_hostname');
  }

  return {
    url: rawUrl,
    host,
    score: Math.min(100, score),
    reasons,
  };
}