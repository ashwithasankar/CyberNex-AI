import net from 'node:net';

const shorteners = new Set(['bit.ly','tinyurl.com','t.co','goo.gl','ow.ly','is.gd','buff.ly','rebrand.ly','cutt.ly']);
const suspiciousWords = /(?:login|verify|secure|account|update|password|wallet|claim|prize|gift|urgent|payment|bank)/i;
export function analyzeUrl(raw) {
  const indicators = [];
  let parsed;
  try { parsed = new URL(raw); } catch { return { valid: false, hostname: null, indicators: [{ code:'INVALID_URL', label:'URL format is invalid', severity:'HIGH', score:25 }], reputation:'NOT_CHECKED' }; }
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:') indicators.push({ code:'NO_HTTPS', label:'URL does not use HTTPS', severity:'MEDIUM', score:12 });
  if (net.isIP(host)) indicators.push({ code:'IP_HOST', label:'URL uses an IP address as its hostname', severity:'HIGH', score:22 });
  if (parsed.username || parsed.password) indicators.push({ code:'EMBEDDED_CREDENTIALS', label:'URL contains embedded credentials', severity:'HIGH', score:25 });
  if (shorteners.has(host)) indicators.push({ code:'SHORTENER', label:'URL uses a shortening service; destination is not expanded', severity:'MEDIUM', score:12 });
  if (host.split('.').length > 4) indicators.push({ code:'MANY_SUBDOMAINS', label:'Hostname contains an unusually large number of subdomains', severity:'MEDIUM', score:10 });
  if (host.includes('xn--') || /\d/.test(host.split('.').at(-2) ?? '')) indicators.push({ code:'LOOKALIKE_HINT', label:'Hostname contains a lookalike-domain heuristic', severity:'MEDIUM', score:14 });
  if (suspiciousWords.test(`${host}${parsed.pathname}`)) indicators.push({ code:'SUSPICIOUS_TERMS', label:'Hostname or path contains terms often used in account lures', severity:'LOW', score:7 });
  return { valid:true, hostname:host, indicators, reputation:'NOT_CHECKED', note:'Heuristic signals only. This URL was not visited and no external reputation source was queried.' };
}
