import type { CalculatorState } from '../state';
import { PRICING } from '../pricing-data';
import { renderUnitInput, wireUnitInput } from './unit-input';

export type StateChangeCallback = (state: CalculatorState) => void;

export interface QueryPattern {
  label: string;
  frequency: number;
  period: 'day' | 'week' | 'month';
  windowHours: number;
  type: 'query' | 'searchJob';
}

export const DEFAULT_PATTERNS: QueryPattern[] = [
  { label: 'Short lookups', frequency: 10, period: 'day', windowHours: 6, type: 'query' },
  { label: 'Wide investigations', frequency: 2, period: 'week', windowHours: 720, type: 'searchJob' },
];

function queriesToMonthly(frequency: number, period: 'day' | 'week' | 'month'): number {
  switch (period) {
    case 'day': return frequency * 30;
    case 'week': return frequency * 4.3;
    case 'month': return frequency;
  }
}

function patternGbPerMonth(pattern: QueryPattern, auxGbPerDay: number): number {
  const fractionOfDay = pattern.windowHours / 24;
  const gbPerQuery = auxGbPerDay * fractionOfDay;
  return queriesToMonthly(pattern.frequency, pattern.period) * gbPerQuery;
}

function formatGb(gb: number): string {
  if (gb >= 1_000_000) return `${(gb / 1_000_000).toFixed(2)} PB`;
  if (gb >= 1_000) return `${(gb / 1_000).toFixed(1)} TB`;
  return `${Math.round(gb).toLocaleString()} GB`;
}

export function renderQueryExport(
  container: HTMLElement,
  state: CalculatorState,
  onChange: StateChangeCallback,
  options?: { initialPatterns?: QueryPattern[]; onPatternsChange?: (patterns: QueryPattern[]) => void },
): void {
  const billableRatio = (state.billableRatio ?? 100) / 100;
  const totalGbPerDay = state.totalGbPerDay * billableRatio;
  const auxGbPerDay = totalGbPerDay * (state.auxiliaryPercent / 100);

  container.innerHTML = `
    <div class="Box mb-3">
      <div class="Box-header">
        <h3 class="Box-title">Query &amp; Export Costs</h3>
      </div>
      <div class="Box-body">
        <p class="text-small color-fg-muted mb-3">
          Querying Auxiliary logs costs $${PRICING.query.basicAuxiliaryPerGb}/GB scanned.
          Use the estimator to model real-world usage, or enter GB scanned directly.
        </p>

        <details class="mb-3" id="query-estimator-details"${options?.initialPatterns ? ' open' : ''}>
          <summary class="btn-link text-bold f5" style="cursor: pointer;">
            Query Cost Estimator
          </summary>
          <div class="Box color-bg-subtle p-3 mt-2">
            <p class="text-small color-fg-muted mb-2">
              Model mixed query patterns - frequent short lookups and occasional wide searches.
              Each query scans the full aux data within its time window.
              Current aux volume: <strong id="estimator-aux-volume">${Math.round(auxGbPerDay).toLocaleString()} GB/day</strong>
            </p>
            <div id="query-patterns"></div>
            <button class="btn btn-sm mt-2" id="add-pattern-btn" type="button">+ Add pattern</button>
            <div class="d-flex flex-items-center flex-wrap mt-3 py-2 border-top" style="gap: 12px;">
              <div class="d-flex flex-column" style="gap: 4px;">
                <span class="text-small color-fg-muted">
                  Query: <strong id="est-query-gb">0 GB</strong>
                  (<span id="est-query-cost">$0</span>/mo)
                </span>
                <span class="text-small color-fg-muted">
                  Search jobs: <strong id="est-search-gb">0 GB</strong>
                  (<span id="est-search-cost">$0</span>/mo)
                </span>
              </div>
              <div class="d-flex flex-column ml-3" style="gap: 2px;">
                <span class="text-bold f5">Combined: <span id="estimated-query-gb">0 GB</span></span>
                <span class="text-bold color-fg-success" id="estimated-query-cost">$0/mo</span>
              </div>
              <button class="btn btn-sm btn-primary ml-3" id="apply-estimate-btn" type="button">
                Apply to fields
              </button>
            </div>
          </div>
        </details>

        <div class="d-flex flex-wrap" style="gap: 24px;">
          ${renderUnitInput('query-ba', 'Auxiliary query scanned', state.queryBasicAuxGbPerMonth)}
          ${renderUnitInput('search-jobs', 'Search jobs scanned', state.searchJobsGbPerMonth)}
          ${renderUnitInput('data-export', 'Data export', state.dataExportGbPerMonth)}
          ${renderUnitInput('platform-logs', 'Platform logs to Storage/EventHub', state.platformLogsGbPerMonth)}
        </div>
      </div>
    </div>
  `;

  const sync = () => onChange(state);

  wireUnitInput(container, 'query-ba', (gb) => { state.queryBasicAuxGbPerMonth = gb; sync(); });
  wireUnitInput(container, 'search-jobs', (gb) => { state.searchJobsGbPerMonth = gb; sync(); });
  wireUnitInput(container, 'data-export', (gb) => { state.dataExportGbPerMonth = gb; sync(); });
  wireUnitInput(container, 'platform-logs', (gb) => { state.platformLogsGbPerMonth = gb; sync(); });

  // --- Query Estimator: multi-pattern ---
  const patterns: QueryPattern[] = (options?.initialPatterns ?? DEFAULT_PATTERNS).map(p => ({ ...p }));
  const onPatternsChange = options?.onPatternsChange;
  const patternsEl = container.querySelector<HTMLElement>('#query-patterns')!;
  const estimatedDisplay = container.querySelector<HTMLElement>('#estimated-query-gb')!;
  const estimatedCostEl = container.querySelector<HTMLElement>('#estimated-query-cost')!;
  const applyBtn = container.querySelector<HTMLButtonElement>('#apply-estimate-btn')!;
  const addBtn = container.querySelector<HTMLButtonElement>('#add-pattern-btn')!;

  function renderPatterns() {
    patternsEl.innerHTML = patterns.map((p, i) => `
      <div class="d-flex flex-items-end flex-wrap mb-2" style="gap: 8px;" data-idx="${i}">
        <div class="form-group mb-0" style="min-width: 130px;">
          ${i === 0 ? '<div class="form-group-header"><label class="text-small">Label</label></div>' : ''}
          <input class="form-control input-sm" type="text" value="${p.label}"
            data-field="label" style="width: 130px;">
        </div>
        <div class="form-group mb-0" style="min-width: 100px;">
          ${i === 0 ? '<div class="form-group-header"><label class="text-small">Type</label></div>' : ''}
          <select class="form-select input-sm" data-field="type" style="width: 100px;">
            <option value="query" ${p.type === 'query' ? 'selected' : ''}>Query</option>
            <option value="searchJob" ${p.type === 'searchJob' ? 'selected' : ''}>Search job</option>
          </select>
        </div>
        <div class="form-group mb-0" style="min-width: 65px;">
          ${i === 0 ? '<div class="form-group-header"><label class="text-small">Count</label></div>' : ''}
          <input class="form-control input-sm" type="number" min="0" step="1"
            value="${p.frequency}" data-field="frequency" style="width: 65px;">
        </div>
        <div class="form-group mb-0" style="min-width: 90px;">
          ${i === 0 ? '<div class="form-group-header"><label class="text-small">Per</label></div>' : ''}
          <select class="form-select input-sm" data-field="period" style="width: 90px;">
            <option value="day" ${p.period === 'day' ? 'selected' : ''}>/ day</option>
            <option value="week" ${p.period === 'week' ? 'selected' : ''}>/ week</option>
            <option value="month" ${p.period === 'month' ? 'selected' : ''}>/ month</option>
          </select>
        </div>
        <div class="form-group mb-0" style="min-width: 110px;">
          ${i === 0 ? '<div class="form-group-header"><label class="text-small">Window</label></div>' : ''}
          <div class="d-flex flex-items-center" style="gap: 4px;">
            <input class="form-control input-sm" type="number" min="0" step="${p.type === 'searchJob' ? '1' : '1'}"
              value="${p.type === 'searchJob' ? p.windowHours / 24 : p.windowHours}" data-field="windowHours" style="width: 60px;">
            <span class="text-small color-fg-muted">${p.type === 'searchJob' ? 'days' : 'hrs'}</span>
          </div>
        </div>
        <div class="form-group mb-0" style="min-width: 80px;">
          ${i === 0 ? '<div class="form-group-header"><label class="text-small">Subtotal</label></div>' : ''}
          <span class="text-small color-fg-muted" data-subtotal="${i}"></span>
        </div>
        <button class="btn-octicon btn-danger" type="button" data-remove="${i}" title="Remove"
          style="margin-bottom: 2px;">&times;</button>
      </div>
    `).join('');

    wirePatternEvents();
    updateEstimate();
  }

  function wirePatternEvents() {
    patternsEl.querySelectorAll('[data-idx]').forEach((row) => {
      const idx = parseInt(row.getAttribute('data-idx')!, 10);
      row.querySelectorAll('input, select').forEach((el) => {
        const field = (el as HTMLElement).dataset.field as keyof QueryPattern;
        if (!field) return;
        el.addEventListener('input', () => {
          const val = (el as HTMLInputElement).value;
          if (field === 'windowHours') {
            // Search jobs display in days, convert to hours for storage
            const numVal = parseFloat(val) || 0;
            patterns[idx].windowHours = patterns[idx].type === 'searchJob' ? numVal * 24 : numVal;
          } else if (field === 'frequency') {
            patterns[idx].frequency = parseFloat(val) || 0;
          } else if (field === 'period') {
            patterns[idx].period = val as 'day' | 'week' | 'month';
          } else if (field === 'type') {
            const oldType = patterns[idx].type;
            const newType = val as 'query' | 'searchJob';
            patterns[idx].type = newType;
            // Re-render row to switch units label (hrs vs days)
            if (oldType !== newType) {
              renderPatterns();
              return;
            }
          } else {
            (patterns[idx] as any)[field] = val;
          }
          updateEstimate();
        });
      });
      const removeBtn = row.querySelector('[data-remove]');
      if (removeBtn) {
        removeBtn.addEventListener('click', () => {
          patterns.splice(idx, 1);
          renderPatterns();
        });
      }
    });
  }

  function updateEstimate(): { queryGb: number; searchJobGb: number } {
    const ratio = (state.billableRatio ?? 100) / 100;
    const currentAuxGbPerDay = state.totalGbPerDay * ratio * (state.auxiliaryPercent / 100);
    let queryGb = 0;
    let searchJobGb = 0;
    patterns.forEach((p, i) => {
      const sub = patternGbPerMonth(p, currentAuxGbPerDay);
      if (p.type === 'searchJob') {
        searchJobGb += sub;
      } else {
        queryGb += sub;
      }
      const el = patternsEl.querySelector(`[data-subtotal="${i}"]`);
      if (el) el.textContent = formatGb(sub);
    });
    const total = queryGb + searchJobGb;
    estimatedDisplay.textContent = formatGb(total);

    const queryCost = queryGb * PRICING.query.basicAuxiliaryPerGb;
    const searchCost = searchJobGb * PRICING.query.searchJobsPerGb;
    const totalCost = queryCost + searchCost;

    const estQueryGbEl = container.querySelector<HTMLElement>('#est-query-gb')!;
    const estQueryCostEl = container.querySelector<HTMLElement>('#est-query-cost')!;
    const estSearchGbEl = container.querySelector<HTMLElement>('#est-search-gb')!;
    const estSearchCostEl = container.querySelector<HTMLElement>('#est-search-cost')!;

    estQueryGbEl.textContent = formatGb(queryGb);
    estQueryCostEl.textContent = queryCost >= 1000 ? `$${Math.round(queryCost).toLocaleString()}` : `$${queryCost.toFixed(2)}`;
    estSearchGbEl.textContent = formatGb(searchJobGb);
    estSearchCostEl.textContent = searchCost >= 1000 ? `$${Math.round(searchCost).toLocaleString()}` : `$${searchCost.toFixed(2)}`;

    estimatedCostEl.textContent = totalCost >= 1000
      ? `$${Math.round(totalCost).toLocaleString()}/mo`
      : `$${totalCost.toFixed(2)}/mo`;
    onPatternsChange?.(patterns);
    return { queryGb, searchJobGb };
  }

  addBtn.addEventListener('click', () => {
    patterns.push({ label: '', frequency: 1, period: 'week', windowHours: 24, type: 'query' });
    renderPatterns();
  });

  applyBtn.addEventListener('click', () => {
    const { queryGb, searchJobGb } = updateEstimate();
    state.queryBasicAuxGbPerMonth = queryGb;
    state.searchJobsGbPerMonth = searchJobGb;
    sync();
    // Update both input fields
    const queryInput = container.querySelector<HTMLInputElement>('#query-ba')!;
    const queryUnitSelect = container.querySelector<HTMLSelectElement>('#query-ba-unit')!;
    const qUnit = queryUnitSelect.value as 'GB' | 'TB' | 'PB';
    const qMult = qUnit === 'PB' ? 1_000_000 : qUnit === 'TB' ? 1_000 : 1;
    queryInput.value = String(+(queryGb / qMult).toFixed(4));

    const sjInput = container.querySelector<HTMLInputElement>('#search-jobs')!;
    const sjUnitSelect = container.querySelector<HTMLSelectElement>('#search-jobs-unit')!;
    const sjUnit = sjUnitSelect.value as 'GB' | 'TB' | 'PB';
    const sjMult = sjUnit === 'PB' ? 1_000_000 : sjUnit === 'TB' ? 1_000 : 1;
    sjInput.value = String(+(searchJobGb / sjMult).toFixed(4));
  });

  renderPatterns();
}
