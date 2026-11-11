'use client';

import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '@/lib/class-names';
import {
  compareDays,
  formatDayLabel,
  formatTimeLabel,
  isSameDay,
  monthGrid,
  parseIsoDate,
  shiftMonth,
  timeSlots,
  toIsoDate,
  type CalendarDay,
} from '@/lib/calendar';
import { formatPeriod } from '@/lib/format';
import { useDictionary, useLocale } from '@/components/i18n/locale-provider';
import { Button } from './button';
import { useDismiss } from './use-dismiss';

type TriggerLook = {
  id?: string;
  invalid?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
};

function usePopover() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, rootRef);
  return { open, setOpen, close, rootRef };
}

function TriggerButton({
  look,
  open,
  onClick,
  children,
  className,
}: {
  look: TriggerLook;
  open: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      id={look.id}
      aria-describedby={look['aria-describedby']}
      aria-expanded={open}
      aria-haspopup="dialog"
      onClick={onClick}
      className={cx(
        'flex h-11 w-full items-center gap-2 rounded-sm border bg-surface px-3 text-start text-lg sm:h-9 sm:text-base',
        'hover:border-text-3 focus-visible:border-accent focus-visible:shadow-[0_0_0_3px_var(--ring)]',
        look.invalid ? 'border-danger' : 'border-border-strong',
        open && 'border-accent shadow-[0_0_0_3px_var(--ring)]',
        className,
      )}
    >
      <Calendar size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-text-3" />
      {children}
    </button>
  );
}

const POPOVER_CLASSES =
  'absolute top-[calc(100%+6px)] start-0 z-30 rounded-lg border border-border bg-surface p-3 shadow-2';

function MonthNav({
  label,
  onPrevious,
  onNext,
}: {
  label: ReactNode;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const text = useDictionary().ui;
  return (
    <div className="mb-2 flex items-center justify-between">
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        icon={ChevronLeft}
        aria-label={text.previousMonth}
        onClick={onPrevious}
        className="icon-flip"
      />
      <span className="text-sm font-semibold">{label}</span>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        icon={ChevronRight}
        aria-label={text.nextMonth}
        onClick={onNext}
        className="icon-flip"
      />
    </div>
  );
}

type CalendarPanelProps = {
  selected: CalendarDay | null;
  today: CalendarDay;
  min?: CalendarDay;
  onSelect: (day: CalendarDay) => void;
};

function CalendarPanel({ selected, today, min, onSelect }: CalendarPanelProps) {
  const start = selected ?? today;
  const [view, setView] = useState({ year: start.year, month: start.month });
  const days = monthGrid(view.year, view.month);
  const text = useDictionary().ui;
  const locale = useLocale();

  return (
    <div>
      <MonthNav
        label={formatPeriod(`${view.year}-${String(view.month).padStart(2, '0')}`, locale)}
        onPrevious={() => setView(shiftMonth(view.year, view.month, -1))}
        onNext={() => setView(shiftMonth(view.year, view.month, 1))}
      />
      <div className="grid grid-cols-[repeat(7,36px)] gap-0.5" role="grid">
        {text.weekdays.map((weekday) => (
          <span
            key={weekday}
            className="grid h-9 place-items-center text-xs font-medium text-text-3"
          >
            {weekday}
          </span>
        ))}
        {days.map((day) => {
          const disabled = min !== undefined && compareDays(day, min) < 0;
          const isSelected = isSameDay(day, selected);
          return (
            <button
              key={toIsoDate(day)}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onSelect(day)}
              className={cx(
                'grid h-9 place-items-center rounded-sm text-sm tabular-nums',
                isSelected ? 'bg-accent font-semibold text-on-accent' : 'hover:bg-surface-2',
                !isSelected && !day.inMonth && 'text-text-3',
                !isSelected &&
                  isSameDay(day, today) &&
                  'font-semibold shadow-[inset_0_0_0_1px_var(--border-strong)]',
                disabled && 'text-text-3 line-through opacity-50 hover:bg-transparent',
              )}
            >
              {day.day}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-text-3">{text.weekStarts}</p>
    </div>
  );
}

type DatePickerProps = TriggerLook & {
  name: string;
  today: CalendarDay;
  defaultValue?: string;
  min?: CalendarDay;
  placeholder?: string;
};

export function DatePicker({
  name,
  today,
  defaultValue = '',
  min,
  placeholder,
  ...look
}: DatePickerProps) {
  const text = useDictionary().ui;
  const { open, setOpen, close, rootRef } = usePopover();
  const [value, setValue] = useState(defaultValue);
  const selected = parseIsoDate(value);

  return (
    <div ref={rootRef} className="relative">
      <TriggerButton look={look} open={open} onClick={() => setOpen(!open)}>
        <span className={selected ? 'text-text' : 'text-text-3'}>
          {selected ? formatDayLabel(selected, text.monthsShort) : (placeholder ?? text.chooseDate)}
        </span>
      </TriggerButton>
      <input type="hidden" name={name} value={value} />
      {open && (
        <div role="dialog" aria-label={text.chooseDate} className={POPOVER_CLASSES}>
          <CalendarPanel
            selected={selected}
            today={today}
            min={min}
            onSelect={(day) => {
              setValue(toIsoDate(day));
              close();
            }}
          />
        </div>
      )}
    </div>
  );
}

type DateTimePickerProps = TriggerLook & {
  name: string;
  today: CalendarDay;
  defaultValue?: string;
  min?: CalendarDay;
  stepMinutes?: number;
  placeholder?: string;
};

const DEFAULT_STEP_MINUTES = 30;
const ISO_DATE_LENGTH = 'YYYY-MM-DD'.length;
const ISO_DATE_TIME_LENGTH = 'YYYY-MM-DDTHH:mm'.length;

export function DateTimePicker({
  name,
  today,
  defaultValue = '',
  min,
  stepMinutes = DEFAULT_STEP_MINUTES,
  placeholder,
  ...look
}: DateTimePickerProps) {
  const text = useDictionary().ui;
  const { open, setOpen, close, rootRef } = usePopover();
  const [date, setDate] = useState(defaultValue.slice(0, ISO_DATE_LENGTH));
  const [time, setTime] = useState(defaultValue.slice(ISO_DATE_LENGTH + 1, ISO_DATE_TIME_LENGTH));
  const selected = parseIsoDate(date);
  const slots = timeSlots(stepMinutes);
  const shownSlots = time && !slots.includes(time) ? [...slots, time].sort() : slots;
  const value = selected && time ? `${date}T${time}` : '';

  return (
    <div ref={rootRef} className="relative">
      <TriggerButton look={look} open={open} onClick={() => setOpen(!open)}>
        <span className={value ? 'text-text' : 'text-text-3'}>
          {selected && time
            ? `${formatDayLabel(selected, text.monthsShort)}, ${formatTimeLabel(time, text)}`
            : (placeholder ?? text.chooseDateTime)}
        </span>
      </TriggerButton>
      <input type="hidden" name={name} value={value} />
      {open && (
        <div
          role="dialog"
          aria-label={text.chooseDateTime}
          className={cx(POPOVER_CLASSES, 'flex gap-4')}
        >
          <CalendarPanel
            selected={selected}
            today={today}
            min={min}
            onSelect={(day) => setDate(toIsoDate(day))}
          />
          <div className="w-28 border-s border-border ps-3">
            <p className="mb-2 text-xs font-medium text-text-3">{text.time}</p>
            <div className="flex max-h-[252px] flex-col gap-0.5 overflow-y-auto">
              {shownSlots.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={slot === time}
                  onClick={() => {
                    setTime(slot);
                    close();
                  }}
                  className={cx(
                    'h-8 shrink-0 rounded-sm px-2.5 text-start text-sm tabular-nums',
                    slot === time
                      ? 'bg-accent-subtle font-semibold text-accent-text'
                      : 'hover:bg-surface-2',
                  )}
                >
                  {formatTimeLabel(slot, text)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type MonthPickerProps = TriggerLook & {
  value: string;
  current: string;
  name?: string;
  onSelect?: (period: string) => void;
};

export function MonthPicker({ value, current, name, onSelect, ...look }: MonthPickerProps) {
  const { open, setOpen, close, rootRef } = usePopover();
  const [selected, setSelected] = useState(value);
  const [year, setYear] = useState(Number(value.slice(0, 4)));
  const text = useDictionary().ui;
  const locale = useLocale();

  function choose(month: number) {
    const period = `${year}-${String(month).padStart(2, '0')}`;
    setSelected(period);
    close();
    onSelect?.(period);
  }

  return (
    <div ref={rootRef} className="relative inline-block">
      <TriggerButton
        look={look}
        open={open}
        onClick={() => setOpen(!open)}
        className="w-auto min-w-50"
      >
        <span className="flex-1">{formatPeriod(selected, locale)}</span>
        <span className="font-mono text-[12.5px] text-text-3">{selected}</span>
      </TriggerButton>
      {name && <input type="hidden" name={name} value={selected} />}
      {open && (
        <div role="dialog" aria-label={text.chooseMonth} className={cx(POPOVER_CLASSES, 'w-60')}>
          <MonthNav
            label={year}
            onPrevious={() => setYear(year - 1)}
            onNext={() => setYear(year + 1)}
          />
          <div className="grid grid-cols-3 gap-1">
            {text.monthsShort.map((label, index) => {
              const period = `${year}-${String(index + 1).padStart(2, '0')}`;
              const isSelected = period === selected;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => choose(index + 1)}
                  className={cx(
                    'h-10 rounded-sm text-sm',
                    isSelected ? 'bg-accent font-semibold text-on-accent' : 'hover:bg-surface-2',
                    !isSelected &&
                      period === current &&
                      'shadow-[inset_0_0_0_1px_var(--border-strong)]',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
