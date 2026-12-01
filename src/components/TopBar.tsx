import React from 'react';
import { Play } from 'lucide-react';
import type { NavSection } from '../types';

interface TopBarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  onRunFixtures: () => void;
  runningFixtures: boolean;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'block-a', label: 'Block A · Consensus' },
  { id: 'block-b', label: 'Block B · Alignment' },
  { id: 'block-c', label: 'Block C · Formulas' },
  { id: 'block-d', label: 'Block D · Orchestrator' },
];

export const TopBar: React.FC<TopBarProps> = ({
  active,
  onSelect,
  onRunFixtures,
  runningFixtures,
}) => {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
        <button
          type="button"
          onClick={() => onSelect('overview')}
          className="text-left text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          SDV-SDI / SGM Lab
        </button>

        <nav
          aria-label="Audit sections"
          className="hidden lg:flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`py-1 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'border-blue-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onRunFixtures}
            disabled={runningFixtures}
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{runningFixtures ? 'Running 27 Fixtures...' : 'Run 27 Fixtures'}</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile sections"
        className="flex lg:hidden items-center gap-4 overflow-x-auto border-t border-slate-100 px-6 py-2"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`py-1 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 ${
                isActive
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
