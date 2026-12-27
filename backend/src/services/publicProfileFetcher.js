
import dns from "node:dns/promises";
import net from "node:net";
import http from "node:http";
import https from "node:https";

const MAX_REDIRECTS = 3;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const REQUEST_TIMEOUT_MS = 12000;

function isPrivateIPv4(ip) {
  const parts = ip.split(".").map(Number);

  if (parts.length !== 4 || parts.some((n) => n < 0 || n > 255)) {
    return true;
  }

  const [a, b] = parts;

  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51) ||
    (a === 203 && b === 0)
  );
}

function isPrivateIPv6(ip) {
  const value = ip.toLowerCase();

  return (
    value === "::" ||
    value === "::1" ||
    value.startsWith("fc") ||
    value.startsWith("fd") ||
    /^fe[89ab]/.test(value) ||
    value.startsWith("ff") ||
    value.startsWith("::ffff:")
  );
}

function isPublicIP(ip) {
  const version = net.isIP(ip);

  if (version === 4) return !isPrivateIPv4(ip);
  if (version === 6) return !isPrivateIPv6(ip);

  return false;
}

async function validateAndResolveUrl(value) {
  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error("Enter a valid public profile URL.");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are supported.");
  }

  if (url.username || url.password) {
    throw new Error("URLs containing credentials are not allowed.");
  }

  if (url.port && !["80", "443"].includes(url.port)) {
    throw new Error("Custom URL ports are not allowed.");
  }

  const hostname = url.hostname.toLowerCase();

  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Private network addresses are not allowed.");
  }

  let addresses;

  if (net.isIP(hostname)) {
    addresses = [{ address: hostname, family: net.isIP(hostname) }];
  } else {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  }

  if (!addresses.length || addresses.some(({ address }) => !isPublicIP(address))) {
    throw new Error("The URL resolves to a private or restricted network address.");
  }

  return { url, address: addresses[0] };
}

function requestPage(url, address) {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? https : http;

    const options = {
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port || (url.protocol === "https:" ? 443 : 80),
      path: `${url.pathname}${url.search}`,
      method: "GET",
      headers: {
        "User-Agent": "SURAKXIT-PrivacyScanner/1.0",
        Accept: "text/html",
        "Accept-Encoding": "identity",
        Connection: "close",
      },
      lookup: (_hostname, lookupOptions, callback) => {
        if (lookupOptions?.all) {
          callback(null, [address]);
        } else {
          callback(null, address.address, address.family);
        }
      },
      ...(url.protocol === "https:" && !net.isIP(url.hostname)
        ? { servername: url.hostname }
        : {}),
    };

    const req = transport.request(options, (res) => {
      const chunks = [];
      let size = 0;

      res.on("data", (chunk) => {
        size += chunk.length;

        if (size > MAX_RESPONSE_BYTES) {
          req.destroy(new Error("The webpage is too large to analyze."));
          return;
        }

        chunks.push(chunk);
      });

      res.on("end", () => {
        resolve({
          statusCode: res.statusCode || 0,
          headers: res.headers,
          body: Buffer.concat(chunks).toString("utf8"),
        });
      });

      res.on("error", reject);
    });

    req.setTimeout(REQUEST_TIMEOUT_MS, () => {
      req.destroy(new Error("The webpage took too long to respond."));
    });

    req.on("error", reject);
    req.end();
  });
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function getMeta(html, property) {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)["'][^>]*>`,
      "i"
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
      "i"
    ),
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return decodeEntities(match[1]);
  }

  return "";
}

function extractPageContent(html) {
  const title = decodeEntities(
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ""
  ).replace(/<[^>]*>/g, " ").trim();

  const description =
    getMeta(html, "description") ||
    getMeta(html, "og:description");

  const socialTitle = getMeta(html, "og:title");

  const text = decodeEntities(
    html
      .replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 15000);

  return {
    title: title || socialTitle,
    description,
    text,
  };
}

export async function fetchPublicProfile(input) {
  let currentUrl = input;

  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
    const { url, address } = await validateAndResolveUrl(currentUrl);
    const response = await requestPage(url, address);

    if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
      const location = response.headers.location;

      if (!location) {
        throw new Error("The profile URL returned an invalid redirect.");
      }

      if (redirect === MAX_REDIRECTS) {
        throw new Error("Too many redirects.");
      }

      currentUrl = new URL(location, url).toString();
      continue;
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw new Error(
        `The profile page could not be accessed (HTTP ${response.statusCode}).`
      );
    }

    const contentType = String(response.headers["content-type"] || "");

    if (!contentType.toLowerCase().includes("text/html")) {
      throw new Error("The URL did not return an HTML webpage.");
    }

    const content = extractPageContent(response.body);

    if (!content.title && !content.description && !content.text) {
      throw new Error("No readable public profile information was found.");
    }

    return {
      requestedUrl: input,
      finalUrl: url.toString(),
      title: content.title,
      description: content.description,
      text: content.text,
      fetchedAt: new Date().toISOString(),
      limitations: [
        "Only HTML content accessible without authentication was retrieved.",
        "JavaScript-rendered content may not be visible to this scanner.",
        "The scan does not access private posts or account information.",
      ],
    };
  }

  throw new Error("Unable to retrieve the public profile.");
}
