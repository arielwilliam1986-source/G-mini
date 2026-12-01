import React, { useEffect, useState } from 'react';
import type { NavSection, OverviewResponse } from './types';
import { TopBar } from './components/TopBar';
import { OverviewPanel } from './components/OverviewPanel';
import { BlockAPanel } from './components/BlockAPanel';
import { BlockBPanel } from './components/BlockBPanel';
import { BlockCPanel } from './components/BlockCPanel';
import { BlockDPanel, type FixtureRunResponse } from './components/BlockDPanel';

export const App: React.FC = () => {
  const [section, setSection] = useState<NavSection>('overview');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fixtureRun, setFixtureRun] = useState<FixtureRunResponse | null>(null);
  const [runningFixtures, setRunningFixtures] = useState<boolean>(false);

  useEffect(() => {
    fetch('/api/overview')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: OverviewResponse) => setOverview(d))
      .catch((e) => setError((e as Error).message));
  }, []);

  const handleRunFixtures = async () => {
    setRunningFixtures(true);
    try {
      const res = await fetch('/api/orchestrator/run-all-fixtures', { method: 'POST' });
      const json = (await res.json()) as FixtureRunResponse;
      setFixtureRun(json);
      setSection('block-d');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunningFixtures(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        active={section}
        onSelect={setSection}
        onRunFixtures={handleRunFixtures}
        runningFixtures={runningFixtures}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-8">
        {error && (
          <div className="mb-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            Error loading audit data: {error}
          </div>
        )}

        {section === 'overview' &&
          (overview ? (
            <OverviewPanel data={overview} onNavigate={setSection} />
          ) : (
            <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
              Loading Phase 1B audit laboratory...
            </div>
          ))}

        {section === 'block-a' && <BlockAPanel />}
        {section === 'block-b' && <BlockBPanel />}
        {section === 'block-c' && <BlockCPanel />}
        {section === 'block-d' && (
          <BlockDPanel
            fixtureRun={fixtureRun}
            onRunFixtures={handleRunFixtures}
            runningFixtures={runningFixtures}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500">
          <span>Proyecto SDV-SDI / SGM · Phase 1B Synthetic Audit Laboratory</span>
          <span className="font-mono">Deterministic seed 20261117 · 44.1 kHz WAV FLOAT</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
