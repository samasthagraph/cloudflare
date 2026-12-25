import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Check, Search } from "lucide-react";

export interface AuthorOption {
  id: string;
  value: string;
  label: string;
  sublabel?: string;
}

interface AuthorComboboxProps {
  authors?: Array<{
    id?: string;
    name?: string;
    nameMl?: string;
    role?: string;
  }>;
  defaultValue?: string;
  name?: string;
}

const FALLBACK_AUTHORS: AuthorOption[] = [
  { id: "fallback-editorial", value: "Samastha Graph Editorial", label: "Samastha Graph Editorial" },
  { id: "fallback-admin", value: "Admin", label: "Admin" },
  { id: "fallback-guest", value: "Guest Writer", label: "Guest Writer" },
];

export function AuthorCombobox({
  authors = [],
  defaultValue = "Samastha Graph Editorial",
  name = "author",
}: AuthorComboboxProps) {
  const [selectedAuthor, setSelectedAuthor] = useState<string>(defaultValue);
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = "author-combobox-listbox";

  // Sync if editingItem changes
  useEffect(() => {
    setSelectedAuthor(defaultValue || "Samastha Graph Editorial");
    setSearchQuery("");
    setIsOpen(false);
  }, [defaultValue]);

  const options: AuthorOption[] = useMemo(() => {
    const list: AuthorOption[] = [];
    const seen = new Set<string>();

    for (const a of authors) {
      const value = (a.nameMl || a.name || "").trim();
      if (!value || seen.has(value)) continue;
      seen.add(value);
      list.push({
        id: a.id || value,
        value,
        label: value,
        sublabel: a.name && a.name !== value ? `${a.name}${a.role ? ` (${a.role})` : ""}` : a.role || undefined,
      });
    }

    for (const fb of FALLBACK_AUTHORS) {
      if (!seen.has(fb.value)) {
        seen.add(fb.value);
        list.push(fb);
      }
    }

    return list;
  }, [authors]);

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
    );
  }, [options, searchQuery]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchQuery, isOpen]);

  // Close on outside click without altering selectedAuthor
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectOption = (value: string) => {
    setSelectedAuthor(value);
    setSearchQuery("");
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter")) {
      e.preventDefault();
      setIsOpen(true);
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      setSearchQuery("");
      return;
    }

    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredOptions.length > 0 ? (prev - 1 + filteredOptions.length) % filteredOptions.length : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = filteredOptions[highlightedIndex];
      if (chosen) {
        selectOption(chosen.value);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <input type="hidden" name={name} value={selectedAuthor} />

      <div className="relative flex items-center">
        {isOpen && (
          <Search size={14} className="absolute left-3 text-gray-400 pointer-events-none" />
        )}
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-label="Author"
          value={isOpen ? searchQuery : selectedAuthor}
          placeholder={isOpen ? `Search authors (current: ${selectedAuthor})...` : "Select author..."}
          onFocus={() => {
            setIsOpen(true);
            setSearchQuery("");
          }}
          onClick={() => {
            if (!isOpen) {
              setIsOpen(true);
              setSearchQuery("");
            }
          }}
          onChange={(e) => {
            if (!isOpen) setIsOpen(true);
            setSearchQuery(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          className={`w-full ${isOpen ? "pl-8" : "pl-4"} pr-9 py-2 border border-gray-300 rounded-sm focus:ring-2 focus:ring-[#15664a] outline-none bg-white font-malayalam text-sm`}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle authors list"
          onClick={() => {
            if (isOpen) {
              setIsOpen(false);
              setSearchQuery("");
            } else {
              setIsOpen(true);
              setSearchQuery("");
              inputRef.current?.focus();
            }
          }}
          className="absolute right-2.5 text-gray-400 hover:text-gray-600 p-1"
        >
          <ChevronDown size={16} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>
      </div>

      {isOpen && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Saved authors"
          className="absolute z-30 mt-1 w-full max-h-60 overflow-auto bg-white border border-gray-200 rounded-sm shadow-lg py-1 text-sm"
        >
          {filteredOptions.length === 0 ? (
            <li className="px-4 py-2 text-gray-400 text-xs">No matching authors found</li>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = opt.value === selectedAuthor;
              const isHighlighted = idx === highlightedIndex;
              return (
                <li
                  key={opt.id}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOption(opt.value);
                  }}
                  className={`px-3.5 py-2 cursor-pointer flex items-center justify-between gap-2 ${
                    isHighlighted
                      ? "bg-[#15664a]/10 text-[#15664a]"
                      : isSelected
                      ? "bg-emerald-50/70 text-[#15664a] font-semibold"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-malayalam truncate">{opt.label}</div>
                    {opt.sublabel && (
                      <div className="text-[11px] text-gray-400 truncate">{opt.sublabel}</div>
                    )}
                  </div>
                  {isSelected && <Check size={14} className="text-[#15664a] flex-shrink-0" />}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
