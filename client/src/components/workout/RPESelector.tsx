import { useEffect } from 'react';
import clsx from 'clsx';

interface RPESelectorProps {
  value: number | null;
  onChange: (rpe: number | null) => void;
  onClose: () => void;
}

// Full 1–10 scale with 0.5 steps from 6 onward
const RPE_VALUES = [1, 2, 3, 4, 5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];

const rpeLabel = (v: number): string => {
  if (v <= 2) return 'Very easy';
  if (v <= 4) return 'Easy';
  if (v <= 5) return 'Moderate';
  if (v <= 6) return 'Somewhat hard';
  if (v <= 7) return 'Hard';
  if (v <= 8) return 'Very hard';
  if (v <= 9) return 'Near max';
  return 'Max effort';
};

const rpeColor = (v: number): string => {
  if (v <= 4) return 'bg-green-100 text-green-700 border-green-200';
  if (v <= 6) return 'bg-lime-100 text-lime-700 border-lime-200';
  if (v <= 7) return 'bg-yellow-100 text-yellow-700 border-yellow-200';
  if (v <= 8) return 'bg-orange-100 text-orange-700 border-orange-200';
  return 'bg-red-100 text-red-700 border-red-200';
};

export default function RPESelector({ value, onChange, onClose }: RPESelectorProps) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex items-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-t-2xl w-full max-h-[70vh] overflow-y-auto pb-safe">
        <div className="sticky top-0 bg-white px-4 pt-4 pb-2 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-lg">Rate of Perceived Exertion</h3>
            <p className="text-xs text-gray-400">1 = effortless · 10 = absolute max</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100 min-w-[44px] min-h-[44px] flex items-center justify-center">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 p-4">
          {RPE_VALUES.map(v => (
            <button
              key={v}
              onClick={() => { onChange(v); onClose(); }}
              className={clsx(
                'py-3 rounded-xl border-2 font-semibold transition-all min-h-[64px] flex flex-col items-center justify-center gap-0.5',
                value === v
                  ? `${rpeColor(v)} scale-95 shadow-inner ring-2 ring-offset-1 ring-current`
                  : rpeColor(v)
              )}
            >
              <span className="text-xl leading-none">{v}</span>
              <span className="text-[10px] leading-tight text-center px-1 opacity-80">{rpeLabel(v)}</span>
            </button>
          ))}
        </div>

        <div className="px-4 pb-4">
          <button
            onClick={() => { onChange(null); onClose(); }}
            className="w-full py-3 text-gray-500 text-sm border border-gray-200 rounded-xl min-h-[44px]"
          >
            Clear RPE
          </button>
        </div>
      </div>
    </div>
  );
}
