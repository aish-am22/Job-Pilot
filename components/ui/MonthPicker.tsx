"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";

const MONTHS = [
  { short: "Jan", full: "January" },
  { short: "Feb", full: "February" },
  { short: "Mar", full: "March" },
  { short: "Apr", full: "April" },
  { short: "May", full: "May" },
  { short: "Jun", full: "June" },
  { short: "Jul", full: "July" },
  { short: "Aug", full: "August" },
  { short: "Sep", full: "September" },
  { short: "Oct", full: "October" },
  { short: "Nov", full: "November" },
  { short: "Dec", full: "December" },
];

type MonthPickerProps = {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  ariaLabelledBy: string;
  disabled?: boolean;
};

function parseMonth(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : null;
}

function formatMonth(value: string): string {
  const parsed = parseMonth(value);
  return parsed ? `${MONTHS[parsed.month - 1].full} ${parsed.year}` : "Choose month";
}

export function MonthPicker({ id, name, value, onChange, ariaLabelledBy, disabled = false }: MonthPickerProps) {
  const pickerId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => parseMonth(value)?.year ?? new Date().getFullYear());
  const selectedMonth = parseMonth(value);

  useEffect(() => {
    if (!isOpen) return;

    const closeFromOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeFromOutside);
    return () => document.removeEventListener("pointerdown", closeFromOutside);
  }, [isOpen]);

  function closeAndFocusTrigger() {
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape" || !isOpen) return;
    event.preventDefault();
    closeAndFocusTrigger();
  }

  function selectMonth(month: number) {
    onChange(`${viewYear}-${String(month).padStart(2, "0")}`);
    closeAndFocusTrigger();
  }

  function openPicker() {
    if (disabled) return;
    const parsed = parseMonth(value);
    setViewYear(parsed?.year ?? new Date().getFullYear());
    setIsOpen((open) => !open);
  }

  return (
    <div className={`month-picker${isOpen ? " is-open" : ""}${disabled ? " is-disabled" : ""}`} ref={rootRef} onBlur={handleBlur} onKeyDown={handleKeyDown}>
      <input disabled={disabled} name={name} type="hidden" value={value} />
      <button
        aria-controls={pickerId}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-labelledby={ariaLabelledBy}
        className="profile-input month-picker-trigger"
        disabled={disabled}
        id={id}
        onClick={openPicker}
        ref={triggerRef}
        type="button"
      >
        <span className={`month-picker-value${value ? "" : " is-placeholder"}`}>{formatMonth(value)}</span>
        <svg className="month-picker-icon" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
          <path d="M7.5 3.5v3M16.5 3.5v3M3.5 9.5h17" />
        </svg>
      </button>
      <div
        aria-labelledby={ariaLabelledBy}
        className="month-picker-popover"
        hidden={!isOpen}
        id={pickerId}
        role="dialog"
      >
        <div className="month-picker-heading">
          <button aria-label="Previous year" className="month-picker-year-button" onClick={() => setViewYear((year) => year - 1)} type="button">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7" /></svg>
          </button>
          <span aria-live="polite">{viewYear}</span>
          <button aria-label="Next year" className="month-picker-year-button" onClick={() => setViewYear((year) => year + 1)} type="button">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5 7 7-7 7" /></svg>
          </button>
        </div>
        <div className="month-picker-grid" aria-label={`Months in ${viewYear}`} role="group">
          {MONTHS.map((month, index) => {
            const isSelected = selectedMonth?.year === viewYear && selectedMonth.month === index + 1;
            return (
              <button
                aria-label={`${month.full} ${viewYear}`}
                aria-pressed={isSelected}
                className={`month-picker-month${isSelected ? " is-selected" : ""}`}
                key={month.short}
                onClick={() => selectMonth(index + 1)}
                type="button"
              >
                {month.short}
              </button>
            );
          })}
        </div>
        <div className="month-picker-footer">
          <button className="month-picker-footer-action" disabled={!value} onClick={() => { onChange(""); closeAndFocusTrigger(); }} type="button">Clear</button>
          <button
            className="month-picker-footer-action"
            onClick={() => {
              const now = new Date();
              setViewYear(now.getFullYear());
              onChange(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
              closeAndFocusTrigger();
            }}
            type="button"
          >
            This month
          </button>
        </div>
      </div>
    </div>
  );
}
