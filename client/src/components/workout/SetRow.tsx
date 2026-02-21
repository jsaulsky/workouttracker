import { useState, useRef } from 'react';
import clsx from 'clsx';
import { type LogSet } from '../../api/workouts';
import RPESelector from './RPESelector';

interface SetRowProps {
  set: LogSet;
  setIndex: number;
  isCardio: boolean;
  weightUnit: 'lbs' | 'kg';
  distanceUnit: 'km' | 'mi';
  prevSet?: LogSet | null;
  onUpdate: (setId: number, data: Partial<LogSet>) => void;
  onDelete: (setId: number) => void;
}

function formatDuration(seconds: number | null): string {
  if (seconds == null) return '';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseDuration(val: string): number | null {
  if (!val.trim()) return null;
  // Accepts "MM:SS" or plain seconds
  if (val.includes(':')) {
    const [m, s] = val.split(':').map(Number);
    if (isNaN(m) || isNaN(s)) return null;
    return m * 60 + s;
  }
  const n = parseInt(val);
  return isNaN(n) ? null : n;
}

export default function SetRow({
  set, setIndex, isCardio, weightUnit, distanceUnit,
  prevSet, onUpdate, onDelete,
}: SetRowProps) {
  const [showRPE, setShowRPE] = useState(false);
  const [showNotes, setShowNotes] = useState(!!set.notes);
  const weightRef = useRef<HTMLInputElement>(null);
  const repsRef = useRef<HTMLInputElement>(null);
  const durationRef = useRef<HTMLInputElement>(null);
  const distanceRef = useRef<HTMLInputElement>(null);
  const notesRef = useRef<HTMLInputElement>(null);

  const isSkipped = set.skipped;

  return (
    <>
      <div className={clsx(
        'rounded-lg px-2 py-1.5 transition-colors',
        isSkipped && 'opacity-50 bg-gray-50',
        set.hitFailure && !isSkipped && 'bg-red-50',
      )}>
        <div className="flex items-center gap-1.5">
          {/* Set number */}
          <span className="w-5 text-center text-sm font-medium text-gray-400 shrink-0">
            {setIndex + 1}
          </span>

          {isCardio ? (
            <>
              {/* Duration MM:SS */}
              <input
                ref={durationRef}
                type="text"
                inputMode="numeric"
                defaultValue={formatDuration(set.durationSeconds)}
                placeholder="0:00"
                disabled={isSkipped}
                className="flex-1 border border-gray-200 rounded-lg px-2 py-2.5 text-center text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 min-h-[44px] disabled:bg-gray-100"
                onBlur={e => {
                  const v = parseDuration(e.target.value);
                  if (v !== set.durationSeconds) onUpdate(set.id, { durationSeconds: v });
                }}
              />
              {/* Distance */}
              <div className="flex-1 relative">
                <input
                  ref={distanceRef}
                  type="number"
                  inputMode="decimal"
                  defaultValue={set.distance ?? ''}
                  placeholder="0"
                  disabled={isSkipped}
                  className="w-full border border-gray-200 rounded-lg px-2 py-2.5 text-center text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 min-h-[44px] disabled:bg-gray-100 pr-7"
                  onBlur={e => {
                    const v = e.target.value ? parseFloat(e.target.value) : null;
                    const unit = distanceUnit;
                    if (v !== set.distance) onUpdate(set.id, { distance: v, distanceUnit: unit });
                  }}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                  {distanceUnit}
                </span>
              </div>
            </>
          ) : (
            <>
              {/* Weight */}
              <div className="flex-1 relative">
                <input
                  ref={weightRef}
                  type="number"
                  inputMode="decimal"
                  defaultValue={set.weight ?? ''}
                  placeholder="0"
                  disabled={isSkipped}
                  className="w-full border border-gray-200 rounded-lg px-2 py-2.5 text-center text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 min-h-[44px] disabled:bg-gray-100 pr-7"
                  onBlur={e => {
                    const v = e.target.value ? parseFloat(e.target.value) : null;
                    if (v !== set.weight) onUpdate(set.id, { weight: v });
                  }}
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none">
                  {weightUnit}
                </span>
              </div>
              {/* Reps */}
              <input
                ref={repsRef}
                type="number"
                inputMode="numeric"
                defaultValue={set.reps ?? ''}
                placeholder="0"
                disabled={isSkipped}
                className="flex-1 border border-gray-200 rounded-lg px-2 py-2.5 text-center text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 min-h-[44px] disabled:bg-gray-100"
                onBlur={e => {
                  const v = e.target.value ? parseInt(e.target.value) : null;
                  if (v !== set.reps) onUpdate(set.id, { reps: v });
                }}
              />
            </>
          )}

          {/* RPE button */}
          <button
            onClick={() => setShowRPE(true)}
            disabled={isSkipped}
            className={clsx(
              'w-12 border rounded-lg px-1 py-2.5 text-center text-sm font-semibold min-h-[44px] transition-colors shrink-0 disabled:bg-gray-100 disabled:text-gray-400',
              set.rpe != null
                ? 'border-orange-300 bg-orange-50 text-orange-700'
                : 'border-gray-200 text-gray-400'
            )}
          >
            {set.rpe ?? 'RPE'}
          </button>

          {/* Action buttons */}
          <div className="flex gap-1 shrink-0">
            {/* Skip toggle */}
            <button
              onClick={() => onUpdate(set.id, { skipped: !set.skipped })}
              title="Skip this set"
              className={clsx(
                'h-11 w-11 rounded-lg flex flex-col items-center justify-center gap-0 text-xs transition-colors',
                set.skipped
                  ? 'bg-gray-500 text-white'
                  : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
              )}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
              <span className="text-[10px] leading-none">Skip</span>
            </button>

            {/* Failure toggle */}
            <button
              onClick={() => onUpdate(set.id, { hitFailure: !set.hitFailure })}
              title="Hit failure (couldn't complete)"
              className={clsx(
                'h-11 w-11 rounded-lg flex flex-col items-center justify-center gap-0 text-xs transition-colors',
                set.hitFailure
                  ? 'bg-red-500 text-white'
                  : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
              )}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="text-[10px] leading-none">Fail</span>
            </button>

            {/* Delete */}
            <button
              onClick={() => onDelete(set.id)}
              title="Remove set"
              className="h-11 w-8 rounded-lg flex items-center justify-center text-gray-300 hover:text-red-400 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Previous session reference */}
        {prevSet && (
          <div className="ml-6 mt-0.5 flex items-center gap-1 text-[11px] text-blue-400">
            <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>
              {isCardio
                ? [
                    prevSet.durationSeconds != null ? formatDuration(prevSet.durationSeconds) : null,
                    prevSet.distance != null ? `${prevSet.distance} ${distanceUnit}` : null,
                  ].filter(Boolean).join(' · ') || '—'
                : [
                    prevSet.weight != null ? `${prevSet.weight} ${weightUnit}` : null,
                    prevSet.reps != null ? `${prevSet.reps} reps` : null,
                  ].filter(Boolean).join(' × ') || '—'
              }
              {prevSet.rpe != null && ` · RPE ${prevSet.rpe}`}
              {prevSet.notes ? ` · "${prevSet.notes}"` : ''}
              {prevSet.hitFailure ? ' · failed' : ''}
            </span>
          </div>
        )}

        {/* Inline notes row */}
        {showNotes ? (
          <div className="mt-1.5 ml-6 mr-2">
            <input
              ref={notesRef}
              type="text"
              defaultValue={set.notes ?? ''}
              placeholder="Set notes..."
              className="w-full text-xs border border-gray-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-blue-400 text-gray-600"
              onBlur={e => {
                const v = e.target.value || null;
                if (v !== set.notes) onUpdate(set.id, { notes: v });
              }}
            />
          </div>
        ) : (
          <button
            onClick={() => setShowNotes(true)}
            className="ml-6 mt-0.5 text-[11px] text-gray-400 hover:text-blue-500 transition-colors"
          >
            + note
          </button>
        )}
      </div>

      {showRPE && (
        <RPESelector
          value={set.rpe}
          onChange={(rpe) => onUpdate(set.id, { rpe })}
          onClose={() => setShowRPE(false)}
        />
      )}
    </>
  );
}
