import '@primer/css/dist/primer.css';
import type { CalculatorState } from './state';
import { PRICING_LAST_FETCHED } from './pricing-data';
import { readStateFromUrl, readScenarioBFromUrl, readPriceOverridesFromUrl, readQueryPatternsFromUrl, writeStateToUrl, copyLinkToClipboard } from './url-state';
import { calculateMonthlyCost, generateProjection } from './engine';
import { currency } from './format';
import { renderGlobalSettings } from './ui/global-settings';
import { renderVolumeConfig } from './ui/volume-config';
import { renderRetentionConfig } from './ui/retention-config';
import { renderQueryExport } from './ui/query-export';
import type { QueryPattern } from './ui/query-export';
import { renderCostSummary } from './ui/cost-summary';
import { renderProjectionTable } from './ui/projection-table';
import { renderCharts } from './ui/charts';
import { renderScenarioB } from './ui/scenario-b';
import { renderPriceOverrides, setPricingWithOverrides } from './ui/price-overrides';
import type { PriceOverrides } from './ui/price-overrides';
import type { ScenarioBOverrides } from './ui/scenario-b';

// Read region from URL (default: eastus)
const params = new URLSearchParams(window.location.search);
let currentRegion: string = params.get('region') || 'eastus';

let state: CalculatorState = readStateFromUrl();
const scenarioBFromUrl = readScenarioBFromUrl();
let scenarioEnabled = scenarioBFromUrl.enabled;
let scenarioBOverrides: ScenarioBOverrides = scenarioBFromUrl.overrides;
let priceOverrides: PriceOverrides = readPriceOverridesFromUrl();
let queryPatterns: QueryPattern[] | undefined = readQueryPatternsFromUrl();

// Apply region + price overrides from URL
setPricingWithOverrides(currentRegion, priceOverrides);

const globalSettingsEl = document.querySelector<HTMLElement>('#global-settings')!;
const volumeConfigEl = document.querySelector<HTMLElement>('#volume-config')!;
const retentionConfigEl = document.querySelector<HTMLElement>('#retention-config')!;
const queryExportEl = document.querySelector<HTMLElement>('#query-export')!;
const priceOverridesEl = document.querySelector<HTMLElement>('#price-overrides')!;
const costSummaryEl = document.querySelector<HTMLElement>('#cost-summary')!;
const chartsEl = document.querySelector<HTMLElement>('#charts')!;
const projectionTableEl = document.querySelector<HTMLElement>('#projection-table')!;
const copyLinkBtn = document.querySelector<HTMLButtonElement>('#copy-link')!;
const stickyTotalEl = document.querySelector<HTMLElement>('#sticky-total-value')!;
const stickyAnnualEl = document.querySelector<HTMLElement>('#sticky-annual-value')!;
const stickyTotalBEl = document.querySelector<HTMLElement>('#sticky-total-b')!;
const stickyTotalBValueEl = document.querySelector<HTMLElement>('#sticky-total-b-value')!;
const stickyAnnualBEl = document.querySelector<HTMLElement>('#sticky-annual-b')!;
const stickyAnnualBValueEl = document.querySelector<HTMLElement>('#sticky-annual-b-value')!;
const scenarioToggle = document.querySelector<HTMLInputElement>('#scenario-toggle')!;
const scenarioBPanel = document.querySelector<HTMLElement>('#scenario-b-panel')!;

function recalculate() {
  writeStateToUrl(state, scenarioEnabled, scenarioBOverrides, currentRegion, priceOverrides, queryPatterns);

  const breakdownA = calculateMonthlyCost(state);
  stickyTotalEl.textContent = currency(breakdownA.total);
  stickyAnnualEl.textContent = currency(breakdownA.total * 12);

  let breakdownB = undefined;
  if (scenarioEnabled) {
    const stateB: CalculatorState = { ...state, ...scenarioBOverrides };
    breakdownB = calculateMonthlyCost(stateB);
    stickyTotalBEl.style.display = '';
    stickyTotalBValueEl.textContent = currency(breakdownB.total);
    stickyAnnualBEl.style.display = '';
    stickyAnnualBValueEl.textContent = currency(breakdownB.total * 12);

    const projectionA = generateProjection(state);
    const projectionB = generateProjection(stateB);
    renderCostSummary(costSummaryEl, breakdownA, state.discountPercent, breakdownB);
    renderCharts(chartsEl, breakdownA, projectionA, state.discountPercent, breakdownB, projectionB);
    renderProjectionTable(projectionTableEl, projectionA, projectionB);
  } else {
    stickyTotalBEl.style.display = 'none';
    stickyAnnualBEl.style.display = 'none';
    renderCostSummary(costSummaryEl, breakdownA, state.discountPercent);
    const projectionA = generateProjection(state);
    renderCharts(chartsEl, breakdownA, projectionA, state.discountPercent);
    renderProjectionTable(projectionTableEl, projectionA);
  }
}

function onStateChange(updated: CalculatorState) {
  state = updated;
  if (scenarioEnabled) {
    renderScenarioB(scenarioBPanel, state, scenarioBOverrides, onScenarioBChange);
  }
  recalculate();
}

function onScenarioBChange(overrides: ScenarioBOverrides) {
  scenarioBOverrides = overrides;
  recalculate();
}

function queryExportOptions() {
  return {
    initialPatterns: queryPatterns,
    onPatternsChange: (updated: QueryPattern[]) => {
      queryPatterns = updated;
      recalculate();
    },
  };
}

function onRegionChange(regionId: string) {
  currentRegion = regionId;
  setPricingWithOverrides(regionId, priceOverrides);
  // Re-render everything since pricing data changed
  renderVolumeConfig(volumeConfigEl, state, onStateChange);
  renderRetentionConfig(retentionConfigEl, state, onStateChange);
  renderQueryExport(queryExportEl, state, onStateChange, queryExportOptions());
  renderPriceOverrides(priceOverridesEl, priceOverrides, currentRegion, onPriceOverrideChange, onPriceOverrideReset);
  if (scenarioEnabled) {
    renderScenarioB(scenarioBPanel, state, scenarioBOverrides, onScenarioBChange);
  }
  recalculate();
}

function onPriceOverrideChange(overrides: PriceOverrides) {
  priceOverrides = overrides;
  // Re-set pricing from region (resets to API prices) then apply overrides
  setPricingWithOverrides(currentRegion, priceOverrides);
  recalculate();
}

function onPriceOverrideReset(overrides: PriceOverrides) {
  priceOverrides = overrides;
  setPricingWithOverrides(currentRegion, priceOverrides);
  // Full re-render since DOM structure changed (reset buttons appear/disappear)
  renderVolumeConfig(volumeConfigEl, state, onStateChange);
  renderRetentionConfig(retentionConfigEl, state, onStateChange);
  renderQueryExport(queryExportEl, state, onStateChange, queryExportOptions());
  renderPriceOverrides(priceOverridesEl, priceOverrides, currentRegion, onPriceOverrideChange, onPriceOverrideReset);
  if (scenarioEnabled) {
    renderScenarioB(scenarioBPanel, state, scenarioBOverrides, onScenarioBChange);
  }
  recalculate();
}

// Toggle scenario mode
scenarioToggle.addEventListener('change', () => {
  scenarioEnabled = scenarioToggle.checked;
  scenarioBPanel.style.display = scenarioEnabled ? '' : 'none';
  if (scenarioEnabled) {
    renderScenarioB(scenarioBPanel, state, scenarioBOverrides, onScenarioBChange);
  } else {
    scenarioBOverrides = {};
  }
  recalculate();
});

// Initial render
renderGlobalSettings(globalSettingsEl, state, currentRegion, onStateChange, onRegionChange);
renderVolumeConfig(volumeConfigEl, state, onStateChange);
renderRetentionConfig(retentionConfigEl, state, onStateChange);
renderQueryExport(queryExportEl, state, onStateChange, queryExportOptions());
renderPriceOverrides(priceOverridesEl, priceOverrides, currentRegion, onPriceOverrideChange, onPriceOverrideReset);

if (scenarioEnabled) {
  scenarioToggle.checked = true;
  scenarioBPanel.style.display = '';
  renderScenarioB(scenarioBPanel, state, scenarioBOverrides, onScenarioBChange);
  const scenarioSection = document.querySelector<HTMLDetailsElement>('#scenario-section');
  if (scenarioSection) scenarioSection.open = true;
}

// Auto-open sections that have customizations from URL
if (queryPatterns || state.queryBasicAuxGbPerMonth > 0 || state.searchJobsGbPerMonth > 0) {
  const querySection = document.querySelector<HTMLDetailsElement>('#query-export-section');
  if (querySection) querySection.open = true;
}
if (Object.keys(priceOverrides).length > 0) {
  const priceSection = document.querySelector<HTMLDetailsElement>('#price-overrides-section');
  if (priceSection) priceSection.open = true;
}

recalculate();

// Footer: pricing date
const pricingDateNote = document.querySelector<HTMLElement>('#pricing-date-note');
if (pricingDateNote) {
  pricingDateNote.textContent = `Pricing data last fetched from Azure Retail Pricing API on ${PRICING_LAST_FETCHED}`;
}

copyLinkBtn.addEventListener('click', async () => {
  if (await copyLinkToClipboard()) {
    copyLinkBtn.textContent = '✓';
    copyLinkBtn.title = 'Link copied!';
    setTimeout(() => { copyLinkBtn.textContent = '🔗'; copyLinkBtn.title = 'Copy shareable URL'; }, 2000);
  }
});
