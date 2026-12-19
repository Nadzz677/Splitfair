import { CURRENCIES, type CurrencyCode } from './types';

export interface ParsedReceiptItem {
  name: string;
  amountCents: number;
  confidence: 'high' | 'medium';
}

const NOISE_KEYWORDS = [
  /\bsub\s*-?\s*total\b/i,
  /\bgrand\s+total\b/i,
  /\btotal\b/i,
  /\bservice\s*(charge|chg|tax|fee)?\b/i,
  /\bsst\b/i,
  /\bgst\b/i,
  /\bvat\b/i,
  /\btax\b/i,
  /\brounding\b/i,
  /\bcash\b/i,
  /\bchange\b/i,
  /\bvisa\b/i,
  /\bmastercard\b/i,
  /\bduitnow\b/i,
  /\bcard\b/i,
  /\bpaid\b/i,
  /\bbalance\b/i,
  /\bthank\s+you\b/i,
  /\breceipt\b/i,
  /\binvoice\b/i,
  /\btable\s*#?\d*\b/i,
  /\bdate\b/i,
  /\btime\b/i,
];

const CURRENCY_PREFIX_RE = /^(RM|MYR|SGD|USD|GBP|EUR|IDR|JPY|THB|S\$|Rp|\$|£|€|¥|฿)\s*/i;

const MAX_OCR_TEXT_LENGTH = 100_000;
const MAX_OCR_LINES = 500;
const MAX_OCR_RESULTS = 100;

export function parseReceiptText(
  rawText: string,
  currency: CurrencyCode,
): ParsedReceiptItem[] {
  const meta = Object.hasOwn(CURRENCIES, currency)
    ? CURRENCIES[currency]
    : CURRENCIES.MYR;
  const boundedText = rawText.slice(0, MAX_OCR_TEXT_LENGTH);
  const lines = boundedText.split(/\r?\n/, MAX_OCR_LINES);
  const results: ParsedReceiptItem[] = [];

  // Match trailing price token at the end of a receipt line
  const pricePattern =
    meta.decimals === 0
      ? /^(.+?)\s+(?:RM|MYR|SGD|USD|GBP|EUR|IDR|JPY|THB|S\$|Rp|\$|£|€|¥|฿)?\s*([\d,]+)\s*$/i
      : /^(.+?)\s+(?:RM|MYR|SGD|USD|GBP|EUR|IDR|JPY|THB|S\$|Rp|\$|£|€|¥|฿)?\s*([\d,]+\.\d{2})\s*$/i;

  for (const rawLine of lines) {
    if (results.length >= MAX_OCR_RESULTS) break;
    if (rawLine.length > 500) continue;
    const line = rawLine
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!line || line.length < 2) continue;
    if (NOISE_KEYWORDS.some((re) => re.test(line))) continue;
    // Skip date/time-only lines like "13 Dec 2026 13:45"
    if (/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}/.test(line)) continue;
    if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(line)) continue;

    const match = line.match(pricePattern);
    if (!match) continue;

    const rawName = match[1]
      .slice(0, 120)
      .replace(/^\d+\s*[xX×]\s*/, '') // strip leading "1x " or "2 x "
      .replace(CURRENCY_PREFIX_RE, '')
      .replace(/[._-]{2,}$/, '')
      .trim()
      .slice(0, 80);

    if (!rawName || !/\p{L}/u.test(rawName)) continue;

    const priceToken = match[2].replace(/,/g, '');
    const numeric = Number(priceToken);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 10_000_000) {
      continue;
    }

    const amountCents =
      meta.decimals === 0 ? Math.round(numeric) : Math.round(numeric * 100);

    if (amountCents <= 0) continue;

    results.push({
      name: rawName,
      amountCents,
      confidence: rawName.length >= 4 ? 'high' : 'medium',
    });
  }

  return results;
}
