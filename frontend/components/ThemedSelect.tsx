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

export interface ThemedSelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface ThemedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly ThemedSelectOption[];
  ariaLabel?: string;
  id?: string;
  disabled?: boolean;
  variant?: "field" | "pill";
  menuPlacement?: "auto" | "up" | "down";
  className?: string;
  dataTestId?: string;
  placeholder?: string;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function ChevronIcon() {
  return (
    <svg
      width={15}
      height={15}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5.5 7.75 10 12.25 14.5 7.75" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width={15}
      height={15}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 10.5 8.25 14.25 15.5 6.5" />
    </svg>
  );
}

export function ThemedSelect({
  value,
  onChange,
  options,
  ariaLabel,
  id,
  disabled = false,
  variant = "field",
  menuPlacement = "auto",
  className,
  dataTestId,
  placeholder = "Select an option",
}: ThemedSelectProps) {
  const reactId = useId();
  const reducedMotion = useReducedMotion();
  const listboxId = `${id ?? `themed-select-${reactId}`}-listbox`;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxRef = useRef<HTMLUListElement | null>(null);

  const [open, setOpen] = useState(false);
  const [resolvedPlacement, setResolvedPlacement] = useState<"up" | "down">(
    menuPlacement === "up" ? "up" : "down",
  );
  const [alignRight, setAlignRight] = useState(false);

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === value),
    [options, value],
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const findFirstEnabled = useCallback((): number => {
    return options.findIndex((opt) => !opt.disabled);
  }, [options]);

  const findLastEnabled = useCallback((): number => {
    for (let i = options.length - 1; i >= 0; i--) {
      if (!options[i].disabled) return i;
    }
    return -1;
  }, [options]);

  const findNextEnabled = useCallback(
    (from: number, delta: 1 | -1): number => {
      let idx = from + delta;
      while (idx >= 0 && idx < options.length) {
        if (!options[idx].disabled) return idx;
        idx += delta;
      }
      return from;
    },
    [options],
  );

  const [activeIndex, setActiveIndex] = useState<number>(() =>
    selectedIndex >= 0 && !options[selectedIndex]?.disabled
      ? selectedIndex
      : findFirstEnabled(),
  );

  const computeMenuPosition = useCallback(() => {
    if (typeof window === "undefined") return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const estimatedMenuHeight = Math.min(260, options.length * 40 + 16);
    if (menuPlacement === "up") {
      setResolvedPlacement("up");
    } else if (menuPlacement === "down") {
      setResolvedPlacement("down");
    } else {
      const fitsBelow = rect.bottom + estimatedMenuHeight <= window.innerHeight - 16;
      const hasMoreSpaceAbove = rect.top > window.innerHeight - rect.bottom;
      setResolvedPlacement(!fitsBelow && hasMoreSpaceAbove ? "up" : "down");
    }

    const estimatedMenuWidth = Math.max(rect.width, variant === "pill" ? 196 : 160);
    setAlignRight(rect.left + estimatedMenuWidth > window.innerWidth - 16);
  }, [menuPlacement, options.length, variant]);

  useIsomorphicLayoutEffect(() => {
    if (!open) return;
    computeMenuPosition();
  }, [open, computeMenuPosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleViewportChange = () => {
      computeMenuPosition();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", handleViewportChange);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", handleViewportChange);
    };
  }, [open, computeMenuPosition]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const listEl = listboxRef.current;
    const optionEl = listEl?.children[activeIndex] as HTMLElement | undefined;
    if (optionEl && typeof optionEl.scrollIntoView === "function") {
      optionEl.scrollIntoView({ block: "nearest" });
    }
  }, [open, activeIndex]);

  const openMenu = useCallback(
    (initialIdx?: number) => {
      if (disabled) return;
      const fallback =
        selectedIndex >= 0 && !options[selectedIndex]?.disabled
          ? selectedIndex
          : findFirstEnabled();
      setActiveIndex(initialIdx !== undefined && initialIdx >= 0 ? initialIdx : fallback);
      setOpen(true);
    },
    [disabled, findFirstEnabled, options, selectedIndex],
  );

  const closeMenu = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const selectIndex = useCallback(
    (idx: number) => {
      const opt = options[idx];
      if (!opt || opt.disabled) return;
      onChange(opt.value);
      closeMenu(true);
    },
    [closeMenu, onChange, options],
  );

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    switch (event.key) {
      case "ArrowDown": {
        event.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setActiveIndex((cur) =>
            cur < 0 ? findFirstEnabled() : findNextEnabled(cur, 1),
          );
        }
        break;
      }
      case "ArrowUp": {
        event.preventDefault();
        if (!open) {
          openMenu();
        } else {
          setActiveIndex((cur) =>
            cur < 0 ? findLastEnabled() : findNextEnabled(cur, -1),
          );
        }
        break;
      }
      case "Home": {
        event.preventDefault();
        const first = findFirstEnabled();
        if (!open) {
          openMenu(first);
        } else {
          setActiveIndex(first);
        }
        break;
      }
      case "End": {
        event.preventDefault();
        const last = findLastEnabled();
        if (!open) {
          openMenu(last);
        } else {
          setActiveIndex(last);
        }
        break;
      }
      case "Enter":
      case " ": {
        event.preventDefault();
        if (!open) {
          openMenu();
        } else if (activeIndex >= 0) {
          selectIndex(activeIndex);
        } else {
          closeMenu(true);
        }
        break;
      }
      case "Escape": {
        if (open) {
          event.preventDefault();
          closeMenu(true);
        }
        break;
      }
      case "Tab": {
        if (open) {
          setOpen(false);
        }
        break;
      }
      default:
        break;
    }
  };

  const optionId = (idx: number) => `${listboxId}-opt-${idx}`;
  const displayLabel = selectedOption ? selectedOption.label : placeholder;
  const rootClasses = [
    "pc-themed-select",
    variant === "pill" ? "pc-themed-select--pill" : "pc-themed-select--field",
    open ? "pc-themed-select--open" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={rootRef} className={rootClasses}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        disabled={disabled}
        className="pc-themed-select__trigger"
        data-testid={dataTestId}
        onClick={() => {
          if (open) {
            closeMenu(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        <span
          className={
            selectedOption
              ? "pc-themed-select__label"
              : "pc-themed-select__label pc-themed-select__label--placeholder"
          }
        >
          {displayLabel}
        </span>
        <span className="pc-themed-select__chevron" aria-hidden="true">
          <ChevronIcon />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            key="themed-select-menu"
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="pc-themed-select__menu"
            data-placement={resolvedPlacement}
            data-align={alignRight ? "right" : "left"}
            data-testid={dataTestId ? `${dataTestId}-menu` : undefined}
            style={{
              transformOrigin:
                resolvedPlacement === "up"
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
                : { opacity: 0, y: resolvedPlacement === "up" ? 6 : -6, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: resolvedPlacement === "up" ? 4 : -4, scale: 0.97 }
            }
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
            }
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <li
                  key={`${opt.value}-${idx}`}
                  id={optionId(idx)}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  data-selected={isSelected ? "true" : undefined}
                  data-active={isActive ? "true" : undefined}
                  className="pc-themed-select__option"
                  onMouseEnter={() => {
                    if (!opt.disabled) setActiveIndex(idx);
                  }}
                  onMouseDown={(event) => {
                    // Prevent blur before click selection fires
                    event.preventDefault();
                  }}
                  onClick={() => {
                    if (!opt.disabled) selectIndex(idx);
                  }}
                >
                  <span className="pc-themed-select__option-text">{opt.label}</span>
                  {isSelected && (
                    <span className="pc-themed-select__check" aria-hidden="true">
                      <CheckIcon />
                    </span>
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
