import dns from "node:dns/promises";
import net from "node:net";
import tls from "node:tls";

const TIMEOUT_MS = 5000;

function isPublicIp(ip) {
  if (!ip || typeof ip !== "string") return false;

  const version = net.isIP(ip);
  if (version === 4) {
    const [a, b] = ip.split(".").map(Number);

    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }

  if (version === 6) {
    const normalized = ip.toLowerCase();

    // Only allow globally-routable 2000::/3 IPv6 addresses.
    return (
      normalized.startsWith("2") ||
      normalized.startsWith("3")
    ) && !normalized.startsWith("2001:db8:");
  }

  return false;
}

function normalizeTarget(input) {
  if (typeof input !== "string" || !input.trim()) {
    throw new Error("Enter a domain or website URL.");
  }

  const value = input.trim();
  const candidate = /^https?:\/\//i.test(value)
    ? value
    : `https://${value}`;

  let parsed;

  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("Enter a valid domain or HTTP/HTTPS URL.");
  }

  if (
    !["http:", "https:"].includes(parsed.protocol) ||
    parsed.username ||
    parsed.password ||
    !parsed.hostname
  ) {
    throw new Error("Only valid HTTP and HTTPS website URLs are supported.");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Local and internal hostnames cannot be scanned.");
  }

  if (net.isIP(hostname) && !isPublicIp(hostname)) {
    throw new Error("Private or reserved IP addresses cannot be scanned.");
  }

  return { url: parsed.href, hostname };
}

function withTimeout(promise, ms = TIMEOUT_MS) {
  let timer;

  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Request timed out")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function resolvePublicAddresses(hostname) {
  if (net.isIP(hostname)) {
    if (!isPublicIp(hostname)) {
      throw new Error("Private or reserved IP addresses cannot be scanned.");
    }

    return [{ address: hostname, family: net.isIP(hostname) }];
  }

  const records = await withTimeout(
    dns.lookup(hostname, { all: true, verbatim: true }),
  );

  if (!records.length) {
    throw new Error("The domain does not resolve to an IP address.");
  }

  // Reject the whole domain if any answer is private or reserved.
  if (records.some((record) => !isPublicIp(record.address))) {
    throw new Error("The domain resolves to a private or reserved IP address.");
  }

  return records;
}

async function inspectDns(hostname) {
  const result = {
    a: [],
    aaaa: [],
    mx: [],
    spf: false,
    dmarc: false,
  };

  if (net.isIP(hostname)) {
    result[net.isIP(hostname) === 4 ? "a" : "aaaa"] = [hostname];
    return result;
  }

  const [a, aaaa, mx, txt, dmarc] = await Promise.allSettled([
    withTimeout(dns.resolve4(hostname)),
    withTimeout(dns.resolve6(hostname)),
    withTimeout(dns.resolveMx(hostname)),
    withTimeout(dns.resolveTxt(hostname)),
    withTimeout(dns.resolveTxt(`_dmarc.${hostname}`)),
  ]);

  if (a.status === "fulfilled") result.a = a.value;
  if (aaaa.status === "fulfilled") result.aaaa = aaaa.value;
  if (mx.status === "fulfilled") {
    result.mx = mx.value.map((record) => record.exchange);
  }

  if (txt.status === "fulfilled") {
    result.spf = txt.value.flat().some((record) => /v=spf1/i.test(record));
  }

  if (dmarc.status === "fulfilled") {
    result.dmarc = dmarc.value
      .flat()
      .some((record) => /v=dmarc1/i.test(record));
  }

  return result;
}

function inspectTls(hostname, address) {
  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host: address.address,
        port: 443,
        servername: net.isIP(hostname) ? undefined : hostname,
        rejectUnauthorized: false,
        timeout: TIMEOUT_MS,
      },
      () => {
        const cert = socket.getPeerCertificate();
        const validTo = cert?.valid_to ? new Date(cert.valid_to) : null;
        const validFrom = cert?.valid_from ? new Date(cert.valid_from) : null;

        resolve({
          issuer: cert?.issuer?.O || cert?.issuer?.CN || "Unknown",
          subject: cert?.subject?.CN || hostname,
          validFrom: validFrom?.toISOString() || null,
          validTo: validTo?.toISOString() || null,
          expired: validTo ? validTo.getTime() < Date.now() : null,
          authorized: socket.authorized,
          authorizationError: socket.authorizationError || null,
        });

        socket.end();
      },
    );

    socket.setTimeout(TIMEOUT_MS, () => {
      socket.destroy();
      resolve(null);
    });

    socket.on("error", () => resolve(null));
  });
}

async function lookupDomainAge(hostname) {
  if (net.isIP(hostname)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://rdap.org/domain/${encodeURIComponent(hostname)}`,
      {
        signal: controller.signal,
        headers: { Accept: "application/rdap+json" },
      },
    );

    if (!response.ok) return null;

    const data = await response.json();
    const registration = (data.events || []).find(
      (event) => event.eventAction === "registration",
    );

    if (!registration?.eventDate) return null;

    const age = Date.now() - new Date(registration.eventDate).getTime();

    return Number.isFinite(age)
      ? Math.max(0, Math.floor(age / 86400000))
      : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function inspectFootprintTarget(input) {
  const { url, hostname } = normalizeTarget(input);

  // Resolve and validate every address before making any connection to target.
  const addresses = await resolvePublicAddresses(hostname);

  const [dnsSummary, domainAgeDays, tlsSummary] = await Promise.all([
    inspectDns(hostname),
    lookupDomainAge(hostname),
    inspectTls(hostname, addresses[0]),
  ]);

  const riskSignals = [];
  const warnings = [
    "Redirect-chain inspection is not performed in this version.",
    "No commercial domain or IP threat-intelligence database is queried.",
  ];

  if (domainAgeDays !== null && domainAgeDays < 30) {
    riskSignals.push("newly_registered_domain");
  }

  if (!dnsSummary.dmarc) {
    riskSignals.push("missing_dmarc");
  }

  if (!dnsSummary.spf) {
    riskSignals.push("missing_spf");
  }

  if (tlsSummary?.expired) {
    riskSignals.push("expired_tls_certificate");
  }

  if (tlsSummary && !tlsSummary.authorized) {
    riskSignals.push("tls_certificate_validation_failed");
  }

  let score = 0;

  if (riskSignals.includes("newly_registered_domain")) score += 35;
  if (riskSignals.includes("expired_tls_certificate")) score += 35;
  if (riskSignals.includes("tls_certificate_validation_failed")) score += 20;
  if (riskSignals.includes("missing_dmarc")) score += 10;
  if (riskSignals.includes("missing_spf")) score += 5;

  score = Math.min(100, score);

  const riskLevel =
    score >= 60 ? "high" : score >= 25 ? "medium" : "low";

  const findings = {
    target: url,
    domain: hostname,
    scannedAt: new Date().toISOString(),
    dnsSummary,
    resolvedAddresses: addresses.map((item) => item.address),
    domainAgeDays,
    tlsSummary,
    redirectChain: [],
    riskSignals,
    warnings,
    score,
    riskLevel,
    disclaimer:
      "This is a passive infrastructure assessment, not proof that a website is safe or malicious. A low score does not establish trustworthiness.",
  };

  return findings;
}

// Keep compatibility with the existing /api/analyze integration.
export async function analyzeFootprints({
  urls = [],
  sender = "",
  enabled = false,
} = {}) {
  if (!enabled) {
    return { enabled: false, findings: [], indicators: [] };
  }

  const targets = [
    ...urls.slice(0, 5).map((target) => ({ target, type: "url" })),
    ...(sender ? [{ target: sender, type: "sender" }] : []),
  ];

  const findings = [];
  const indicators = [];

  for (const item of targets) {
    try {
      const result = await inspectFootprintTarget(item.target);
      findings.push({ ...result, type: item.type });

      if (result.riskSignals.length) {
        indicators.push({
          id: `footprint_${result.domain}`,
          category: "footprint",
          severity: result.riskLevel,
          description: `Infrastructure signals found for ${result.domain}: ${result.riskSignals.join(", ")}`,
          sources: ["DNS", "RDAP", "TLS"],
        });
      }
    } catch (error) {
      findings.push({
        target: item.target,
        type: item.type,
        error: error.message || "Footprint inspection failed.",
        riskSignals: [],
        warnings: [],
      });
    }
  }

  return { enabled: true, findings, indicators };
}