"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  format, addMonths, subMonths, startOfMonth, endOfMonth, 
  startOfWeek, endOfWeek, isSameMonth, isSameDay, addDays,
  startOfToday
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";

interface DatePickerProps {
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
  placeholder?: string;
  className?: string;
  align?: "left" | "right" | "center";
}

export default function DatePicker({ value, onChange, placeholder = "Pilih Tanggal", className = "", align = "left" }: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(value || new Date());
  
  // Local state to hold selection before applying, if we want an apply button.
  // Or we can just apply immediately upon click. 
  // Standard single date pickers usually apply immediately.
  const [localDate, setLocalDate] = useState<Date | undefined>(value);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLocalDate(value);
    if (value) {
      setCurrentMonth(startOfMonth(value));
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

  const handleDayClick = (date: Date) => {
    setLocalDate(date);
    onChange(date);
    setIsOpen(false);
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

  const formatButtonDisplay = () => {
    if (!value) return placeholder;
    return format(value, "dd MMM yyyy", { locale: localeId });
  };

  return (
    <div className={`relative inline-block ${className}`} ref={popoverRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 bg-white border border-gray-300 rounded-lg px-4 py-2 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-bbc-primary focus:border-transparent transition-all"
      >
        <CalendarIcon className="w-5 h-5 text-gray-500" />
        <span className="font-medium whitespace-nowrap text-sm text-gray-700">{formatButtonDisplay()}</span>
      </button>

      {/* Popover */}
      {isOpen && (
        <div className={`absolute top-12 ${align === "right" ? "right-0" : align === "center" ? "-translate-x-1/2 left-1/2" : "left-0"} z-50 bg-white rounded-xl shadow-lg border border-gray-300 overflow-hidden font-open-sauce w-[320px] animate-in fade-in zoom-in-95 duration-100`}>
          
          <div className="p-4 bg-white">
            {/* Calendar Header */}
            <div className="flex justify-between items-center mb-4">
              <button 
                type="button"
                onClick={(e) => { e.preventDefault(); setCurrentMonth(subMonths(currentMonth, 1)); }}
                className="p-1 hover:bg-gray-100 rounded-full text-gray-600"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="font-bold text-gray-800 text-sm">
                {format(currentMonth, "MMMM yyyy", { locale: localeId }).toUpperCase()}
              </div>
              <button 
                type="button"
                onClick={(e) => { e.preventDefault(); setCurrentMonth(addMonths(currentMonth, 1)); }}
                className="p-1 hover:bg-gray-100 rounded-full text-gray-600"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Days of Week */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(day => (
                <div key={day} className="text-center text-xs font-semibold text-gray-500 py-1">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, idx) => {
                const isCurrentMonth = isSameMonth(day, currentMonth);
                const isSelected = localDate && isSameDay(day, localDate);
                const isToday = isSameDay(day, new Date());

                return (
                  <div key={idx} className="relative flex justify-center py-0.5">
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); handleDayClick(day); }}
                      className={`
                        w-8 h-8 flex items-center justify-center text-sm rounded-lg transition-colors
                        ${!isCurrentMonth ? 'text-gray-300' : 'text-gray-700 hover:bg-gray-100'}
                        ${isSelected ? 'bg-bbc-primary text-white font-bold hover:bg-blue-700' : ''}
                        ${!isSelected && isToday && isCurrentMonth ? 'border border-bbc-primary text-bbc-primary font-bold' : ''}
                      `}
                    >
                      {format(day, "d")}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100 flex justify-center">
               <button
                  type="button"
                  className="text-sm text-bbc-primary font-bold hover:underline"
                  onClick={(e) => { e.preventDefault(); handleDayClick(startOfToday()); }}
               >
                  Pilih Hari Ini
               </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
