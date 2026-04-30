"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  format, addMonths, subMonths, startOfMonth, endOfMonth,
  startOfWeek, endOfWeek, isSameMonth, isSameDay, addDays, subDays,
  isWithinInterval, isBefore, startOfDay, endOfDay, isAfter,
  startOfToday, startOfYesterday, endOfYesterday, subWeeks,
  startOfYear, endOfYear, subYears
} from "date-fns";
import { id } from "date-fns/locale";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";

export interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  placeholder?: string;
  className?: string;
  align?: "left" | "right" | "center";
}

type Preset = {
  label: string;
  getValue: () => DateRange;
};

const presets: Preset[] = [
  {
    label: "Hari Ini",
    getValue: () => ({ from: startOfToday(), to: endOfDay(new Date()) })
  },
  {
    label: "Kemarin",
    getValue: () => ({ from: startOfYesterday(), to: endOfYesterday() })
  },
  {
    label: "Minggu Ini",
    getValue: () => ({ from: startOfWeek(new Date(), { weekStartsOn: 1 }), to: endOfWeek(new Date(), { weekStartsOn: 1 }) })
  },
  {
    label: "Minggu Lalu",
    getValue: () => {
      const lastWeek = subWeeks(new Date(), 1);
      return { from: startOfWeek(lastWeek, { weekStartsOn: 1 }), to: endOfWeek(lastWeek, { weekStartsOn: 1 }) };
    }
  },
  {
    label: "Bulan Ini",
    getValue: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) })
  },
  {
    label: "Bulan Lalu",
    getValue: () => {
      const lastMonth = subMonths(new Date(), 1);
      return { from: startOfMonth(lastMonth), to: endOfMonth(lastMonth) };
    }
  },
  {
    label: "Tahun Ini",
    getValue: () => ({ from: startOfYear(new Date()), to: endOfYear(new Date()) })
  },
  {
    label: "Tahun Lalu",
    getValue: () => {
      const lastYear = subYears(new Date(), 1);
      return { from: startOfYear(lastYear), to: endOfYear(lastYear) };
    }
  },
  {
    label: "Semua Data",
    getValue: () => ({ from: undefined, to: undefined })
  }
];

export default function DateRangePicker({ value, onChange, placeholder = "Pilih Tanggal", className = "", align = "left" }: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(value.from || new Date());
  
  // Local state to hold selections before applying
  const [localRange, setLocalRange] = useState<DateRange>(value);
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [activePreset, setActivePreset] = useState<string>("");

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalRange(value);
    if (value.from) {
      setCurrentMonth(startOfMonth(value.from));
    }
  }, [value, isOpen]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleApply = () => {
    onChange(localRange);
    setIsOpen(false);
  };

  const setPreset = (preset: Preset) => {
    const newRange = preset.getValue();
    setLocalRange(newRange);
    setActivePreset(preset.label);
    if (newRange.from) {
      setCurrentMonth(startOfMonth(newRange.from));
    }
    // Apply immediately — no need to press "Terapkan"
    onChange(newRange);
    setIsOpen(false);
  };

  const handleDayClick = (date: Date) => {
    setActivePreset(""); // Clear preset if user manually clicks calendar
    
    if (!localRange.from || (localRange.from && localRange.to)) {
      // Start a new selection
      setLocalRange({ from: startOfDay(date), to: undefined });
    } else {
      // Complete the selection
      if (isBefore(date, localRange.from)) {
        setLocalRange({ from: startOfDay(date), to: endOfDay(localRange.from) });
      } else {
        setLocalRange({ from: localRange.from, to: endOfDay(date) });
      }
    }
  };

  const handleDayHover = (date: Date) => {
    if (localRange.from && !localRange.to) {
      setHoverDate(date);
    } else {
      setHoverDate(null);
    }
  };

  const getDaysInMonth = (month: Date) => {
    const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 }); // Monday is first day
    const end = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    
    const days = [];
    let day = start;
    while (day <= end) {
      days.push(day);
      day = addDays(day, 1);
    }
    return days;
  };

  const days = getDaysInMonth(currentMonth);

  const getDayClasses = (day: Date) => {
    let classes = "w-8 h-8 md:w-10 md:h-10 text-sm flex items-center justify-center cursor-pointer transition-colors relative z-10 ";
    const isCurrentMonth = isSameMonth(day, currentMonth);
    
    if (!isCurrentMonth) {
      classes += "text-gray-300 ";
      return classes;
    }

    const isStart = localRange.from && isSameDay(day, localRange.from);
    const isEnd = localRange.to && isSameDay(day, localRange.to);
    const isWithin = localRange.from && localRange.to && isWithinInterval(day, { start: localRange.from, end: localRange.to });
    const isHoverWithin = localRange.from && !localRange.to && hoverDate && 
                          ((isBefore(localRange.from, hoverDate) && isWithinInterval(day, { start: localRange.from, end: hoverDate })) ||
                           (isBefore(hoverDate, localRange.from) && isWithinInterval(day, { start: hoverDate, end: localRange.from })));

    if (isStart || isEnd) {
      classes += "bg-bbc-primary text-white font-bold rounded-lg ";
    } else if (isWithin || isHoverWithin) {
      classes += "bg-blue-50 text-bbc-primary ";
    } else {
      classes += "text-gray-700 hover:bg-gray-100 rounded-lg ";
    }

    // Connect the backgrounds visually if in interval
    if (isStart && (localRange.to || hoverDate) && !isSameDay(localRange.from!, localRange.to || hoverDate!)) {
        if (isBefore(localRange.from!, localRange.to || hoverDate!)) classes += "rounded-r-none ";
        else classes += "rounded-l-none ";
    }
    if (isEnd && localRange.from && !isSameDay(localRange.from, localRange.to!)) {
        if (isBefore(localRange.from, localRange.to!)) classes += "rounded-l-none ";
        else classes += "rounded-r-none ";
    }
    if ((isWithin || isHoverWithin) && !isStart && !isEnd) {
        classes += "rounded-none ";
    }

    return classes;
  };

  const formatButtonDisplay = () => {
    if (!value.from && !value.to) return "Semua Data";
    if (value.from && value.to && isSameDay(value.from, value.to)) {
        return format(value.from, "dd MMM yyyy", { locale: id });
    }
    if (value.from && value.to) {
        return `${format(value.from, "dd MMM yyyy", { locale: id })} - ${format(value.to, "dd MMM yyyy", { locale: id })}`;
    }
    if (value.from) return format(value.from, "dd MMM yyyy", { locale: id });
    return placeholder;
  };

  const shiftPeriod = (direction: "prev" | "next") => {
    if (!value.from || !value.to) return;
    // Calculate span using startOfDay to avoid endOfDay 23:59:59 rounding issue
    const days = Math.round((startOfDay(value.to).getTime() - startOfDay(value.from).getTime()) / 86400000) + 1;
    const newFrom = direction === "prev" ? subDays(value.from, days) : addDays(value.from, days);
    const newTo = direction === "prev" ? subDays(value.to, days) : addDays(value.to, days);
    if (direction === "next" && isAfter(newFrom, new Date())) return;
    onChange({
      from: startOfDay(newFrom),
      to: direction === "next" && isAfter(newTo, new Date()) ? endOfDay(new Date()) : endOfDay(newTo),
    });
  };

  const canGoNext = value.to ? !isSameDay(value.to, new Date()) && !isAfter(value.to, new Date()) : false;

  return (
    <div className={`relative ${className}`} ref={popoverRef}>
      {/* Trigger with nav arrows */}
      <div className="flex items-center gap-0">
        <button
          type="button"
          onClick={() => shiftPeriod("prev")}
          className="p-2.5 bg-white border border-gray-300 border-r-0 rounded-l-lg text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors"
          title="Periode sebelumnya"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 bg-white border border-gray-300 px-4 py-2 text-sm text-gray-700 shadow-sm hover:bg-gray-50 transition-colors focus:ring-2 focus:ring-bbc-primary focus:outline-none"
        >
          <CalendarIcon className="w-5 h-5 text-gray-500" />
          <span className="font-medium whitespace-nowrap">{formatButtonDisplay()}</span>
        </button>
        <button
          type="button"
          onClick={() => shiftPeriod("next")}
          disabled={!canGoNext}
          className="p-2.5 bg-white border border-gray-300 border-l-0 rounded-r-lg text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Periode berikutnya"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Popover */}
      {isOpen && (
        <div className={`absolute top-12 ${align === "right" ? "right-0" : align === "center" ? "-translate-x-1/2 left-1/2" : "left-0"} z-50 bg-white rounded-xl shadow-lg border border-gray-300 flex flex-col md:flex-row overflow-hidden font-open-sauce min-w-[320px] md:min-w-[650px] animate-in fade-in zoom-in-95 duration-100`}>
          
          {/* Left Sidebar: Presets */}
          <div className="bg-gray-50 border-r border-gray-200 p-4 flex flex-col space-y-1 w-full md:w-48 overflow-y-auto max-h-48 md:max-h-none">
            {presets.map((preset) => (
              <button
                key={preset.label}
                onClick={() => setPreset(preset)}
                className={`text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                  activePreset === preset.label 
                    ? "bg-blue-100 text-bbc-primary font-bold" 
                    : "text-gray-700 hover:bg-gray-200"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Right Panel: Calendar */}
          <div className="p-4 flex flex-col w-full bg-white bg-texture-light">
            <div className="flex justify-between items-center mb-4">
              <button 
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                className="p-1 rounded hover:bg-gray-100 text-gray-600 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="font-bold text-gray-800 uppercase tracking-wide">
                {format(currentMonth, "MMMM yyyy", { locale: id })}
              </div>
              <button 
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className="p-1 rounded hover:bg-gray-100 text-gray-600 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-y-2 text-center mb-2">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => (
                <div key={day} className="text-xs font-semibold text-gray-500">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 text-center">
              {days.map((day, idx) => (
                <div 
                  key={idx} 
                  className="flex items-center justify-center relative p-0 m-0"
                >
                  <div
                    onClick={() => handleDayClick(day)}
                    onMouseEnter={() => handleDayHover(day)}
                    className={getDayClasses(day)}
                  >
                    {format(day, "d")}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-gray-100 pt-4">
              <button 
                onClick={() => setIsOpen(false)}
                className="px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                Batal
              </button>
              <button 
                onClick={handleApply}
                className="px-4 py-2 text-sm font-bold bg-bbc-primary text-white rounded-lg shadow-md active:scale-95 transition-all duration-150"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}