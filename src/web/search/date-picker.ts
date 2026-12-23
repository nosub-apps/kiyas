import { el } from '../dom';
import type { Language } from '../i18n/i18n';
import { addDays, addMonths, formatDate, longDate, monthGrid, monthStart, monthTitle, weekdayNames, weekStart } from './calendar';

export interface DatePickerOptions {
  id: string;
  label: string;
  value: string;
  /** Earliest day that can be picked. */
  min: string;
  language: Language;
  texts: { previousMonth: string; nextMonth: string; choose: string };
  onChange: (value: string) => void;
}

export interface DatePicker {
  root: HTMLElement;
  setValue: (value: string) => void;
}

/**
 * The browser's own date field follows the operating system's language, not the page's,
 * so the calendar is drawn here and always speaks the language chosen on the site.
 */
export function datePicker(o: DatePickerOptions): DatePicker {
  let value = o.value;
  let shownMonth = monthStart(value);
  let focusDay = value;

  const trigger = el('button', {
    type: 'button',
    id: o.id,
    class: 'date-trigger',
    'aria-haspopup': 'dialog',
    'aria-expanded': 'false',
    'data-value': value,
  });
  const title = el('span', { class: 'calendar-title', 'aria-live': 'polite' });
  const previous = el('button', { type: 'button', class: 'calendar-nav', 'aria-label': o.texts.previousMonth }, '‹');
  const next = el('button', { type: 'button', class: 'calendar-nav', 'aria-label': o.texts.nextMonth }, '›');
  const grid = el('div', { class: 'calendar-grid', role: 'grid' });
  const popup = el(
    'div',
    { class: 'calendar', role: 'dialog', 'aria-label': `${o.label}: ${o.texts.choose}`, hidden: true },
    el('div', { class: 'calendar-head' }, previous, title, next),
    grid,
  );
  const root = el('div', { class: 'date-picker' }, trigger, popup);

  function showValue(): void {
    const shown = formatDate(value, o.language);
    trigger.textContent = shown;
    // Speech users say what they see, so the spoken name starts with the visible date.
    trigger.setAttribute('aria-label', `${shown}, ${o.label}: ${longDate(value, o.language)}`);
    trigger.dataset.value = value;
  }

  function drawMonth(focus: boolean): void {
    title.textContent = monthTitle(shownMonth, o.language);
    previous.disabled = shownMonth <= monthStart(o.min);
    const days = monthGrid(shownMonth, weekStart(o.language));
    const head = weekdayNames(o.language).map((n) => el('span', { class: 'calendar-weekday', role: 'columnheader' }, n));
    const rows: HTMLElement[] = [];
    for (let w = 0; w < 6; w++) {
      const cells = days.slice(w * 7, w * 7 + 7).map((d) => {
        const disabled = d.date < o.min;
        const button = el(
          'button',
          {
            type: 'button',
            class: ['calendar-day', d.inMonth ? '' : 'outside', d.date === value ? 'selected' : ''].filter(Boolean).join(' '),
            'data-date': d.date,
            'aria-label': longDate(d.date, o.language),
            'aria-pressed': d.date === value ? 'true' : 'false',
            tabindex: d.date === focusDay ? '0' : '-1',
            disabled,
          },
          String(Number(d.date.slice(8))),
        );
        button.addEventListener('click', () => choose(d.date));
        return el('span', { role: 'gridcell' }, button);
      });
      rows.push(el('div', { class: 'calendar-row', role: 'row' }, cells));
    }
    grid.replaceChildren(el('div', { class: 'calendar-row', role: 'row' }, head), ...rows);
    if (focus) grid.querySelector<HTMLButtonElement>(`[data-date="${focusDay}"]`)?.focus();
  }

  function open(show: boolean): void {
    popup.hidden = !show;
    trigger.setAttribute('aria-expanded', String(show));
    if (show) {
      focusDay = value;
      shownMonth = monthStart(value);
      drawMonth(true);
      document.addEventListener('pointerdown', outside, true);
    } else {
      document.removeEventListener('pointerdown', outside, true);
    }
  }

  function outside(e: Event): void {
    if (!root.contains(e.target as Node)) open(false);
  }

  function choose(date: string): void {
    value = date;
    showValue();
    open(false);
    trigger.focus();
    o.onChange(date);
  }

  function moveFocus(days: number): void {
    const target = addDays(focusDay, days);
    if (target < o.min) return;
    focusDay = target;
    shownMonth = monthStart(target);
    drawMonth(true);
  }

  trigger.addEventListener('click', () => open(popup.hasAttribute('hidden')));
  previous.addEventListener('click', () => {
    shownMonth = addMonths(shownMonth, -1);
    drawMonth(false);
  });
  next.addEventListener('click', () => {
    shownMonth = addMonths(shownMonth, 1);
    drawMonth(false);
  });
  popup.addEventListener('keydown', (e) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in moves && (e.target as HTMLElement).classList.contains('calendar-day')) {
      e.preventDefault();
      moveFocus(moves[e.key]);
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      shownMonth = addMonths(shownMonth, e.key === 'PageUp' ? -1 : 1);
      drawMonth(false);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      open(false);
      trigger.focus();
    }
  });

  showValue();
  return {
    root,
    setValue(v: string) {
      value = v;
      showValue();
    },
  };
}
