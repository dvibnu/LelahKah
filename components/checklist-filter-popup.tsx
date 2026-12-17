'use client';

import React, { useEffect, useState } from 'react';
import { Filter, RotateCcw } from 'lucide-react';

export interface ChecklistFilterOption {
  value: string;
  label: string;
}

export interface ChecklistFilterGroup {
  key: string;
  label: string;
  options: ChecklistFilterOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  emptyLabel?: string;
}

interface ChecklistFilterPopupProps {
  label: string;
  activeCount: number;
  groups: ChecklistFilterGroup[];
  onReset: () => void;
  className?: string;
}

export function ChecklistFilterPopup({
  label,
  activeCount,
  groups,
  onReset,
  className = '',
}: ChecklistFilterPopupProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <div className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex w-full items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
          activeCount > 0
            ? 'bg-[#B64918] text-white border-[#B64918]'
            : 'bg-[#FAF7F2] text-[#2C241E] border-[#DED5C3] hover:border-[#B64918]'
        }`}
      >
        <Filter className="w-3.5 h-3.5" />
        <span>{label}</span>
        {activeCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-white/25 text-[10px] font-semibold">
            {activeCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-[1190]"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label={label}
            className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto rounded-2xl bg-[#FAF7F2] border border-[#E5DEC9] shadow-2xl p-4 z-[1200] space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-2">
              <p className="text-xs font-semibold text-[#2C241E]">{label}</p>
              <button
                type="button"
                onClick={onReset}
                disabled={activeCount === 0}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B64918] disabled:text-[#B9AFA5] disabled:cursor-not-allowed hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            {groups.map((group) => (
              <div key={group.key}>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#8C7B70]">
                  {group.label}
                </p>
                {group.options.length === 0 ? (
                  <p className="text-[11px] text-[#8C7B70]">
                    {group.emptyLabel || 'Belum ada pilihan'}
                  </p>
                ) : (
                  <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                    {group.options.map((option) => {
                      const checked = group.selected.includes(option.value);
                      return (
                        <label
                          key={option.value}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#4A4138] hover:bg-[#F0E8DA] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                group.onChange([
                                  ...group.selected,
                                  option.value,
                                ]);
                              } else {
                                group.onChange(
                                  group.selected.filter(
                                    (value) => value !== option.value
                                  )
                                );
                              }
                            }}
                            className="accent-[#B64918]"
                          />
                          <span>{option.label}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
