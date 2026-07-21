import type { CalculatorState } from './state';
import { DEFAULT_STATE } from './state';
import type { PriceOverrides } from './ui/price-overrides';
import type { QueryPattern } from './ui/query-export';
import { DEFAULT_PATTERNS } from './ui/query-export';

const PARAM_MAP: Record<keyof CalculatorState, string> = {
  discountPercent: 'disc',
  growthPercent: 'grow',
  projectionMonths: 'period',
  billableRatio: 'bill_ratio',
  totalGbPerDay: 'vol',
  auxiliaryPercent: 'aux',
  basicPercent: 'bas',
  analyticsPercent: 'ana',
  commitmentTier: 'tier',
  retentionAnalyticsInteractiveDays: 'ret_ai',
  retentionAnalyticsLongTermDays: 'ret_alt',
  retentionBasicLongTermDays: 'ret_blt',
  retentionAuxiliaryLongTermDays: 'ret_xlt',
  queryBasicAuxGbPerMonth: 'q_ba',
  searchJobsGbPerMonth: 'q_sj',
  dataExportGbPerMonth: 'exp',
  platformLogsGbPerMonth: 'plat',
};

const REVERSE_MAP: Record<string, keyof CalculatorState> = {};
for (const [stateKey, shortKey] of Object.entries(PARAM_MAP)) {
  REVERSE_MAP[shortKey] = stateKey as keyof CalculatorState;
}

function parseValue(stateKey: string, value: string): any {
  if (stateKey === 'commitmentTier') {
    if (value === 'auto' || value === 'payg') return value;
    const num = parseFloat(value);
    return isNaN(num) ? undefined : num;
  }
  const num = parseFloat(value);
  return isNaN(num) ? undefined : num;
}

export function readStateFromUrl(): CalculatorState {
  const params = new URLSearchParams(window.location.search);
  const state = { ...DEFAULT_STATE };

  for (const [shortKey, stateKey] of Object.entries(REVERSE_MAP)) {
    const value = params.get(shortKey);
    if (value === null) continue;
    const parsed = parseValue(stateKey, value);
    if (parsed !== undefined) (state as any)[stateKey] = parsed;
  }

  return state;
}

export function readScenarioBFromUrl(): { enabled: boolean; overrides: Partial<CalculatorState> } {
  const params = new URLSearchParams(window.location.search);
  const enabled = params.get('sb') === '1';
  const overrides: Partial<CalculatorState> = {};

  if (!enabled) return { enabled, overrides };

  for (const [stateKey, shortKey] of Object.entries(PARAM_MAP)) {
    const value = params.get(`sb_${shortKey}`);
    if (value === null) continue;
    const parsed = parseValue(stateKey, value);
    if (parsed !== undefined) (overrides as any)[stateKey] = parsed;
  }

  return { enabled, overrides };
}

// Price override URL params
const PRICE_OVERRIDE_MAP: Record<keyof PriceOverrides, string> = {
  analyticsPaygPerGb: 'po_ana',
  auxiliaryPerGb: 'po_aux',
  auxiliaryLogProcessingPerGb: 'po_axlp',
  retentionInteractivePerGbPerMonth: 'po_ri',
  retentionLongTermPerGbPerMonth: 'po_rlt',
  queryPerGb: 'po_q',
  searchJobsPerGb: 'po_sj',
  dataExportPerGb: 'po_exp',
  platformLogsPerGb: 'po_plat',
};

const PRICE_OVERRIDE_REVERSE: Record<string, keyof PriceOverrides> = {};
for (const [key, shortKey] of Object.entries(PRICE_OVERRIDE_MAP)) {
  PRICE_OVERRIDE_REVERSE[shortKey] = key as keyof PriceOverrides;
}

export function readPriceOverridesFromUrl(): PriceOverrides {
  const params = new URLSearchParams(window.location.search);
  const overrides: PriceOverrides = {};

  for (const [shortKey, overrideKey] of Object.entries(PRICE_OVERRIDE_REVERSE)) {
    const value = params.get(shortKey);
    if (value === null) continue;
    const num = parseFloat(value);
    if (!isNaN(num)) (overrides as any)[overrideKey] = num;
  }

  return overrides;
}

/**
 * Read query patterns from URL. Format: qp=label~type~freq~period~hours|...
 * Returns undefined if not present (use defaults).
 */
export function readQueryPatternsFromUrl(): QueryPattern[] | undefined {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('qp');
  if (!raw) return undefined;

  try {
    const patterns: QueryPattern[] = raw.split('|').map(entry => {
      const [label, type, freq, period, hours] = entry.split('~');
      return {
        label: decodeURIComponent(label || ''),
        type: (type === 's' ? 'searchJob' : 'query') as 'query' | 'searchJob',
        frequency: parseFloat(freq) || 0,
        period: (['day', 'week', 'month'].includes(period) ? period : 'day') as 'day' | 'week' | 'month',
        windowHours: parseFloat(hours) || 0,
      };
    });
    return patterns.length > 0 ? patterns : undefined;
  } catch {
    return undefined;
  }
}

/** Serialize query patterns for URL. Returns undefined if patterns match defaults. */
function serializeQueryPatterns(patterns: QueryPattern[]): string | undefined {
  // Check if patterns match defaults - if so, omit from URL
  if (patterns.length === DEFAULT_PATTERNS.length &&
    patterns.every((p, i) => {
      const d = DEFAULT_PATTERNS[i];
      return p.label === d.label && p.type === d.type &&
        p.frequency === d.frequency && p.period === d.period &&
        p.windowHours === d.windowHours;
    })) {
    return undefined;
  }

  return patterns.map(p => {
    const typeShort = p.type === 'searchJob' ? 's' : 'q';
    return `${encodeURIComponent(p.label)}~${typeShort}~${p.frequency}~${p.period}~${p.windowHours}`;
  }).join('|');
}

export function writeStateToUrl(
  state: CalculatorState,
  scenarioEnabled?: boolean,
  scenarioBOverrides?: Partial<CalculatorState>,
  region?: string,
  priceOverrides?: PriceOverrides,
  queryPatterns?: QueryPattern[],
): void {
  const params = new URLSearchParams();

  if (region && region !== 'eastus') {
    params.set('region', region);
  }

  for (const [stateKey, shortKey] of Object.entries(PARAM_MAP)) {
    const value = (state as any)[stateKey];
    const defaultValue = (DEFAULT_STATE as any)[stateKey];
    if (value !== defaultValue) {
      params.set(shortKey, String(value));
    }
  }

  if (scenarioEnabled && scenarioBOverrides) {
    params.set('sb', '1');
    for (const [stateKey, shortKey] of Object.entries(PARAM_MAP)) {
      if (stateKey in scenarioBOverrides) {
        params.set(`sb_${shortKey}`, String((scenarioBOverrides as any)[stateKey]));
      }
    }
  }

  // Price overrides
  if (priceOverrides) {
    for (const [key, shortKey] of Object.entries(PRICE_OVERRIDE_MAP)) {
      const val = (priceOverrides as any)[key];
      if (val != null) {
        params.set(shortKey, String(val));
      }
    }
  }

  // Query patterns
  if (queryPatterns) {
    const serialized = serializeQueryPatterns(queryPatterns);
    if (serialized) params.set('qp', serialized);
  }

  const search = params.toString();
  const newUrl = search
    ? `${window.location.pathname}?${search}`
    : window.location.pathname;

  window.history.replaceState(null, '', newUrl);
}

export async function copyLinkToClipboard(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(window.location.href);
    return true;
  } catch {
    const input = document.createElement('input');
    input.value = window.location.href;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    return true;
  }
}
