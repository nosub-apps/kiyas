import { FIRMS, UNSUPPORTED_FIRMS, firmName } from '../shared/firms';
import { GARENTA_WEBSITE, garentaSearchUrl } from '../shared/garenta';
import { findBranch, type Branch, type GarentaBranch } from '../shared/locations';
import type { Extra, FirmId, FirmResult, SearchQuery } from '../shared/offer';
import { localToUtcMillis, validateQuery } from '../shared/query-time';
import { SEGMENTS, segmentOf } from '../shared/segment';
import { el } from './dom';
import { detectLanguage, formatMoney, LANGUAGES, translate, type Language, type MessageKey } from './i18n/i18n';
import {
  applyFilters,
  availableValues,
  emptyFilters,
  rentalDays,
  savingPercent,
  SORT_ORDERS,
  type FilterState,
  type ResultOffer,
  type SortOrder,
} from './results/filter';
import { ApiError, searchFirm } from './search/api';
import { addDays } from './search/calendar';
import { datePicker, type DatePicker } from './search/date-picker';
import { defaultDates, isoDate, TIMES } from './search/defaults';
import { buildPlaces, expandPlaces, fold, MAX_BRANCHES, searchPlaces, type Place } from './search/places';
import { readSetting, writeSetting } from './settings/store';
import { currentTheme, setTheme, THEME_CHOICES, type ThemeChoice } from './theme/theme';

type BranchState = FirmResult | { firm: FirmId; status: 'loading' };

interface Search {
  pickup: string;
  dropoff: string;
  days: number;
  keys: string[];
  linkKeys: string[];
}

interface State {
  language: Language;
  chosen: string[];
  placeText: string;
  pickupDate: string;
  pickupTime: string;
  dropoffDate: string;
  dropoffTime: string;
  driverAge: number | null;
  licenseYears: number | null;
  gear: FilterState['gear'];
  formError: string | null;
  searched: Search | null;
  results: Map<string, BranchState>;
  filters: FilterState;
  controller: AbortController | null;
}

const FUEL_ORDER = ['petrol', 'diesel', 'hybrid', 'electric', 'lpg', 'unknown'] as const;
const GEAR_ORDER = ['manual', 'automatic'] as const;
const AGES = [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29];
const LICENSE_YEARS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** "30 and over" and "10 years and over" are older than any firm's limit. */
const NO_LIMIT = 99;
const DEPOSIT_LIMITS = [2500, 5000, 7500, 10000, 15000];
const KM_PER_DAY = [200, 300, 500, 1000];

export function startApp(root: HTMLElement): void {
  const dates = defaultDates(new Date());
  const places = buildPlaces();
  const state: State = {
    language: readSetting('language', LANGUAGES, detectLanguage(navigator.languages ?? [navigator.language])),
    chosen: [],
    placeText: '',
    pickupDate: dates.pickupDate,
    pickupTime: dates.time,
    dropoffDate: dates.dropoffDate,
    dropoffTime: dates.time,
    driverAge: null,
    licenseYears: null,
    gear: 'all',
    formError: null,
    searched: null,
    results: new Map(),
    filters: emptyFilters(),
    controller: null,
  };

  const t = (key: MessageKey, params?: Record<string, string | number>) => translate(state.language, key, params);
  const money = (n: number, cur = 'TRY') => formatMoney(state.language, n, cur);

  const resultsHost = el('div', { class: 'results-host' });

  function render(): void {
    document.documentElement.lang = state.language;
    root.replaceChildren(header(), el('main', { class: 'page' }, searchForm(), resultsHost), footer());
    renderResults();
  }

  function renderResults(): void {
    const focusedId = (document.activeElement as HTMLElement | null)?.id;
    resultsHost.replaceChildren(...(state.searched ? [firmStatus(state.searched), resultsSection(state.searched)] : []));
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

  // ---- Place picker -------------------------------------------------------------------------

  function placeTitle(p: Place): string {
    switch (p.kind) {
      case 'city':
        return t('place.city', { name: p.province });
      case 'province':
        return t('place.province', { name: p.province });
      default:
        return p.name[state.language];
    }
  }

  function placeDetail(p: Place): string {
    switch (p.kind) {
      case 'city':
        return t('place.cityDetail', { count: p.keys.length });
      case 'airport':
        return t('place.airportDetail', { count: p.keys.length });
      case 'spot':
        return t('place.spotDetail', { count: p.keys.length });
      case 'province':
        return t('place.provinceDetail', { count: p.keys.length });
      default:
        return p.firm === 'garenta' ? t('place.linkOnly', { firm: 'Garenta' }) : firmLabel(p.firm);
    }
  }

  function firmLabel(firm: string | null): string {
    if (firm === 'garenta') return 'Garenta';
    return firm ? firmName(firm as FirmId) : '';
  }

  function placePicker(): HTMLElement {
    const box = el('div', { class: 'place-picker' });
    const input = el('input', {
      id: 'place-input',
      type: 'search',
      autocomplete: 'off',
      spellcheck: false,
      placeholder: t('search.placePlaceholder'),
      value: state.placeText,
      role: 'combobox',
      'aria-controls': 'place-list',
      'aria-expanded': 'false',
      'aria-autocomplete': 'list',
    });
    const list = el('ul', { id: 'place-list', class: 'place-list', role: 'listbox', 'aria-label': t('search.location'), hidden: true });
    const chips = el('ul', { class: 'place-chips', 'aria-label': t('search.chosen') });

    const fillChips = () => {
      chips.replaceChildren(
        ...state.chosen.map((id) => {
          const p = places.find((x) => x.id === id);
          if (!p) return el('li', {});
          const remove = el('button', { type: 'button', class: 'chip-remove', 'aria-label': t('search.remove', { name: placeTitle(p) }) }, '×');
          remove.addEventListener('click', () => {
            state.chosen = state.chosen.filter((x) => x !== id);
            fillChips();
            input.focus();
          });
          return el(
            'li',
            { class: 'place-chip' },
            el('span', {}, placeTitle(p), p.kind === 'branch' ? el('small', {}, ` · ${firmLabel(p.firm)}`) : null),
            remove,
          );
        }),
      );
      const { keys } = expandPlaces(places, state.chosen);
      chips.hidden = state.chosen.length === 0;
      countNote.textContent = state.chosen.length ? t('search.branchCount', { count: keys.length }) : '';
    };

    const fillList = () => {
      const found = searchPlaces(places, state.placeText);
      const groups: [string, Place[]][] = [
        [t('place.groupCities'), found.filter((p) => p.kind === 'city' || p.kind === 'province')],
        [t('place.groupAirports'), found.filter((p) => p.kind === 'airport')],
        [t('place.groupSpots'), found.filter((p) => p.kind === 'spot')],
        [t('place.groupBranches'), found.filter((p) => p.kind === 'branch')],
      ];
      const items: HTMLElement[] = [];
      for (const [label, group] of groups) {
        if (!group.length) continue;
        items.push(el('li', { class: 'place-group', role: 'presentation' }, label));
        for (const p of group) {
          const chosen = state.chosen.includes(p.id);
          const option = el(
            'li',
            { role: 'option', class: 'place-option', id: `opt-${p.id}`, 'aria-selected': chosen ? 'true' : 'false', tabindex: -1 },
            el('span', { class: 'place-title' }, placeTitle(p)),
            el('span', { class: 'place-detail' }, placeDetail(p)),
          );
          option.addEventListener('mousedown', (e) => e.preventDefault());
          option.addEventListener('click', () => choose(p));
          option.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              choose(p);
            } else moveFocus(e, option);
          });
          items.push(option);
        }
      }
      if (!items.length) items.push(el('li', { class: 'place-empty', role: 'presentation' }, t('place.none')));
      list.replaceChildren(...items);
    };

    const open = (show: boolean) => {
      list.hidden = !show;
      input.setAttribute('aria-expanded', String(show));
      if (show) fillList();
    };

    const choose = (p: Place) => {
      state.chosen = state.chosen.includes(p.id) ? state.chosen.filter((x) => x !== p.id) : [...state.chosen, p.id];
      state.placeText = '';
      input.value = '';
      fillChips();
      open(false);
      input.focus();
    };

    const options = () => [...list.querySelectorAll<HTMLElement>('[role=option]')];
    const moveFocus = (e: KeyboardEvent, from: HTMLElement | null) => {
      const all = options();
      const i = from ? all.indexOf(from) : -1;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        all[Math.min(all.length - 1, i + 1)]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (i <= 0) input.focus();
        else all[i - 1].focus();
      } else if (e.key === 'Escape') {
        open(false);
        input.focus();
      }
    };

    input.addEventListener('focus', () => open(true));
    input.addEventListener('input', () => {
      state.placeText = input.value;
      open(true);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        if (list.hidden) open(true);
        moveFocus(e, null);
      } else if (e.key === 'Enter' && !list.hidden) {
        e.preventDefault();
        const first = options()[0];
        if (first) first.click();
      } else if (e.key === 'Escape') open(false);
    });
    box.addEventListener('focusout', (e) => {
      if (!box.contains(e.relatedTarget as Node | null)) open(false);
    });

    const countNote = el('span', { class: 'hint branch-count', 'aria-live': 'polite' });
    box.append(
      el('label', { class: 'field-label', for: 'place-input' }, t('search.location')),
      chips,
      el('div', { class: 'place-input-wrap' }, input, list),
      countNote,
    );
    fillChips();
    return box;
  }

  // ---- Search form ----------------------------------------------------------------------------

  function searchForm(): HTMLElement {
    const today = isoDate(new Date());
    const pickers = {} as Record<'pickup' | 'dropoff', DatePicker>;
    const dateTime = (prefix: 'pickup' | 'dropoff') => {
      const picker = datePicker({
        id: `${prefix}-date`,
        label: t(`search.${prefix}` as MessageKey),
        value: state[`${prefix}Date`],
        min: today,
        language: state.language,
        texts: { previousMonth: t('search.previousMonth'), nextMonth: t('search.nextMonth'), choose: t('search.chooseDate') },
        onChange: (v) => {
          state[`${prefix}Date`] = v;
          // A return date before the pickup moves with it, as on the firms' own sites.
          if (prefix === 'pickup' && state.dropoffDate <= v) {
            state.dropoffDate = addDays(v, 1);
            pickers.dropoff.setValue(state.dropoffDate);
          }
        },
      });
      pickers[prefix] = picker;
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
        el('div', { class: 'field' }, el('span', { 'aria-hidden': 'true' }, t('search.date')), picker.root),
        el('label', { class: 'field' }, el('span', {}, t('search.time')), time),
      );
    };

    const limitSelect = (id: string, label: string, values: number[], current: number | null, valueLabel: (v: number) => string, set: (v: number | null) => void) => {
      const select = el(
        'select',
        { id },
        el('option', { value: '', selected: current === null }, t('search.notSaying')),
        [...values, NO_LIMIT].map((v) => el('option', { value: String(v), selected: v === current }, valueLabel(v))),
      );
      select.addEventListener('change', () => {
        set(select.value ? Number(select.value) : null);
        if (state.searched) renderResults();
      });
      return el('label', { class: 'field' }, el('span', {}, label), select);
    };

    const gearSelect = el(
      'select',
      { id: 'search-gear' },
      (['all', ...GEAR_ORDER] as const).map((g) => el('option', { value: g, selected: g === state.gear }, g === 'all' ? t('filter.all') : t(`gear.${g}`))),
    );
    gearSelect.addEventListener('change', () => {
      setGear(gearSelect.value as FilterState['gear']);
    });

    const driver = el(
      'div',
      { class: 'driver-row' },
      el('label', { class: 'field' }, el('span', {}, t('filter.gear')), gearSelect),
      limitSelect('driver-age', t('search.driverAge'), AGES, state.driverAge, (v) => (v === NO_LIMIT ? t('search.ageOver', { age: 30 }) : String(v)), (v) => {
        state.driverAge = v;
        state.filters.driverAge = v;
      }),
      limitSelect('license-years', t('search.licenseYears'), LICENSE_YEARS, state.licenseYears, (v) => (v === NO_LIMIT ? t('search.yearsOver', { years: 10 }) : t('search.years', { years: v })), (v) => {
        state.licenseYears = v;
        state.filters.licenseYears = v;
      }),
    );

    const busy = [...state.results.values()].some((f) => f.status === 'loading');
    const form = el(
      'form',
      { class: 'search card', novalidate: true },
      placePicker(),
      el('div', { class: 'when-row' }, dateTime('pickup'), dateTime('dropoff')),
      driver,
      el('p', { class: 'hint' }, t('search.sameLocationNote')),
      state.formError ? el('p', { class: 'form-error', role: 'alert', tabindex: -1 }, state.formError) : null,
      el('button', { type: 'submit', class: 'primary', disabled: busy }, busy ? t('search.searching') : t('search.submit')),
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void runSearch();
    });
    return form;
  }

  /** The alert is read out either way; focus goes to the field to fix when there is one. */
  function fail(message: string, field?: string): void {
    state.formError = message;
    render();
    document.querySelector<HTMLElement>(field ?? '.form-error')?.focus();
  }

  async function runSearch(): Promise<void> {
    const pickup = `${state.pickupDate}T${state.pickupTime}`;
    const dropoff = `${state.dropoffDate}T${state.dropoffTime}`;
    const { keys, linkKeys } = expandPlaces(places, state.chosen);
    if (!keys.length && !linkKeys.length) return fail(t('error.no-place'), '#place-input');
    if (keys.length > MAX_BRANCHES) return fail(t('error.too-many-branches', { max: MAX_BRANCHES, count: keys.length }));
    const problem = validateQuery({ branch: keys[0] ?? linkKeys[0], pickup, dropoff }, Date.now());
    if (problem) return fail(t(`error.${problem}` as MessageKey));

    state.formError = null;
    state.controller?.abort();
    const controller = new AbortController();
    state.controller = controller;
    state.searched = { pickup, dropoff, keys, linkKeys, days: rentalDays(localToUtcMillis(pickup), localToUtcMillis(dropoff)) };
    state.filters = { ...emptyFilters(), driverAge: state.driverAge, licenseYears: state.licenseYears, gear: state.gear };
    state.results = new Map(keys.map((k) => [k, { firm: findBranch(k)!.firm as FirmId, status: 'loading' }]));
    render();

    // Each branch is asked on its own, so a slow or broken site holds up only its own row.
    await Promise.all(
      keys.map(async (key) => {
        const firm = findBranch(key)!.firm as FirmId;
        const query: SearchQuery = { branch: key, pickup, dropoff };
        let result: FirmResult;
        try {
          result = await searchFirm(firm, query, controller.signal);
        } catch (e) {
          if (controller.signal.aborted) return;
          const code = e instanceof ApiError ? e.code : 'service';
          if (QUERY_ERRORS.includes(code)) state.formError = t(`error.${code}` as MessageKey);
          result = { firm, status: 'error', message: code };
        }
        if (controller.signal.aborted) return;
        state.results.set(key, result);
        renderResults();
      }),
    );
    if (!controller.signal.aborted) render();
  }

  // ---- Firm status ----------------------------------------------------------------------------

  function statusRow(key: string, s: BranchState | undefined): HTMLElement {
    const branch = findBranch(key);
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
    return el(
      'li',
      { class: `firm-row tone-${tone}`, 'aria-busy': s?.status === 'loading' ? 'true' : undefined },
      el('span', { class: 'firm-name' }, branch ? firmLabel(branch.firm) : key),
      branch ? el('span', { class: 'firm-branch' }, branch.name) : null,
      el('span', { class: 'firm-state' }, label),
      detail ? el('span', { class: 'firm-detail' }, detail) : null,
    );
  }

  function garentaRow(search: Search, branch: Branch | null): HTMLElement {
    const ref = branch?.ref as GarentaBranch | undefined;
    return el(
      'li',
      { class: 'firm-row tone-muted' },
      el('span', { class: 'firm-name' }, 'Garenta'),
      branch ? el('span', { class: 'firm-branch' }, branch.name) : null,
      el('span', { class: 'firm-state' }, t('firm.linkOnly')),
      el('span', { class: 'firm-detail' }, t('firm.linkOnlyReason')),
      el(
        'a',
        { class: 'firm-link', href: ref ? garentaSearchUrl(ref, search) : GARENTA_WEBSITE, target: '_blank', rel: 'noopener noreferrer' },
        ref ? t('firm.openSearch', { firm: 'Garenta' }) : t('firm.openSite', { firm: 'Garenta' }),
      ),
    );
  }

  function firmStatus(search: Search): HTMLElement {
    const rows = search.keys.map((k) => statusRow(k, state.results.get(k)));
    const garenta = search.linkKeys.length
      ? search.linkKeys.map((k) => garentaRow(search, findBranch(k) ?? null))
      : [garentaRow(search, null)];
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
    return el(
      'details',
      { class: 'card firm-status', open: true },
      el('summary', {}, t('firm.title', { count: search.keys.length })),
      el('ul', { 'aria-live': 'polite' }, rows, garenta, unsupported),
    );
  }

  function allOffers(): ResultOffer[] {
    return [...state.results.entries()].flatMap(([key, s]) => (s.status === 'ok' ? s.offers.map((o) => ({ ...o, branchKey: key })) : []));
  }

  // ---- Filters --------------------------------------------------------------------------------

  function checkboxGroup<T extends string>(id: string, legend: string, values: readonly T[], selected: Set<T>, label: (v: T) => string): HTMLElement | null {
    if (values.length < 2) return null;
    return el(
      'fieldset',
      { class: 'filter-group' },
      el('legend', {}, legend),
      values.map((v) => {
        const box = el('input', { type: 'checkbox', id: `${id}-${v.replace(/[^a-z0-9-]/gi, '_')}`, checked: selected.has(v) });
        box.addEventListener('change', () => {
          if (box.checked) selected.add(v);
          else selected.delete(v);
          renderResults();
        });
        return el('label', { class: 'check' }, box, el('span', {}, label(v)));
      }),
    );
  }

  function limitFilter(id: string, label: string, values: number[], current: number | null, valueLabel: (v: number) => string, set: (v: number | null) => void): HTMLElement {
    const select = el(
      'select',
      { id },
      el('option', { value: '', selected: current === null }, t('filter.any')),
      values.map((v) => el('option', { value: String(v), selected: v === current }, valueLabel(v))),
    );
    select.addEventListener('change', () => {
      set(select.value ? Number(select.value) : null);
      renderResults();
    });
    return el('label', { class: 'field' }, el('span', {}, label), select);
  }

  function priceFilter(highest: number): HTMLElement {
    const f = state.filters;
    const step = 100;
    const top = Math.ceil(highest / step) * step;
    const range = el('input', { type: 'range', id: 'max-price', min: 0, max: top, step, value: String(f.maxPrice ?? top) });
    const shown = el('output', { for: 'max-price' }, f.maxPrice === null ? t('filter.any') : money(f.maxPrice));
    range.addEventListener('input', () => {
      const v = Number(range.value);
      shown.textContent = v >= top ? t('filter.any') : money(v);
    });
    range.addEventListener('change', () => {
      const v = Number(range.value);
      f.maxPrice = v >= top ? null : v;
      renderResults();
    });
    return el('div', { class: 'field' }, el('label', { for: 'max-price' }, t('filter.maxPrice')), range, shown);
  }

  function setGear(gear: FilterState['gear']): void {
    state.gear = gear;
    state.filters.gear = gear;
    const formSelect = document.getElementById('search-gear') as HTMLSelectElement | null;
    if (formSelect) formSelect.value = gear;
    if (state.searched) renderResults();
  }

  function filtersPanel(offers: ResultOffer[], search: Search): HTMLElement {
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
    const gears = GEAR_ORDER.filter((g) => available.gears.includes(g) || g === f.gear);
    const gear = el(
      'fieldset',
      { class: 'filter-group' },
      el('legend', {}, t('filter.gear')),
      (['all', ...gears] as const).map((g) => {
        const radio = el('input', { type: 'radio', name: 'gear', id: `gear-${g}`, checked: f.gear === g });
        radio.addEventListener('change', () => setGear(g));
        return el('label', { class: 'check' }, radio, el('span', {}, g === 'all' ? t('filter.all') : t(`gear.${g}`)));
      }),
    );
    const reset = el('button', { type: 'button', class: 'link-button', id: 'filters-reset' }, t('filter.reset'));
    reset.addEventListener('click', () => {
      state.filters = { ...emptyFilters(), sort: f.sort, driverAge: state.driverAge, licenseYears: state.licenseYears, gear: state.gear };
      renderResults();
    });
    const branchLabel = (key: string) => {
      const b = findBranch(key);
      return b ? `${firmLabel(b.firm)} · ${b.name}` : key;
    };
    return el(
      'details',
      { class: 'card filters', open: window.matchMedia('(min-width: 900px)').matches },
      el('summary', {}, t('filter.title')),
      gear,
      el('label', { class: 'field' }, el('span', {}, t('filter.sort')), sort),
      priceFilter(available.highestPrice),
      limitFilter('max-deposit', t('filter.maxDeposit'), DEPOSIT_LIMITS, f.maxDeposit, (v) => t('filter.upTo', { value: money(v) }), (v) => (f.maxDeposit = v)),
      limitFilter('min-km', t('filter.minKm'), KM_PER_DAY, f.minKmPerDay, (v) => t('filter.kmAtLeast', { km: v }), (v) => (f.minKmPerDay = v)),
      checkboxGroup('segment', t('filter.segment'), SEGMENTS.filter((x) => available.segments.includes(x)), f.segments, (v) => t(`segment.${v}`)),
      checkboxGroup('fuel', t('filter.fuel'), FUEL_ORDER.filter((x) => available.fuels.includes(x)), f.fuels, (v) => t(`fuel.${v}`)),
      checkboxGroup('firm', t('filter.firm'), FIRMS.map((x) => x.id).filter((x) => available.firms.includes(x)), f.firms, firmName),
      checkboxGroup('branch', t('filter.branch'), search.keys.filter((k) => available.branches.includes(k)), f.branches, branchLabel),
      el('p', { class: 'hint' }, t('filter.unknownNote')),
      reset,
    );
  }

  // ---- Offers ---------------------------------------------------------------------------------

  function term(label: string, value: string | null): HTMLElement {
    return el('div', { class: 'term' }, el('dt', {}, label), el('dd', {}, value ?? t('offer.notShown')));
  }

  function extraPrice(e: Extra, currency: string): string {
    const price = money(e.price, currency);
    return e.perDay !== null && e.perDay !== e.price ? t('offer.extraPrice', { price, perDay: money(e.perDay, currency) }) : price;
  }

  /** Cover is listed by name with what it covers; a single driver fee needs only its price. */
  function extraTerm(label: string, list: Extra[], currency: string, withNames: boolean): HTMLElement | null {
    if (!list.length) return null;
    return el(
      'div',
      { class: 'term' },
      el('dt', {}, label),
      el(
        'dd',
        {},
        el(
          'ul',
          { class: 'extras' },
          list.map((e) =>
            el(
              'li',
              {},
              withNames || list.length > 1 ? `${e.name}: ${extraPrice(e, currency)}` : extraPrice(e, currency),
              withNames && e.description ? el('span', { class: 'extra-desc' }, e.description) : null,
            ),
          ),
        ),
      ),
    );
  }

  function extrasTerms(o: ResultOffer): (HTMLElement | null)[] {
    const extras = o.extras ?? [];
    if (!extras.length) return [term(`${t('offer.extraCover')} · ${t('offer.additionalDriver')}`, null)];
    const of = (kind: Extra['kind']) => extras.filter((e) => e.kind === kind);
    return [
      extraTerm(t('offer.additionalDriver'), of('additionalDriver'), o.currency, false),
      extraTerm(t('offer.youngDriver'), of('youngDriver'), o.currency, false),
      extraTerm(t('offer.extraCover'), of('insurance'), o.currency, true),
    ];
  }

  function offerCard(o: ResultOffer): HTMLElement {
    const driver = o.extras?.find((e) => e.kind === 'additionalDriver');
    const saving = savingPercent(o);
    const branch = findBranch(o.branchKey);
    const mileage = o.mileage
      ? t(o.mileage.per === 'day' ? 'offer.mileageDay' : 'offer.mileageRental', { km: o.mileage.km.toLocaleString(state.language) })
      : null;
    const extraKm = o.extraKmPrice !== null ? t('offer.extraKmValue', { price: money(o.extraKmPrice, o.currency) }) : null;
    const segmentLabel = t(`segment.${segmentOf(o.carClass, o.model)}`);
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
        el('p', { class: 'offer-firm' }, el('span', { lang: 'en' }, firmName(o.firm)), branch ? el('span', { class: 'offer-branch' }, ` · ${branch.name}`) : null),
        el('h3', { class: 'offer-model' }, o.model),
        el(
          'ul',
          { class: 'chips' },
          el('li', {}, segmentLabel),
          o.carClass && fold(o.carClass) !== fold(segmentLabel) ? el('li', { class: 'chip-raw' }, o.carClass) : null,
          el('li', {}, t(`gear.${o.gear}`)),
          el('li', {}, t(`fuel.${o.fuel}`)),
        ),
        el(
          'ul',
          { class: 'facts' },
          el('li', {}, `${t('offer.mileage')}: ${mileage ?? t('offer.notShown')}`),
          extraKm ? el('li', {}, extraKm) : null,
          driver ? el('li', {}, t('offer.additionalDriverShort', { price: money(driver.price, o.currency) })) : null,
          el('li', {}, `${t('offer.deposit')}: ${o.deposit !== null ? money(o.deposit, o.currency) : t('offer.notShown')}`),
          o.minDriverAge !== null ? el('li', {}, t('offer.minAgeShort', { age: o.minDriverAge })) : null,
          o.minLicenseYears !== null ? el('li', {}, t('offer.licenseShort', { years: o.minLicenseYears })) : null,
        ),
      ),
      el(
        'div',
        { class: 'offer-price' },
        el('span', { class: 'price-label' }, t('offer.total')),
        el('strong', { class: 'price' }, money(o.totalPrice, o.currency)),
        state.searched ? el('span', { class: 'per-day' }, t('offer.perDay', { price: money(Math.round(o.totalPrice / state.searched.days), o.currency), days: state.searched.days })) : null,
        o.quotedPrice ? el('span', { class: 'per-day' }, t('offer.quotedPrice', { price: money(o.quotedPrice.amount, o.quotedPrice.currency) })) : null,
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
          ...extrasTerms(o),
        ),
        o.extras?.length ? el('p', { class: 'hint' }, t('offer.extrasNote')) : null,
        o.urlNeedsNewSearch ? el('p', { class: 'hint' }, t('offer.newSearchNote')) : null,
      ),
    );
  }

  function resultsSection(search: Search): HTMLElement {
    const offers = allOffers();
    const shown = applyFilters(offers, state.filters, search.days);
    const list = offers.length
      ? shown.length
        ? shown.map(offerCard)
        : [el('p', { class: 'empty' }, t('results.empty'))]
      : [el('p', { class: 'empty' }, search.keys.length ? t('results.none') : t('results.linkOnly'))];
    return el(
      'section',
      { class: 'results' },
      offers.length ? filtersPanel(offers, search) : null,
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

const QUERY_ERRORS = ['bad-format', 'dropoff-before-pickup', 'pickup-in-past', 'too-long', 'unknown-branch'];

const REASONS: Record<string, true> = Object.fromEntries(
  ['bot-wall', 'timeout', 'unreachable', 'page-changed', 'form-changed'].map((r) => [`firm.reason.${r}`, true]),
);
