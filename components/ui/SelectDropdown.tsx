"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

export type SelectDropdownOption = {
  label: string;
  value: string;
};

type SelectDropdownProps = {
  id?: string;
  name?: string;
  value: string;
  options: SelectDropdownOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  className?: string;
};

export function SelectDropdown({
  id,
  name,
  value,
  options,
  onChange,
  ariaLabel,
  ariaLabelledBy,
  className = "",
}: SelectDropdownProps) {
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const typeaheadRef = useRef("");
  const typeaheadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const [activeIndex, setActiveIndex] = useState(Math.max(selectedIndex, 0));
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  useEffect(() => {
    if (!isOpen) return;

    const closeFromOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeFromOutside);
    return () => document.removeEventListener("pointerdown", closeFromOutside);
  }, [isOpen]);

  useEffect(() => () => {
    if (typeaheadTimerRef.current) clearTimeout(typeaheadTimerRef.current);
  }, []);

  function chooseOption(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!isOpen) {
      if (!["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) return;
      event.preventDefault();
      setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
      setIsOpen(true);
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => (current + direction + options.length) % options.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(0, options.length - 1));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      chooseOption(activeIndex);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
    } else if (event.key === "Tab") {
      setIsOpen(false);
    } else if (event.key.length === 1 && !event.altKey && !event.ctrlKey && !event.metaKey) {
      typeaheadRef.current += event.key.toLocaleLowerCase();
      if (typeaheadTimerRef.current) clearTimeout(typeaheadTimerRef.current);
      typeaheadTimerRef.current = setTimeout(() => { typeaheadRef.current = ""; }, 600);
      const matchIndex = options.findIndex((option) => option.label.toLocaleLowerCase().startsWith(typeaheadRef.current));
      if (matchIndex >= 0) setActiveIndex(matchIndex);
    }
  }

  return (
    <div className={`select-dropdown${isOpen ? " is-open" : ""} ${className}`.trim()} ref={rootRef}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        aria-activedescendant={isOpen && options[activeIndex] ? `${listboxId}-option-${activeIndex}` : undefined}
        aria-controls={listboxId}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className="select-dropdown-trigger"
        id={id}
        onClick={() => {
          if (isOpen) setIsOpen(false);
          else {
            setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
            setIsOpen(true);
          }
        }}
        onKeyDown={handleKeyDown}
        ref={triggerRef}
        role="combobox"
        type="button"
      >
        <span className="select-dropdown-value">{selectedOption?.label ?? "Select an option"}</span>
        <svg className="select-dropdown-chevron" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m7 10 5 5 5-5" />
        </svg>
      </button>
      <div
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className="select-dropdown-menu"
        hidden={!isOpen}
        id={listboxId}
        role="listbox"
      >
        {options.map((option, index) => (
          <div
            aria-selected={option.value === value}
            className={`select-dropdown-option${option.value === value ? " is-selected" : ""}${index === activeIndex ? " is-active" : ""}`}
            id={`${listboxId}-option-${index}`}
            key={option.value}
            onClick={() => chooseOption(index)}
            onPointerMove={() => setActiveIndex(index)}
            role="option"
          >
            {option.label}
            {option.value === value && (
              <span className="select-dropdown-check" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7" /></svg>
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
