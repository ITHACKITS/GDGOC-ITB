"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ThemedSelect } from "./ThemedSelect";

export interface ThemedDatePickerProps {
  id?: string;
  value: string;
  onChange: (isoDate: string) => void;
  ariaLabel?: string;
  max?: string;
  min?: string;
  lang?: "en" | "id";
  className?: string;
  placeholder?: string;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const SHORT_MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const WEEKDAYS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const WEEKDAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] as const;

function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function toIsoDate(year: number, month0: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(month0 + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso: string, lang: "en" | "id"): string {
  const parts = parseIsoParts(iso);
  if (!parts) return "";
  const shortMonth = (lang === "id" ? SHORT_MONTHS_ID : SHORT_MONTHS_EN)[parts.month];
  return `${parts.day} ${shortMonth} ${parts.year}`;
}

function CalendarIcon() {
  return (
    <svg
      width={15}
      height={15}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
      <path d="M6.5 2.75v3M13.5 2.75v3M3 8.5h14" />
    </svg>
  );
}

export function ThemedDatePicker({
  id,
  value,
  onChange,
  ariaLabel,
  max,
  min,
  lang = "en",
  className,
  placeholder,
}: ThemedDatePickerProps) {
  const reactId = useId();
  const reducedMotion = useReducedMotion();
  const popoverId = `${id ?? `themed-date-${reactId}`}-popover`;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const parsedValue = useMemo(() => parseIsoParts(value), [value]);
  const parsedToday = useMemo(
    () => parseIsoParts(todayIso) ?? { year: 2026, month: 7, day: 28 },
    [todayIso],
  );

  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<"down" | "up">("down");
  const [alignRight, setAlignRight] = useState(false);
  const [viewYear, setViewYear] = useState<number>(parsedValue?.year ?? parsedToday.year);
  const [viewMonth, setViewMonth] = useState<number>(parsedValue?.month ?? parsedToday.month);

  useEffect(() => {
    if (parsedValue) {
      setViewYear(parsedValue.year);
      setViewMonth(parsedValue.month);
    }
  }, [parsedValue?.year, parsedValue?.month]);

  const computePopoverPosition = useCallback(() => {
    if (typeof window === "undefined") return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estimatedHeight = 328;
    const fitsBelow = rect.bottom + estimatedHeight <= window.innerHeight - 16;
    const hasMoreAbove = rect.top > window.innerHeight - rect.bottom;
    setPlacement(!fitsBelow && hasMoreAbove ? "up" : "down");
    setAlignRight(rect.left + 284 > window.innerWidth - 16);
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!open) return;
    computePopoverPosition();
  }, [open, computePopoverPosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", computePopoverPosition);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", computePopoverPosition);
    };
  }, [open, computePopoverPosition]);

  const minYear = useMemo(() => {
    const p = min ? parseIsoParts(min) : null;
    return p ? p.year : 1970;
  }, [min]);

  const maxYear = useMemo(() => {
    const p = max ? parseIsoParts(max) : null;
    return p ? p.year : parsedToday.year + 5;
  }, [max, parsedToday.year]);

  const monthNames = lang === "id" ? MONTHS_ID : MONTHS_EN;
  const weekdays = lang === "id" ? WEEKDAYS_ID : WEEKDAYS_EN;

  const monthOptions = useMemo(
    () =>
      monthNames.map((m, idx) => ({
        value: String(idx),
        label: m,
      })),
    [monthNames],
  );

  const yearOptions = useMemo(() => {
    const list: Array<{ value: string; label: string }> = [];
    for (let y = maxYear; y >= minYear; y--) {
      list.push({ value: String(y), label: String(y) });
    }
    return list;
  }, [maxYear, minYear]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const prevMonthDays = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();

    const cells: Array<{
      iso: string;
      day: number;
      inCurrentMonth: boolean;
      disabled: boolean;
    }> = [];

    const isDateDisabled = (iso: string) => {
      if (min && iso < min) return true;
      if (max && iso > max) return true;
      return false;
    };

    // Leading days from previous month
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
    for (let i = firstWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const iso = toIsoDate(prevYear, prevMonth, d);
      cells.push({
        iso,
        day: d,
        inCurrentMonth: false,
        disabled: isDateDisabled(iso),
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(viewYear, viewMonth, d);
      cells.push({
        iso,
        day: d,
        inCurrentMonth: true,
        disabled: isDateDisabled(iso),
      });
    }

    // Trailing days to complete 42 cells (6 rows)
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
    let nextDay = 1;
    while (cells.length < 42) {
      const iso = toIsoDate(nextYear, nextMonth, nextDay);
      cells.push({
        iso,
        day: nextDay,
        inCurrentMonth: false,
        disabled: isDateDisabled(iso),
      });
      nextDay++;
    }

    return cells;
  }, [max, min, viewMonth, viewYear]);

  const stepMonth = (delta: -1 | 1) => {
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    } else if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    }
    if (nextY < minYear || nextY > maxYear) return;
    setViewMonth(nextM);
    setViewYear(nextY);
  };

  const displayLabel = formatDisplayDate(value, lang);
  const fallbackPlaceholder =
    placeholder ?? (lang === "id" ? "Pilih tanggal" : "Select date");

  return (
    <div
      ref={rootRef}
      className={`ws-date-picker${open ? " ws-date-picker--open" : ""}${
        className ? ` ${className}` : ""
      }`}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={ariaLabel}
        className="ws-date-picker__trigger"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span
          className={
            displayLabel
              ? "ws-date-picker__value"
              : "ws-date-picker__value ws-date-picker__value--placeholder"
          }
        >
          {displayLabel || fallbackPlaceholder}
        </span>
        <span className="ws-date-picker__icon" aria-hidden="true">
          <CalendarIcon />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="themed-date-popover"
            id={popoverId}
            role="dialog"
            aria-label={ariaLabel ?? fallbackPlaceholder}
            className="ws-date-picker__popover"
            data-placement={placement}
            data-align={alignRight ? "right" : "left"}
            style={{
              transformOrigin:
                placement === "up"
                  ? alignRight
                    ? "bottom right"
                    : "bottom left"
                  : alignRight
                    ? "top right"
                    : "top left",
            }}
            initial={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: placement === "up" ? 6 : -6, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: placement === "up" ? 4 : -4, scale: 0.97 }
            }
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
            }
          >
          <div className="ws-date-picker__header">
            <div className="ws-date-picker__selectors">
              <ThemedSelect
                variant="field"
                className="ws-date-picker__month-select"
                ariaLabel={lang === "id" ? "Bulan" : "Month"}
                value={String(viewMonth)}
                onChange={(val) => setViewMonth(Number(val))}
                options={monthOptions}
              />
              <ThemedSelect
                variant="field"
                className="ws-date-picker__year-select"
                ariaLabel={lang === "id" ? "Tahun" : "Year"}
                value={String(viewYear)}
                onChange={(val) => setViewYear(Number(val))}
                options={yearOptions}
              />
            </div>
            <div className="ws-date-picker__step-btns">
              <button
                type="button"
                className="ws-date-picker__step-btn"
                aria-label={lang === "id" ? "Bulan sebelumnya" : "Previous month"}
                onClick={() => stepMonth(-1)}
              >
                <svg
                  width={13}
                  height={13}
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12.5 5 7.5 10l5 5" />
                </svg>
              </button>
              <button
                type="button"
                className="ws-date-picker__step-btn"
                aria-label={lang === "id" ? "Bulan berikutnya" : "Next month"}
                onClick={() => stepMonth(1)}
              >
                <svg
                  width={13}
                  height={13}
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M7.5 5 12.5 10l-5 5" />
                </svg>
              </button>
            </div>
          </div>

          <div className="ws-date-picker__weekdays" aria-hidden="true">
            {weekdays.map((wd) => (
              <span key={wd} className="ws-date-picker__weekday">
                {wd}
              </span>
            ))}
          </div>

          <div className="ws-date-picker__grid" role="grid">
            {calendarCells.map((cell) => {
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.disabled}
                  aria-pressed={isSelected}
                  className={`ws-date-picker__day${
                    !cell.inCurrentMonth ? " ws-date-picker__day--outside" : ""
                  }${isSelected ? " ws-date-picker__day--selected" : ""}${
                    isToday && !isSelected ? " ws-date-picker__day--today" : ""
                  }`}
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="ws-date-picker__footer">
            <button
              type="button"
              className="ws-date-picker__foot-btn"
              disabled={Boolean((max && todayIso > max) || (min && todayIso < min))}
              onClick={() => {
                if ((max && todayIso > max) || (min && todayIso < min)) return;
                onChange(todayIso);
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              {lang === "id" ? "Hari ini" : "Today"}
            </button>
          </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
