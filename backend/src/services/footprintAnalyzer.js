import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import { env } from '../config/env.js';

function isPrivateOrBlockedIp(ip) {
  if (!ip || typeof ip !== 'string') return true;
  const clean = ip.replace(/^::ffff:/i, '');
  const version = net.isIP(clean);
  if (version === 4) {
    const parts = clean.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }
  if (version === 6) {
    const lower = clean.toLowerCase();
    if (lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
      return true;
    }
    return false;
  }
  return true;
}

function extractDomain(target) {
  if (!target) return null;
  const s = String(target).trim();
  if (s.includes('@')) {
    const parts = s.split('@');
    return parts[1]?.toLowerCase() || null;
  }
  try {
    const u = new URL(s.includes('://') ? s : `https://${s}`);
    return u.hostname.toLowerCase();
  } catch {
    return null;
  }
}

async function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label}_timeout`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function inspectDns(domain, timeoutMs) {
  const summary = { a: [], aaaa: [], mx: [], spf: false, dmarc: false };
  const warnings = [];

  if (net.isIP(domain)) {
    if (isPrivateOrBlockedIp(domain)) {
      return { summary, warnings: ['ssrf_blocked_ip'], blocked: true };
    }
    summary.a = [domain];
    return { summary, warnings, blocked: false };
  }

  try {
    summary.a = await withTimeout(dns.resolve4(domain), timeoutMs, 'dns_a');
  } catch {
    // ignore
  }
  try {
    summary.aaaa = await withTimeout(dns.resolve6(domain), timeoutMs, 'dns_aaaa');
  } catch {
    // ignore
  }

  const allIps = [...summary.a, ...summary.aaaa];
  if (allIps.some(isPrivateOrBlockedIp)) {
    return { summary, warnings: ['ssrf_blocked_resolved_ip'], blocked: true };
  }

  try {
    const mx = await withTimeout(dns.resolveMx(domain), timeoutMs, 'dns_mx');
    summary.mx = mx.map((r) => r.exchange);
  } catch {
    // ignore
  }

  try {
    const txt = await withTimeout(dns.resolveTxt(domain), timeoutMs, 'dns_txt');
    const flat = txt.flat().join(' ');
    summary.spf = /v=spf1/i.test(flat);
  } catch {
    // ignore
  }

  try {
    const dmarcTxt = await withTimeout(dns.resolveTxt(`_dmarc.${domain}`), timeoutMs, 'dns_dmarc');
    summary.dmarc = dmarcTxt.flat().join(' ').toLowerCase().includes('v=dmarc1');
  } catch {
    // ignore
  }

  return { summary, warnings, blocked: false };
}

async function inspectTls(domain, timeoutMs) {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: domain, port: 443, servername: domain, rejectUnauthorized: false },
      () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        if (!cert || !cert.subject) {
          return resolve(null);
        }
        const validTo = cert.valid_to ? new Date(cert.valid_to) : null;
        const expired = validTo ? validTo.getTime() < Date.now() : false;
        resolve({
          issuer: cert.issuer?.O || cert.issuer?.CN || 'unknown',
          validFrom: cert.valid_from || null,
          validTo: cert.valid_to || null,
          expired,
        });
      },
    );
    socket.setTimeout(timeoutMs, () => {
      socket.destroy();
      resolve(null);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(null);
    });
  });
}

async function inspectRedirects(rawUrl, timeoutMs, maxRedirects) {
  const chain = [];
  let current = rawUrl.includes('://') ? rawUrl : `https://${rawUrl}`;

  for (let i = 0; i <= maxRedirects; i += 1) {
    let parsed;
    try {
      parsed = new URL(current);
    } catch {
      break;
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) break;
    if (net.isIP(parsed.hostname) && isPrivateOrBlockedIp(parsed.hostname)) {
      chain.push({ url: current, status: null, blocked: true });
      break;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(current, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
      });
      chain.push({ url: current, status: res.status });
      const loc = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && loc) {
        current = new URL(loc, current).toString();
      } else {
        break;
      }
    } catch {
      chain.push({ url: current, status: null, error: 'fetch_failed' });
      break;
    } finally {
      clearTimeout(timer);
    }
  }
  return chain;
}

async function lookupRdapAgeDays(domain, timeoutMs) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/rdap+json' },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const regEvent = (data.events || []).find((e) => e.eventAction === 'registration');
    if (!regEvent?.eventDate) return null;
    const ageMs = Date.now() - new Date(regEvent.eventDate).getTime();
    return Number.isFinite(ageMs) ? Math.max(0, Math.floor(ageMs / (1000 * 60 * 60 * 24))) : null;
  } catch {
    return null;
  }
}

export async function analyzeFootprints({ urls = [], sender = '', enabled = env.footprintEnabled } = {}) {
  if (!enabled) {
    return { enabled: false, findings: [], indicators: [] };
  }

  const targets = [];
  for (const u of urls) targets.push({ target: u, type: 'url' });
  if (sender) targets.push({ target: sender, type: 'sender' });

  const findings = [];
  const indicators = [];

  for (const item of targets.slice(0, 5)) {
    const domain = extractDomain(item.target);
    if (!domain) continue;

    const dnsRes = await inspectDns(domain, env.footprintTimeoutMs);
    const riskSignals = [];
    const warnings = [...dnsRes.warnings];

    let domainAgeDays = null;
    let tlsSummary = null;
    let redirectChain = [];

    if (!dnsRes.blocked) {
      domainAgeDays = await lookupRdapAgeDays(domain, env.footprintTimeoutMs);
      tlsSummary = await inspectTls(domain, env.footprintTimeoutMs);
      if (item.type === 'url') {
        redirectChain = await inspectRedirects(item.target, env.footprintTimeoutMs, env.footprintMaxRedirects);
      }

      if (domainAgeDays !== null && domainAgeDays < 30) {
        riskSignals.push('newly_registered_domain');
      }
      if (!dnsRes.summary.dmarc) {
        riskSignals.push('missing_dmarc');
      }
      if (tlsSummary?.expired) {
        riskSignals.push('expired_tls_certificate');
      }
      if (redirectChain.length > env.footprintMaxRedirects) {
        riskSignals.push('excessive_redirects');
      }
    }

    if (riskSignals.length > 0) {
      indicators.push({
        id: 'footprint_infrastructure_risk',
        category: 'footprint',
        severity: riskSignals.includes('expired_tls_certificate') || riskSignals.includes('newly_registered_domain') ? 'high' : 'medium',
        description: `Footprint signals for ${domain}: ${riskSignals.join(', ')}`,
        sources: ['footprint'],
      });
    }

    findings.push({
      target: item.target,
      type: item.type,
      domainAgeDays,
      dnsSummary: dnsRes.summary,
      tlsSummary,
      redirectChain,
      riskSignals,
      warnings,
    });
  }

  return { enabled: true, findings, indicators };
}
