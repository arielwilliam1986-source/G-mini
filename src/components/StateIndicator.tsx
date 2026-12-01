import React from 'react';

interface StateIndicatorProps {
  state: string;
}

export const StateIndicator: React.FC<StateIndicatorProps> = ({ state }) => {
  const s = state.toUpperCase();
  let glyph = '●';
  let colorClass = 'text-slate-700';

  if (
    s === 'ACCEPT' ||
    s === 'OK' ||
    s === 'PASS' ||
    s === 'ALIGNED' ||
    s === 'SI' ||
    s === 'TRUE' ||
    s === 'EXPERIMENTAL_RESULT' ||
    s === 'DOCUMENTED_FACT'
  ) {
    glyph = '●';
    colorClass = 'text-emerald-700';
  } else if (
    s === 'INCOMPLETE' ||
    s === 'AMBIGUOUS' ||
    s === 'WARNING' ||
    s === 'THEORETICAL_DEDUCTION' ||
    s === 'HYPOTHESIS'
  ) {
    glyph = '▲';
    colorClass = 'text-amber-700';
  } else if (
    s === 'INCOMPATIBLE' ||
    s === 'REJECTED' ||
    s === 'MISALIGNED' ||
    s === 'FATAL' ||
    s === 'NO' ||
    s === 'FALSE' ||
    s === 'UNKNOWN' ||
    s === 'NOT_IMPLEMENTED'
  ) {
    glyph = '✖';
    colorClass = s === 'UNKNOWN' || s === 'NOT_IMPLEMENTED' ? 'text-slate-600' : 'text-rose-700';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-xs font-medium whitespace-nowrap ${colorClass}`}>
      <span aria-hidden="true">{glyph}</span>
      <span>{state}</span>
    </span>
  );
};
