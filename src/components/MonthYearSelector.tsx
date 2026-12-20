import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTH_NAMES_ID } from '../types';

interface MonthYearSelectorProps {
  month: number; // 1..12
  year: number;
  onChange: (month: number, year: number) => void;
  compact?: boolean;
}

export const MonthYearSelector: React.FC<MonthYearSelectorProps> = ({
  month,
  year,
  onChange,
  compact = false,
}) => {
  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear - 3; y <= currentYear + 2; y++) years.push(y);

  const handlePrev = () => {
    if (month === 1) onChange(12, year - 1);
    else onChange(month - 1, year);
  };

  const handleNext = () => {
    if (month === 12) onChange(1, year + 1);
    else onChange(month + 1, year);
  };

  return (
    <div
      className={`inline-flex items-center bg-white border border-[#E6DDD3] rounded-xl ${
        compact ? 'p-1 gap-1' : 'p-1 gap-1.5'
      }`}
    >
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Bulan sebelumnya"
        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#70645D] hover:bg-[#F7F2EC] hover:text-[#2C2623] transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <select
        aria-label="Pilih bulan"
        value={month}
        onChange={(e) => onChange(Number(e.target.value), year)}
        className="bg-transparent text-sm font-medium text-[#2C2623] px-1.5 py-1 rounded-lg hover:bg-[#F7F2EC] cursor-pointer focus:outline-none"
      >
        {MONTH_NAMES_ID.map((name, idx) => (
          <option key={name} value={idx + 1}>
            {name}
          </option>
        ))}
      </select>

      <select
        aria-label="Pilih tahun"
        value={year}
        onChange={(e) => onChange(month, Number(e.target.value))}
        className="bg-transparent text-sm font-medium text-[#2C2623] px-1.5 py-1 rounded-lg hover:bg-[#F7F2EC] cursor-pointer tabular-nums focus:outline-none"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={handleNext}
        aria-label="Bulan berikutnya"
        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#70645D] hover:bg-[#F7F2EC] hover:text-[#2C2623] transition-colors cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
