import { FIRMS, UNSUPPORTED_FIRMS, firmName } from '../shared/firms';
import { GARENTA_WEBSITE, garentaSearchUrl } from '../shared/garenta';
import { branchName, findLocation, LOCATIONS } from '../shared/locations';
import type { FirmId, FirmResult, Offer, SearchQuery } from '../shared/offer';
import { validateQuery } from '../shared/query-time';
import { SEGMENTS, segmentOf } from '../shared/segment';
import { el } from './dom';
import { detectLanguage, formatMoney, LANGUAGES, translate, type Language, type MessageKey } from './i18n/i18n';
import { applyFilters, availableValues, emptyFilters, savingPercent, SORT_ORDERS, type FilterState, type SortOrder } from './results/filter';
import { ApiError, searchFirm } from './search/api';
import { defaultDates, TIMES } from './search/defaults';
import { readSetting, writeSetting } from './settings/store';
import { currentTheme, setTheme, THEME_CHOICES, type ThemeChoice } from './theme/theme';

type FirmState = FirmResult | { firm: FirmId; status: 'loading' };

interface State {
  language: Language;
  locationId: string;
  pickupDate: string;
  pickupTime: string;
  dropoffDate: string;
  dropoffTime: string;
  formError: string | null;
  searched: SearchQuery | null;
  firms: Map<FirmId, FirmState>;
  filters: FilterState;
  controller: AbortController | null;
}

const FUEL_ORDER = ['petrol', 'diesel', 'hybrid', 'electric', 'lpg', 'unknown'] as const;
const GEAR_ORDER = ['manual', 'automatic'] as const;

export function startApp(root: HTMLElement): void {
  const dates = defaultDates(new Date());
  const state: State = {
    language: readSetting('language', LANGUAGES, detectLanguage(navigator.languages ?? [navigator.language])),
    locationId: '',
    pickupDate: dates.pickupDate,
    pickupTime: dates.time,
    dropoffDate: dates.dropoffDate,
    dropoffTime: dates.time,
    formError: null,
    searched: null,
    firms: new Map(),
    filters: emptyFilters(),
    controller: null,
  };

  const t = (key: MessageKey, params?: Record<string, string | number>) => translate(state.language, key, params);
  const money = (n: number, cur: string) => formatMoney(state.language, n, cur);

  const resultsHost = el('div', { class: 'results-host' });

  function render(): void {
    document.documentElement.lang = state.language;
    root.replaceChildren(header(), el('main', { class: 'page' }, searchForm(), resultsHost), footer());
    renderResults();
  }

  function renderResults(): void {
    const focusedId = (document.activeElement as HTMLElement | null)?.id;
    resultsHost.replaceChildren(...(state.searched ? [firmStatus(), resultsSection()] : []));
    if (focusedId) document.getElementById(focusedId)?.focus();
  }

  function header(): HTMLElement {
    const language = el(
      'select',
      { id: 'language', 'aria-label': t('settings.language') },
      LANGUAGES.map((l) => el('option', { value: l, selected: l === state.language }, l === 'tr' ? 'Türkçe' : 'English')),
    );
    language.addEventListener('change', () => {
      state.language = language.value as Language;
      writeSetting('language', state.language);
      render();
    });
    const theme = el(
      'select',
      { id: 'theme', 'aria-label': t('settings.theme') },
      THEME_CHOICES.map((c) => el('option', { value: c, selected: c === currentTheme() }, t(`theme.${c}` as MessageKey))),
    );
    theme.addEventListener('change', () => setTheme(theme.value as ThemeChoice));
    return el(
      'header',
      { class: 'site-header' },
      el('div', { class: 'brand' }, el('h1', {}, 'Kıyas'), el('p', { class: 'tagline' }, t('app.tagline'))),
      el(
        'div',
        { class: 'settings' },
        el('label', { class: 'setting' }, el('span', {}, t('settings.language')), language),
        el('label', { class: 'setting' }, el('span', {}, t('settings.theme')), theme),
      ),
    );
  }

  function searchForm(): HTMLElement {
    const location = el(
      'select',
      { id: 'location', required: true },
      el('option', { value: '', disabled: true, selected: !state.locationId }, t('search.locationPlaceholder')),
      el(
        'optgroup',
        { label: t('search.airports') },
        LOCATIONS.filter((l) => l.kind === 'airport').map((l) =>
          el('option', { value: l.id, selected: l.id === state.locationId }, l.name[state.language]),
        ),
      ),
      el(
        'optgroup',
        { label: t('search.cities') },
        LOCATIONS.filter((l) => l.kind === 'city').map((l) =>
          el('option', { value: l.id, selected: l.id === state.locationId }, l.name[state.language]),
        ),
      ),
    );
    location.addEventListener('change', () => (state.locationId = location.value));

    const dateTime = (prefix: 'pickup' | 'dropoff') => {
      const date = el('input', { id: `${prefix}-date`, type: 'date', required: true, value: state[`${prefix}Date`] });
      date.addEventListener('change', () => (state[`${prefix}Date`] = date.value));
      const time = el(
        'select',
        { id: `${prefix}-time`, 'aria-label': `${t(`search.${prefix}` as MessageKey)} ${t('search.time')}` },
        TIMES.map((v) => el('option', { value: v, selected: v === state[`${prefix}Time`] }, v)),
      );
      time.addEventListener('change', () => (state[`${prefix}Time`] = time.value));
      return el(
        'fieldset',
        { class: 'when' },
        el('legend', {}, t(`search.${prefix}` as MessageKey)),
        el('label', { class: 'field' }, el('span', {}, t('search.date')), date),
        el('label', { class: 'field' }, el('span', {}, t('search.time')), time),
      );
    };

    const busy = [...state.firms.values()].some((f) => f.status === 'loading');
    const form = el(
      'form',
      { class: 'search card', novalidate: true },
      el('label', { class: 'field field-wide' }, el('span', {}, t('search.location')), location),
      el('div', { class: 'when-row' }, dateTime('pickup'), dateTime('dropoff')),
      el('p', { class: 'hint' }, t('search.sameLocationNote')),
      state.formError ? el('p', { class: 'form-error', role: 'alert' }, state.formError) : null,
      el('button', { type: 'submit', class: 'primary', disabled: busy }, busy ? t('search.searching') : t('search.submit')),
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void runSearch();
    });
    return form;
  }

  async function runSearch(): Promise<void> {
    const query: SearchQuery = {
      locationId: state.locationId,
      pickup: `${state.pickupDate}T${state.pickupTime}`,
      dropoff: `${state.dropoffDate}T${state.dropoffTime}`,
    };
    const problem = validateQuery(query, Date.now());
    if (problem) {
      state.formError = t(`error.${problem}` as MessageKey);
      render();
      return;
    }
    state.formError = null;
    state.controller?.abort();
    const controller = new AbortController();
    state.controller = controller;
    state.searched = query;
    state.filters = emptyFilters();
    state.firms = new Map(FIRMS.map((f) => [f.id, { firm: f.id, status: 'loading' }]));
    render();

    // Each firm is asked on its own, so a slow or broken site holds up only its own row.
    await Promise.all(
      FIRMS.map(async (f) => {
        let result: FirmResult;
        try {
          result = await searchFirm(f.id, query, controller.signal);
        } catch (e) {
          if (controller.signal.aborted) return;
          const code = e instanceof ApiError ? e.code : 'service';
          if (QUERY_ERRORS.includes(code)) state.formError = t(`error.${code}` as MessageKey);
          result = { firm: f.id, status: 'error', message: code };
        }
        if (controller.signal.aborted) return;
        state.firms.set(f.id, result);
        renderResults();
      }),
    );
    if (!controller.signal.aborted) render();
  }

  function firmStatus(): HTMLElement {
    const location = state.searched ? findLocation(state.searched.locationId) : undefined;
    const rows = FIRMS.map((f) => {
      const s = state.firms.get(f.id);
      let label = '';
      let detail: string | null = null;
      let tone = 'muted';
      switch (s?.status) {
        case 'loading':
          label = t('firm.loading');
          break;
        case 'ok':
          label = t('firm.ok', { count: s.offers.length });
          tone = 'ok';
          break;
        case 'no-branch':
          label = t('firm.no-branch');
          break;
        case 'no-offers':
          label = t('firm.no-offers');
          tone = 'warn';
          break;
        case 'error': {
          label = t('firm.error');
          tone = 'bad';
          const reasonKey = `firm.reason.${s.message}`;
          detail = reasonKey in REASONS ? t(reasonKey as MessageKey) : s.message === 'service' ? t('error.service') : t('firm.reason.other');
          break;
        }
      }
      const branch = location ? branchName(location, f.id) : null;
      return el(
        'li',
        { class: `firm-row tone-${tone}`, 'aria-busy': s?.status === 'loading' ? 'true' : undefined },
        el('span', { class: 'firm-name' }, f.name),
        el('span', { class: 'firm-state' }, label),
        branch ? el('span', { class: 'firm-branch' }, t('firm.branch', { name: branch })) : null,
        detail ? el('span', { class: 'firm-detail' }, detail) : null,
      );
    });
    const garentaBranch = location?.branches.garenta;
    const garenta = el(
      'li',
      { class: 'firm-row tone-muted' },
      el('span', { class: 'firm-name' }, 'Garenta'),
      el('span', { class: 'firm-state' }, garentaBranch || !location ? t('firm.linkOnly') : t('firm.no-branch')),
      garentaBranch ? el('span', { class: 'firm-branch' }, t('firm.branch', { name: garentaBranch.name })) : null,
      el('span', { class: 'firm-detail' }, t('firm.linkOnlyReason')),
      el(
        'a',
        {
          class: 'firm-link',
          href: garentaBranch && state.searched ? garentaSearchUrl(garentaBranch, state.searched) : GARENTA_WEBSITE,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
        garentaBranch ? t('firm.openSearch', { firm: 'Garenta' }) : t('firm.openSite', { firm: 'Garenta' }),
      ),
    );
    const unsupported = UNSUPPORTED_FIRMS.map((f) =>
      el(
        'li',
        { class: 'firm-row tone-muted' },
        el('span', { class: 'firm-name' }, f.name),
        el('span', { class: 'firm-state' }, t('firm.unsupported')),
        el('span', { class: 'firm-detail' }, t('firm.unsupportedReason')),
        el('a', { class: 'firm-link', href: f.website, target: '_blank', rel: 'noopener noreferrer' }, t('firm.openSite', { firm: f.name })),
      ),
    );
    return el('section', { class: 'card firm-status', 'aria-live': 'polite' }, el('ul', {}, rows, garenta, unsupported));
  }

  function allOffers(): Offer[] {
    return [...state.firms.values()].flatMap((s) => (s.status === 'ok' ? s.offers : []));
  }

  function checkboxGroup<T extends string>(
    id: string,
    legend: string,
    values: readonly T[],
    selected: Set<T>,
    label: (v: T) => string,
  ): HTMLElement {
    return el(
      'fieldset',
      { class: 'filter-group' },
      el('legend', {}, legend),
      values.map((v) => {
        const box = el('input', { type: 'checkbox', id: `${id}-${v}`, checked: selected.has(v) });
        box.addEventListener('change', () => {
          if (box.checked) selected.add(v);
          else selected.delete(v);
          renderResults();
        });
        return el('label', { class: 'check' }, box, el('span', {}, label(v)));
      }),
    );
  }

  function filtersPanel(offers: Offer[]): HTMLElement {
    const available = availableValues(offers);
    const f = state.filters;
    const sort = el(
      'select',
      { id: 'sort' },
      SORT_ORDERS.map((o) => el('option', { value: o, selected: o === f.sort }, t(`sort.${o}` as MessageKey))),
    );
    sort.addEventListener('change', () => {
      f.sort = sort.value as SortOrder;
      renderResults();
    });
    const gears = GEAR_ORDER.filter((g) => available.gears.includes(g));
    const gear = el(
      'fieldset',
      { class: 'filter-group' },
      el('legend', {}, t('filter.gear')),
      (['all', ...gears] as const).map((g) => {
        const radio = el('input', { type: 'radio', name: 'gear', id: `gear-${g}`, checked: f.gear === g });
        radio.addEventListener('change', () => {
          f.gear = g;
          renderResults();
        });
        return el('label', { class: 'check' }, radio, el('span', {}, g === 'all' ? t('filter.all') : t(`gear.${g}`)));
      }),
    );
    const reset = el('button', { type: 'button', class: 'link-button', id: 'filters-reset' }, t('filter.reset'));
    reset.addEventListener('click', () => {
      state.filters = { ...emptyFilters(), sort: f.sort };
      renderResults();
    });
    return el(
      'details',
      { class: 'card filters', open: window.matchMedia('(min-width: 900px)').matches },
      el('summary', {}, t('filter.title')),
      el('label', { class: 'field' }, el('span', {}, t('filter.sort')), sort),
      gear,
      checkboxGroup('fuel', t('filter.fuel'), FUEL_ORDER.filter((x) => available.fuels.includes(x)), f.fuels, (v) => t(`fuel.${v}`)),
      checkboxGroup('segment', t('filter.segment'), SEGMENTS.filter((x) => available.segments.includes(x)), f.segments, (v) => t(`segment.${v}`)),
      checkboxGroup('firm', t('filter.firm'), FIRMS.map((x) => x.id).filter((x) => available.firms.includes(x)), f.firms, firmName),
      reset,
    );
  }

  function term(label: string, value: string | null): HTMLElement {
    return el('div', { class: 'term' }, el('dt', {}, label), el('dd', {}, value ?? t('offer.notShown')));
  }

  function offerCard(o: Offer): HTMLElement {
    const saving = savingPercent(o);
    const mileage = o.mileage
      ? t(o.mileage.per === 'day' ? 'offer.mileageDay' : 'offer.mileageRental', { km: o.mileage.km.toLocaleString(state.language) })
      : null;
    const extraKm = o.extraKmPrice !== null ? t('offer.extraKmValue', { price: money(o.extraKmPrice, o.currency) }) : null;
    return el(
      'article',
      { class: 'offer card' },
      el(
        'div',
        { class: 'offer-photo' },
        o.imageUrl
          ? el('img', { src: o.imageUrl, alt: o.model, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', width: 160, height: 100 })
          : el('span', { class: 'no-photo' }, t('offer.noPhoto')),
      ),
      el(
        'div',
        { class: 'offer-main' },
        el('p', { class: 'offer-firm', lang: 'en' }, firmName(o.firm)),
        el('h3', { class: 'offer-model' }, o.model),
        el(
          'ul',
          { class: 'chips' },
          el('li', {}, t(`segment.${segmentOf(o.carClass, o.model)}`)),
          o.carClass ? el('li', { class: 'chip-raw' }, o.carClass) : null,
          el('li', {}, t(`gear.${o.gear}`)),
          el('li', {}, t(`fuel.${o.fuel}`)),
        ),
        el(
          'ul',
          { class: 'facts' },
          el('li', {}, `${t('offer.mileage')}: ${mileage ?? t('offer.notShown')}`),
          extraKm ? el('li', {}, extraKm) : null,
          el('li', {}, `${t('offer.deposit')}: ${o.deposit !== null ? money(o.deposit, o.currency) : t('offer.notShown')}`),
          o.minDriverAge !== null ? el('li', {}, t('offer.minAgeShort', { age: o.minDriverAge })) : null,
        ),
      ),
      el(
        'div',
        { class: 'offer-price' },
        el('span', { class: 'price-label' }, t('offer.total')),
        el('strong', { class: 'price' }, money(o.totalPrice, o.currency)),
        o.listPrice ? el('s', { class: 'list-price' }, t('offer.listPrice', { price: money(o.listPrice, o.currency) })) : null,
        saving ? el('span', { class: 'saving' }, t('offer.saving', { percent: saving })) : null,
        el(
          'a',
          { class: 'primary button', href: o.url, target: '_blank', rel: 'noopener noreferrer', title: o.urlNeedsNewSearch ? t('offer.newSearchNote') : undefined },
          o.urlNeedsNewSearch ? t('offer.openNewSearch') : t('offer.open'),
        ),
      ),
      el(
        'details',
        { class: 'offer-terms' },
        el('summary', {}, t('offer.details')),
        el(
          'dl',
          {},
          term(t('offer.deposit'), o.deposit !== null ? money(o.deposit, o.currency) : null),
          term(t('offer.excess'), o.excess !== null ? money(o.excess, o.currency) : null),
          term(t('offer.minAge'), o.minDriverAge !== null ? t('offer.ageValue', { age: o.minDriverAge }) : null),
          term(t('offer.minLicense'), o.minLicenseYears !== null ? t('offer.licenseValue', { years: o.minLicenseYears }) : null),
          term(t('offer.mileage'), mileage),
          term(t('offer.extraKm'), extraKm),
          o.included.length ? term(t('offer.included'), o.included.join(', ')) : null,
          o.notIncluded.length ? term(t('offer.notIncluded'), o.notIncluded.join(', ')) : null,
        ),
        o.urlNeedsNewSearch ? el('p', { class: 'hint' }, t('offer.newSearchNote')) : null,
      ),
    );
  }

  function resultsSection(): HTMLElement {
    const offers = allOffers();
    const shown = applyFilters(offers, state.filters);
    const list = offers.length
      ? shown.length
        ? shown.map(offerCard)
        : [el('p', { class: 'empty' }, t('results.empty'))]
      : [el('p', { class: 'empty' }, t('results.none'))];
    return el(
      'section',
      { class: 'results' },
      offers.length ? filtersPanel(offers) : null,
      el(
        'div',
        { class: 'result-list' },
        el(
          'div',
          { class: 'result-head' },
          el('h2', {}, t('results.title')),
          offers.length ? el('span', { class: 'count' }, t('results.count', { shown: shown.length, total: offers.length })) : null,
        ),
        el('p', { class: 'price-note' }, t('results.priceNote')),
        list,
      ),
    );
  }

  function footer(): HTMLElement {
    return el(
      'footer',
      { class: 'site-footer' },
      el('p', {}, t('footer.privacy')),
      el('p', {}, t('footer.disclaimer')),
      el('p', {}, el('a', { href: 'https://github.com/nosub-apps/kiyas' }, t('footer.source'))),
    );
  }

  render();
}

const QUERY_ERRORS = ['bad-format', 'dropoff-before-pickup', 'pickup-in-past', 'too-long', 'unknown-location'];

const REASONS: Record<string, true> = Object.fromEntries(
  ['bot-wall', 'timeout', 'unreachable', 'page-changed', 'form-changed'].map((r) => [`firm.reason.${r}`, true]),
);
