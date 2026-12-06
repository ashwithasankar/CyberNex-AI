const emailRe = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const urlRe = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
const phoneRe = /(?<!\w)(?:\+?\d[\d().\s-]{7,}\d)(?!\w)/g;
const paymentRe = /\b(?:upi\s*[:=-]?\s*)?([\w.-]{2,}@[\w.-]{2,}|(?:\d[ -]?){12,19})\b/gi;
const unique = (values) => [...new Set(values)];
function trimUrl(value) { return value.replace(/[),.;!?]+$/g, ''); }
export function extractEntities(text = '') {
  const emails = unique(text.match(emailRe) ?? []);
  const urls = unique((text.match(urlRe) ?? []).map(trimUrl));
  const domains = new Set();
  for (const candidate of [...emails.map((e) => `https://${e.split('@')[1]}`), ...urls.map((u) => u.startsWith('www.') ? `https://${u}` : u)]) {
    try { domains.add(new URL(candidate).hostname.toLowerCase()); } catch { /* invalid URL remains evidence, not entity */ }
  }
  const phones = unique(text.match(phoneRe) ?? []).filter((v) => v.replace(/\D/g, '').length >= 8);
  const paymentIdentifiers = unique(text.match(paymentRe) ?? []).filter((v) => !emails.includes(v));
  return { emails, phones, urls, domains: [...domains], paymentIdentifiers };
}
