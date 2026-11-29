"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { exerciseSuggestionsApi } from "@/utils/exerciseSuggestionsApi";

type ExerciseNameInputProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputClassName?: string;
  containerClassName?: string;
};

export function ExerciseNameInput({
  value,
  onChange,
  placeholder,
  inputClassName,
  containerClassName,
}: ExerciseNameInputProps) {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const normalizedValue = value.trim();
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let isActive = true;
    if (!normalizedValue) {
      setSuggestions([]);
      return () => {
        isActive = false;
      };
    }

    const handle = setTimeout(async () => {
      setIsLoading(true);
      try {
        const response = await exerciseSuggestionsApi.get(normalizedValue, 20);
        if (!isActive) return;
        const next = response?.suggestions ?? [];
        setSuggestions(next);
      } catch {
        if (!isActive) return;
        setSuggestions([]);
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }, 200);

    return () => {
      isActive = false;
      clearTimeout(handle);
    };
  }, [normalizedValue]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const hasSuggestions = suggestions.length > 0;
  const showDropdown = isOpen && (hasSuggestions || isLoading);
  const filteredSuggestions = useMemo(() => {
    if (!normalizedValue) return suggestions;
    const needle = normalizedValue.toLowerCase();
    return suggestions.filter((item) => item.toLowerCase().includes(needle));
  }, [normalizedValue, suggestions]);

  return (
    <div ref={containerRef} className={`relative ${containerClassName ?? ""}`}>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setTimeout(() => setIsOpen(false), 120)}
        placeholder={placeholder}
        className={inputClassName}
        autoComplete="off"
      />
      {showDropdown && (
        <div className="absolute z-[120] mt-2 w-full overflow-hidden rounded-2xl border border-border bg-surface-elevated shadow-lg shadow-black/40">
          {isLoading && (
            <div className="px-4 py-3 text-xs text-muted-foreground">Loading suggestions...</div>
          )}
          {!isLoading && filteredSuggestions.length === 0 && (
            <div className="px-4 py-3 text-xs text-muted-foreground">No matches yet.</div>
          )}
          {!isLoading &&
            filteredSuggestions.map((item) => (
              <button
                key={item}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(item);
                  setIsOpen(false);
                }}
                className="flex w-full items-center px-4 py-2 text-left text-sm text-foreground/90 hover:bg-muted/40"
              >
                {item}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
