import { PRICING, ALL_REGION_PRICING, FALLBACK_PRICING, setPricing } from '../pricing-data';

export interface PriceOverrides {
  analyticsPaygPerGb?: number;
  auxiliaryPerGb?: number;
  auxiliaryLogProcessingPerGb?: number;
  retentionInteractivePerGbPerMonth?: number;
  retentionLongTermPerGbPerMonth?: number;
  queryPerGb?: number;
  searchJobsPerGb?: number;
  dataExportPerGb?: number;
  platformLogsPerGb?: number;
}

// Apply overrides to the global PRICING object (mutates in place)
export function applyPriceOverrides(overrides: PriceOverrides): void {
  if (overrides.analyticsPaygPerGb != null) {
    PRICING.ingestion.analytics.payg.perGb = overrides.analyticsPaygPerGb;
  }
  if (overrides.auxiliaryPerGb != null) {
    PRICING.ingestion.auxiliary.perGb = overrides.auxiliaryPerGb;
  }
  if (overrides.auxiliaryLogProcessingPerGb != null) {
    PRICING.ingestion.auxiliary.logProcessingPerGb = overrides.auxiliaryLogProcessingPerGb;
  }
  if (overrides.retentionInteractivePerGbPerMonth != null) {
    PRICING.retention.interactive.perGbPerMonth = overrides.retentionInteractivePerGbPerMonth;
  }
  if (overrides.retentionLongTermPerGbPerMonth != null) {
    PRICING.retention.longTerm.perGbPerMonth = overrides.retentionLongTermPerGbPerMonth;
  }
  if (overrides.queryPerGb != null) {
    PRICING.query.basicAuxiliaryPerGb = overrides.queryPerGb;
  }
  if (overrides.searchJobsPerGb != null) {
    PRICING.query.searchJobsPerGb = overrides.searchJobsPerGb;
  }
  if (overrides.dataExportPerGb != null) {
    PRICING.exportCosts.dataExportPerGb = overrides.dataExportPerGb;
  }
  if (overrides.platformLogsPerGb != null) {
    PRICING.exportCosts.platformLogsPerGb = overrides.platformLogsPerGb;
  }
}

// Reset pricing to API values then apply overrides in one step
export function setPricingWithOverrides(regionId: string, overrides: PriceOverrides): void {
  setPricing(regionId);
  applyPriceOverrides(overrides);
}

// Get the original (API-sourced) prices for comparison
function getApiPrices(regionId: string): Record<string, number> {
  const source = ALL_REGION_PRICING[regionId] ?? FALLBACK_PRICING;
  return {
    analyticsPaygPerGb: source.ingestion.analytics.payg.perGb,
    auxiliaryPerGb: source.ingestion.auxiliary.perGb,
    auxiliaryLogProcessingPerGb: source.ingestion.auxiliary.logProcessingPerGb,
    retentionInteractivePerGbPerMonth: source.retention.interactive.perGbPerMonth,
    retentionLongTermPerGbPerMonth: source.retention.longTerm.perGbPerMonth,
    queryPerGb: source.query.basicAuxiliaryPerGb,
    searchJobsPerGb: source.query.searchJobsPerGb,
    dataExportPerGb: source.exportCosts.dataExportPerGb,
    platformLogsPerGb: source.exportCosts.platformLogsPerGb,
  };
}

interface PriceField {
  key: keyof PriceOverrides;
  label: string;
  category: string;
}

const PRICE_FIELDS: PriceField[] = [
  { key: 'analyticsPaygPerGb', label: 'Analytics Ingestion (PAYG)', category: 'Ingestion' },
  { key: 'auxiliaryPerGb', label: 'Auxiliary Ingestion', category: 'Ingestion' },
  { key: 'auxiliaryLogProcessingPerGb', label: 'Auxiliary Log Processing', category: 'Ingestion' },
  { key: 'retentionInteractivePerGbPerMonth', label: 'Interactive Retention', category: 'Retention' },
  { key: 'retentionLongTermPerGbPerMonth', label: 'Long-Term Retention', category: 'Retention' },
  { key: 'queryPerGb', label: 'Basic/Auxiliary Queries', category: 'Query' },
  { key: 'searchJobsPerGb', label: 'Search Jobs', category: 'Query' },
  { key: 'dataExportPerGb', label: 'Data Export', category: 'Export' },
  { key: 'platformLogsPerGb', label: 'Platform Logs', category: 'Export' },
];

export function renderPriceOverrides(
  container: HTMLElement,
  overrides: PriceOverrides,
  regionId: string,
  onChange: (overrides: PriceOverrides) => void,
  onReset?: (overrides: PriceOverrides) => void,
): void {
  const apiPrices = getApiPrices(regionId);

  const rows = PRICE_FIELDS.map(f => {
    const apiVal = apiPrices[f.key];
    const overrideVal = overrides[f.key];
    const isOverridden = overrideVal != null;
    return `
      <tr>
        <td class="p-2 text-small color-fg-muted">${f.category}</td>
        <td class="p-2">${f.label}</td>
        <td class="p-2 text-right text-mono">$${apiVal}</td>
        <td class="p-2">
          <div class="d-flex flex-items-center" style="gap: 6px;">
            <input class="form-control input-sm text-mono override-input" type="number"
              id="override-${f.key}" data-key="${f.key}"
              min="0" step="0.001"
              value="${isOverridden ? overrideVal : ''}"
              placeholder="${apiVal}"
              style="width: 100px; ${isOverridden ? 'border-color: #bf8700;' : ''}">
            ${isOverridden ? `<button class="btn-octicon btn-sm" data-reset="${f.key}" title="Reset to API price" style="padding: 2px 4px;">✕</button>` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join('');

  const hasAnyOverride = Object.values(overrides).some(v => v != null);

  container.innerHTML = `
    <div class="Box mb-3">
      <div class="Box-header d-flex flex-items-center flex-justify-between">
        <h3 class="Box-title">Custom Price Overrides</h3>
        ${hasAnyOverride ? '<span class="Label Label--attention">Overrides active</span>' : ''}
      </div>
      <div class="Box-body p-0">
        <p class="p-2 text-small color-fg-muted mb-0">
          Override API-sourced prices with custom values. Leave blank to use the API price. Overrides are highlighted in amber.
        </p>
        <table class="width-full">
          <thead>
            <tr class="color-bg-subtle">
              <th class="p-2 text-left text-small">Category</th>
              <th class="p-2 text-left text-small">Component</th>
              <th class="p-2 text-right text-small">API Price ($/GB)</th>
              <th class="p-2 text-left text-small">Custom Override</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
        ${hasAnyOverride ? `
          <div class="p-2 border-top">
            <button class="btn btn-sm btn-danger" id="reset-all-overrides">Reset All Overrides</button>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  // Event listeners for inputs - use 'input' event for real-time feedback
  // Don't re-render self on value change (that would destroy the focused input)
  PRICE_FIELDS.forEach(f => {
    const input = container.querySelector(`#override-${f.key}`) as HTMLInputElement;
    if (!input) return;
    input.addEventListener('input', () => {
      const val = parseFloat(input.value);
      if (isNaN(val) || input.value.trim() === '') {
        delete overrides[f.key];
      } else {
        (overrides as any)[f.key] = val;
      }
      const isNowOverridden = overrides[f.key] != null;

      // Update gold border styling without re-render
      input.style.borderColor = isNowOverridden ? '#bf8700' : '';

      // Add or remove reset button without re-rendering the whole panel
      const wrapper = input.parentElement!;
      const existingBtn = wrapper.querySelector(`[data-reset="${f.key}"]`);
      if (isNowOverridden && !existingBtn) {
        const btn = document.createElement('button');
        btn.className = 'btn-octicon btn-sm';
        btn.dataset.reset = f.key;
        btn.title = 'Reset to API price';
        btn.style.padding = '2px 4px';
        btn.textContent = '✕';
        btn.addEventListener('click', () => {
          delete overrides[f.key];
          (onReset ?? onChange)(overrides);
        });
        wrapper.appendChild(btn);
      } else if (!isNowOverridden && existingBtn) {
        existingBtn.remove();
      }

      onChange(overrides);
    });
  });

  // Reset individual buttons - these DO need a full re-render (DOM structure changes)
  container.querySelectorAll('[data-reset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = (btn as HTMLElement).dataset.reset as keyof PriceOverrides;
      delete overrides[key];
      (onReset ?? onChange)(overrides);
    });
  });

  // Reset all button
  const resetAll = container.querySelector('#reset-all-overrides');
  if (resetAll) {
    resetAll.addEventListener('click', () => {
      for (const key of Object.keys(overrides) as (keyof PriceOverrides)[]) {
        delete overrides[key];
      }
      (onReset ?? onChange)(overrides);
    });
  }
}
