import type { WebVerificationSource } from './types.ts';

const TRUSTED_NEWS_OUTLETS = [
  'reuters',
  'associated press',
  'ap news',
  'bbc',
  'the hindu',
  'the indian express',
  'indian express',
  'the times of india',
  'times of india',
  'hindustan times',
  'ndtv',
  'press trust of india',
  'pti',
  'ani',
  'business standard',
  'mint',
  'livemint',
  'the economic times',
  'economic times',
  'india today',
  'news on air',
  'dd news',
  'pib',
  'press information bureau',
  'theprint',
  'scroll.in',
  'al jazeera',
  'cnn',
  'the guardian',
  'bloomberg',
  'cnbc',
  'moneycontrol',
  'forbes',
  'techcrunch',
  'the verge',
  'financial express',
  'deccan herald',
  'the tribune',
  'firstpost',
  'news18',
  'abp live',
  'zee news',
  'wion',
];

const FACT_CHECK_PUBLISHERS = [
  'pib fact check',
  'alt news',
  'boom',
  'boomlive',
  'factly',
  'vishvas news',
  'afp fact check',
  'reuters fact check',
  'snopes',
  'politifact',
  'factcheck.org',
  'india today fact check',
  'webqoof',
  'the quint',
  'factcrescendo',
  'newschecker',
  'logically facts',
  'newsmobile',
  'thip media',
  'full fact',
];

const DEBUNK_TITLE_RE =
  /\b(fake|false|hoax|misleading|debunk(?:ed|s)?|fact[- ]?check|not true|baseless|clarifies\s+no|no\s+charges|remain\s+free|rumou?r|scam\s+alert|phishing\s+scam|beware|fraudulent|doctored|morphed|old\s+video|fabricated)\b/i;

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should',
  'can', 'could', 'may', 'might', 'must', 'shall', 'to', 'of', 'in',
  'for', 'on', 'with', 'at', 'by', 'from', 'up', 'about', 'into', 'over',
  'after', 'this', 'that', 'these', 'those', 'it', 'its', 'they', 'them',
  'their', 'we', 'our', 'you', 'your', 'and', 'or', 'but', 'if', 'as',
  'breaking', 'urgent', 'shocking', 'viral', 'forward', 'share', 'immediately',
  'before', 'deleted', 'everyone', 'people', 'friends', 'family', 'groups',
  'please', 'alert', 'warning', 'news', 'just', 'now', 'today', 'tomorrow',
  'yesterday', 'secretly', 'reportedly', 'starting', 'every', 'all', 'new',
  'announces', 'announced', 'mandatory', 'officially', 'truth', 'claims',
]);

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSmartSearchQuery(text: string, headline?: string, maxWords = 7): string {
  const primary = (headline && headline.trim().length >= 8 ? headline : text).trim();
  const cleaned = primary
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/forward\s+to\s+\d+\s+\w+/gi, ' ')
    .replace(/share\s+(?:with|to)\s+\d+\s+\w+/gi, ' ')
    .replace(/[^\p{L}\p{N}₹$€£.%+-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleaned.split(' ').filter(Boolean);
  const filtered: string[] = [];
  for (const w of words) {
    const low = w.toLowerCase().replace(/^[.,!?]+|[.,!?]+$/g, '');
    if (!low || low === 'rs') continue;
    if (filtered.length < maxWords && (!STOP_WORDS.has(low) || /\d/.test(low))) {
      filtered.push(w);
    }
  }
  const result = (filtered.length >= 3 ? filtered : words.slice(0, maxWords)).join(' ').slice(0, 110).trim();
  return result || cleaned.slice(0, 90);
}

function getSignificantTokens(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

function computeHeadlineRelevance(queryTokens: Set<string>, articleTitle: string): number {
  if (queryTokens.size === 0) return 0;
  const titleLower = articleTitle.toLowerCase();
  let matched = 0;
  for (const tok of queryTokens) {
    if (titleLower.includes(tok)) matched += 1;
  }
  return matched / Math.min(queryTokens.size, 6);
}

function isTrustedPublisher(publisher: string): boolean {
  const lower = publisher.toLowerCase();
  return TRUSTED_NEWS_OUTLETS.some((o) => lower.includes(o));
}

function isFactCheckItem(publisher: string, title: string): boolean {
  const lowerPub = publisher.toLowerCase();
  const lowerTitle = title.toLowerCase();
  return (
    FACT_CHECK_PUBLISHERS.some((fc) => lowerPub.includes(fc)) ||
    /\bfact[- ]?check\b|\bdebunk(?:ed|s)?\b|\bviral\s+claim\b|\bhoax\b|\bfake\s+news\b|\bclarifies\b/i.test(
      lowerTitle
    )
  );
}

export interface GoogleNewsArticle extends WebVerificationSource {
  publisher: string;
  published_at: string;
  is_fact_check: boolean;
  is_trusted_outlet: boolean;
  has_debunk_signal: boolean;
  relevance: number;
}

export async function searchGoogleNewsRss(
  query: string,
  limit = 6
): Promise<GoogleNewsArticle[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(trimmed)}&hl=en-IN&gl=IN&ceid=IN:en`;
    const res = await fetch(rssUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; TruthShieldAI/2.0; +https://truthshield.ai)',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const xml = await res.text();
    const queryTokens = getSignificantTokens(trimmed);
    const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    const articles: GoogleNewsArticle[] = [];

    for (const m of matches.slice(0, limit * 2)) {
      const block = m[1];
      const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '';
      const rawLink = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? '';
      const rawPubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? '';
      const rawSource = block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] ?? '';

      const title = decodeXmlEntities(rawTitle);
      const url = decodeXmlEntities(rawLink);
      const publisher = decodeXmlEntities(rawSource) || 'Google News';
      const publishedAt = decodeXmlEntities(rawPubDate);

      if (!title || !/^https?:\/\//i.test(url)) continue;

      // Clean trailing " - Publisher" from Google News titles for cleaner display
      const cleanTitle = title.endsWith(` - ${publisher}`)
        ? title.slice(0, -(publisher.length + 3)).trim()
        : title;

      const formattedDate = publishedAt
        ? (() => {
            const d = new Date(publishedAt);
            return Number.isNaN(d.getTime())
              ? publishedAt
              : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
          })()
        : '';

      const trusted = isTrustedPublisher(publisher);
      const factCheck = isFactCheckItem(publisher, cleanTitle);
      const debunk = DEBUNK_TITLE_RE.test(cleanTitle);
      const relevance = computeHeadlineRelevance(queryTokens, cleanTitle);

      articles.push({
        title: cleanTitle,
        url,
        publisher,
        published_at: formattedDate,
        is_fact_check: factCheck,
        is_trusted_outlet: trusted,
        has_debunk_signal: debunk,
        relevance,
      });

      if (articles.length >= limit) break;
    }

    return articles;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export interface LiveGoogleLookupResult {
  searchQuery: string;
  googleSearchUrl: string;
  googleNewsUrl: string;
  articles: GoogleNewsArticle[];
  factCheckHits: number;
  trustedOutletHits: number;
  debunkSignals: number;
  corroboratingTrustedHits: number;
  newsVerdict:
    | 'CORROBORATED_BY_NEWS'
    | 'DEBUNKED_OR_DISPUTED'
    | 'UNVERIFIED_NOT_IN_NEWS'
    | 'NOT_APPLICABLE';
  summaryForPrompt: string;
}

/**
 * Queries live Google News & Google Fact-Check RSS feeds FIRST so the AI analyst
 * and Results UI have real, up-to-date Google News articles, publishers, and fact-checks.
 */
export async function runLiveGoogleSearchLookup(params: {
  scanType: 'message' | 'news' | 'url';
  text: string;
  headline?: string;
  submittedHostname?: string | null;
  claimedEntityName?: string | null;
}): Promise<LiveGoogleLookupResult> {
  const { scanType, text, headline, submittedHostname, claimedEntityName } = params;

  const searchQuery =
    scanType === 'url' && submittedHostname
      ? claimedEntityName
        ? `${submittedHostname} ${claimedEntityName} official OR scam`
        : `${submittedHostname} official OR scam OR phishing`
      : extractSmartSearchQuery(text, headline, 7);

  const googleSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    scanType === 'url' && submittedHostname
      ? `"${submittedHostname}" OR "${claimedEntityName || submittedHostname}" official website`
      : `${searchQuery} fact check`
  )}`;
  const googleNewsUrl = `https://news.google.com/search?q=${encodeURIComponent(searchQuery)}&hl=en-IN&gl=IN&ceid=IN:en`;

  const secondaryQuery =
    scanType === 'url' && submittedHostname
      ? claimedEntityName
        ? `${claimedEntityName} official website scam alert`
        : `"${submittedHostname}" phishing OR scam`
      : `${extractSmartSearchQuery(text, headline, 4)} fact check OR fake OR clarifies`;

  const [primaryArticles, factCheckArticles] = await Promise.all([
    searchGoogleNewsRss(searchQuery, 6),
    searchGoogleNewsRss(secondaryQuery, 5),
  ]);

  // If strict query returned 0 hits for a news claim, run one broader 4-keyword fallback query
  let fallbackArticles: GoogleNewsArticle[] = [];
  if (scanType === 'news' && primaryArticles.length === 0 && factCheckArticles.length === 0) {
    const broader = extractSmartSearchQuery(text, headline, 4);
    if (broader && broader !== searchQuery) {
      fallbackArticles = await searchGoogleNewsRss(broader, 5);
    }
  }

  // Deduplicate by normalized title
  const seen = new Set<string>();
  const combined: GoogleNewsArticle[] = [];
  for (const item of [...factCheckArticles, ...primaryArticles, ...fallbackArticles]) {
    const key = item.title.toLowerCase().slice(0, 55);
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(item);
    }
  }

  // Sort: highest relevance + fact checks + trusted outlets first
  combined.sort((a, b) => {
    const scoreA = a.relevance * 3 + (a.is_fact_check ? 1.5 : 0) + (a.is_trusted_outlet ? 1 : 0);
    const scoreB = b.relevance * 3 + (b.is_fact_check ? 1.5 : 0) + (b.is_trusted_outlet ? 1 : 0);
    return scoreB - scoreA;
  });

  // Keep relevant items (>= 0.25 overlap for news, or top results if query was short)
  const relevantArticles =
    scanType === 'news'
      ? combined.filter((a) => a.relevance >= 0.22 || a.is_fact_check).slice(0, 6)
      : combined.slice(0, 5);

  const factCheckHits = relevantArticles.filter((a) => a.is_fact_check).length;
  const trustedOutletHits = relevantArticles.filter((a) => a.is_trusted_outlet).length;
  const debunkSignals = relevantArticles.filter(
    (a) => a.has_debunk_signal && (a.is_fact_check || a.is_trusted_outlet || a.relevance >= 0.3)
  ).length;
  const corroboratingTrustedHits = relevantArticles.filter(
    (a) => a.is_trusted_outlet && !a.has_debunk_signal && a.relevance >= 0.35
  ).length;

  let newsVerdict: LiveGoogleLookupResult['newsVerdict'] = 'NOT_APPLICABLE';
  if (scanType === 'news') {
    if (debunkSignals >= 1) {
      newsVerdict = 'DEBUNKED_OR_DISPUTED';
    } else if (corroboratingTrustedHits >= 2 || (corroboratingTrustedHits >= 1 && relevantArticles[0]?.relevance >= 0.5)) {
      newsVerdict = 'CORROBORATED_BY_NEWS';
    } else {
      newsVerdict = 'UNVERIFIED_NOT_IN_NEWS';
    }
  }

  const lines: string[] = [];
  lines.push(`Google News Search Query: "${searchQuery}"`);
  if (relevantArticles.length === 0) {
    lines.push('Live Google News Result: 0 matching articles found on Google News or fact-check feeds.');
  } else {
    lines.push(
      `Live Google News Result: Found ${relevantArticles.length} article(s) (${trustedOutletHits} trusted news outlet(s), ${factCheckHits} fact-check/clarification hit(s), ${debunkSignals} debunk/false-claim signal(s)).`
    );
    relevantArticles.slice(0, 5).forEach((a, idx) => {
      const tags = [
        a.is_fact_check ? 'FACT-CHECK' : null,
        a.is_trusted_outlet ? 'TRUSTED-OUTLET' : null,
        a.has_debunk_signal ? 'DEBUNK-SIGNAL' : null,
      ]
        .filter(Boolean)
        .join(', ');
      lines.push(
        `  ${idx + 1}. [${a.publisher}${a.published_at ? `, ${a.published_at}` : ''}${tags ? ` | ${tags}` : ''}] "${a.title}"`
      );
    });
  }

  return {
    searchQuery,
    googleSearchUrl,
    googleNewsUrl,
    articles: relevantArticles,
    factCheckHits,
    trustedOutletHits,
    debunkSignals,
    corroboratingTrustedHits,
    newsVerdict,
    summaryForPrompt: lines.join('\n'),
  };
}
