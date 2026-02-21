import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { progressApi } from '../../api/progress';
import clsx from 'clsx';

interface ExercisePickerProps {
  onAdd: (name: string, type: 'strength' | 'cardio') => void;
  isLoading?: boolean;
}

export default function ExercisePicker({ onAdd, isLoading }: ExercisePickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'strength' | 'cardio'>('strength');
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: allExercises = [] } = useQuery({
    queryKey: ['progress-exercises'],
    queryFn: progressApi.exercises,
  });

  const filtered = query.trim()
    ? allExercises.filter(e => e.toLowerCase().includes(query.toLowerCase()))
    : allExercises;

  const trimmed = query.trim();
  const exactMatch = allExercises.some(e => e.toLowerCase() === trimmed.toLowerCase());
  const showAddNew = trimmed.length > 0 && !exactMatch;

  // Close dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  function handleSelect(name: string) {
    onAdd(name, type);
    setQuery('');
    setOpen(false);
    inputRef.current?.focus();
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed) return;
    handleSelect(trimmed);
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Type toggle + input row */}
      <div className="flex gap-2 items-center">
        {/* Strength / Cardio toggle */}
        <div className="flex rounded-lg bg-gray-100 p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setType('strength')}
            className={clsx(
              'px-2 py-1.5 rounded-md text-xs font-medium transition-all min-h-[36px]',
              type === 'strength' ? 'bg-white shadow text-blue-600' : 'text-gray-500'
            )}
          >
            💪
          </button>
          <button
            type="button"
            onClick={() => setType('cardio')}
            className={clsx(
              'px-2 py-1.5 rounded-md text-xs font-medium transition-all min-h-[36px]',
              type === 'cardio' ? 'bg-white shadow text-green-600' : 'text-gray-500'
            )}
          >
            🏃
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex gap-2">
          <div className="flex-1 relative">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => { setQuery(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              placeholder={type === 'cardio' ? 'Search cardio (e.g. Run)…' : 'Search exercises…'}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={!trimmed || isLoading}
            className="bg-blue-600 text-white px-4 py-3 rounded-xl font-semibold disabled:opacity-40 min-h-[44px] shrink-0"
          >
            Add
          </button>
        </form>
      </div>

      {/* Dropdown */}
      {open && (filtered.length > 0 || showAddNew) && (
        <div className="absolute bottom-full mb-1 left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg z-40 max-h-52 overflow-y-auto">
          {showAddNew && (
            <button
              onMouseDown={e => { e.preventDefault(); handleSelect(trimmed); }}
              className="w-full text-left px-4 py-3 hover:bg-blue-50 border-b border-gray-100 min-h-[44px] flex items-center gap-2"
            >
              <span className="text-blue-600 font-medium text-sm">+ Add "{trimmed}"</span>
              <span className={clsx(
                'ml-auto text-xs px-2 py-0.5 rounded-full',
                type === 'cardio' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'
              )}>
                {type}
              </span>
            </button>
          )}
          {filtered.slice(0, 8).map(ex => (
            <button
              key={ex}
              onMouseDown={e => { e.preventDefault(); handleSelect(ex); }}
              className="w-full text-left px-4 py-3 hover:bg-gray-50 border-b border-gray-50 last:border-0 min-h-[44px] text-sm"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
