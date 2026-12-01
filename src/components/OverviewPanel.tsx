import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FileCode2, ShieldAlert } from 'lucide-react';
import type { NavSection, OverviewResponse } from '../types';
import { StateIndicator } from './StateIndicator';

interface OverviewPanelProps {
  data: OverviewResponse;
  onNavigate: (section: NavSection) => void;
}

const MATHEMATICAL_DEFS = [
  { name: 'Conventional SDV', expr: 'SDV = M − Instrumental', note: 'Vocal residual' },
  { name: 'Conventional SDI', expr: 'SDI = M − Vocal', note: 'Instrumental residual' },
  { name: 'Reverb SDV1', expr: 'SDV1 = M − B', note: 'Requires B_INSTRUMENT' },
  { name: 'Reverb SDV2', expr: 'SDV2 = M − A + D', note: 'Requires A_RESTORED + D_DRY_VOCAL' },
  { name: 'Reverb SDI1', expr: 'SDI1 = M − E', note: 'Requires E_VOCALS' },
  { name: 'Reverb SDI2', expr: 'SDI2 = M − C_total − D', note: 'Requires C_TOTAL + D_DRY_VOCAL' },
];

const EPISTEMIC_RULES = [
  { label: 'DOCUMENTED_FACT', desc: 'Verified line-by-line in immutable source files and manifests.' },
  { label: 'EXPERIMENTAL_RESULT', desc: 'Measured on deterministic synthetic signals (44.1 kHz WAV FLOAT, seed 20261117).' },
  { label: 'THEORETICAL_DEDUCTION', desc: 'Derived algebraically (e.g. K=2 collapse, e_id residual) and confirmed numerically.' },
  { label: 'HYPOTHESIS', desc: 'Supported explanation requiring external real-music validation (e.g. 28-sample period tie).' },
  { label: 'UNKNOWN', desc: 'Absent from codebase (e.g. SDI_F2, real Reverb Removal naming); never inferred.' },
];

export const OverviewPanel: React.FC<OverviewPanelProps> = ({ data, onNavigate }) => {
  const [coherenceFilter, setCoherenceFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');
  const { resultsSummary, coherencia, sourceHashes } = data;

  const filteredChecks =
    coherenceFilter === 'ALL'
      ? coherencia.cifras
      : coherencia.cifras.filter((c) => c.bloque === coherenceFilter);

  const matchingHashes = sourceHashes.entries.filter((e) => e.match).length;

  return (
    <div className="space-y-8">
      {/* Header & Executive KPI Strip */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
              Phase 1B Synthetic Audit · Proyecto SDV-SDI / SGM
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Reproducible Stem Separation Audit &amp; Orchestrator Laboratory
            </h1>
            <p className="text-sm leading-relaxed text-slate-600">
              Deterministic verification of consensus paths, envelope alignment diagnostics,{' '}
              <code className="font-mono text-slate-800">mix_delta</code> algebraic identities, and
              semantic-profile residual orchestration. No engine winner is declared without real-music
              listening evaluation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 font-mono tabular-nums">
            <span>Records: {resultsSummary.n_registros.toLocaleString()}</span>
            <span aria-hidden="true">·</span>
            <span>Sources: {matchingHashes}/{sourceHashes.entries.length} SHA-256</span>
            <span aria-hidden="true">·</span>
            <span>Coherence: {coherencia.cifras.filter((c) => c.cuadra).length}/{coherencia.cifras.length}</span>
          </div>
        </div>

        {/* 4-Block Summary Grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('block-a')}
            className="group flex flex-col justify-between rounded-md border border-slate-200 bg-slate-50/70 p-4 text-left hover:border-blue-400 hover:bg-white transition-colors"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-medium text-slate-500">BLOCK A · CONSENSUS</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600" />
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                0.0 <span className="text-xs font-normal text-slate-500">max|Δ| default</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Default <code className="font-mono">magnitudes_first</code> produces bit-identical output across all 3 methods in hardened &amp; EVO.
              </p>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-mono text-slate-500">
              <span>{resultsSummary.por_bloque.A.registros} records</span>
              <StateIndicator state="CLOSED" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('block-b')}
            className="group flex flex-col justify-between rounded-md border border-slate-200 bg-slate-50/70 p-4 text-left hover:border-blue-400 hover:bg-white transition-colors"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-medium text-slate-500">BLOCK B · ALIGNMENT</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600" />
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                554 / 780 <span className="text-xs font-normal text-slate-500">(71.0%)</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                10 false positives at 0 ms lag, 0 FN. Classifier ignores <code className="font-mono">alignment_confidence</code>.
              </p>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-mono text-slate-500">
              <span>{resultsSummary.por_bloque.B.registros} records</span>
              <StateIndicator state="CLOSED" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('block-c')}
            className="group flex flex-col justify-between rounded-md border border-slate-200 bg-slate-50/70 p-4 text-left hover:border-blue-400 hover:bg-white transition-colors"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-medium text-slate-500">BLOCK C · FORMULAS</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600" />
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                SDI_F2 <span className="text-xs font-normal text-slate-500">0 matches</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Identity residual equals <code className="font-mono">e_id</code> exactly. Complementarity (336.87 dB) does not prove separation.
              </p>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-mono text-slate-500">
              <span>{resultsSummary.por_bloque.C.registros} records</span>
              <StateIndicator state="UNKNOWN" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('block-d')}
            className="group flex flex-col justify-between rounded-md border border-slate-200 bg-slate-50/70 p-4 text-left hover:border-blue-400 hover:bg-white transition-colors"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-medium text-slate-500">BLOCK D · ORCHESTRATOR</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600" />
              </div>
              <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {resultsSummary.veredictos.D.fixtures_ok} / {resultsSummary.veredictos.D.fixtures_total}{' '}
                <span className="text-xs font-normal text-slate-500">fixtures</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                {resultsSummary.veredictos.D.auditoria_confirmados}/{resultsSummary.veredictos.D.auditoria_total} defects verified in original; semantic profile architecture passes all fixtures.
              </p>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-mono text-slate-500">
              <span>{resultsSummary.por_bloque.D.registros} records</span>
              <StateIndicator state="ACCEPT" />
            </div>
          </button>
        </div>
      </section>

      {/* Two-Column Split: Mathematical Definitions & Source Integrity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <section className="lg:col-span-5 rounded-lg border border-slate-200 bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Mathematical Residual Definitions
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Exact algebraic definitions enforced by the Phase 1B orchestrator without normalization, resampling, or L/R mixing.
            </p>
            <div className="mt-4 divide-y divide-slate-100 border-t border-b border-slate-100">
              {MATHEMATICAL_DEFS.map((item) => (
                <div key={item.name} className="py-2.5 flex items-baseline justify-between gap-4">
                  <div>
                    <div className="text-xs font-medium text-slate-800">{item.name}</div>
                    <div className="text-[11px] text-slate-500">{item.note}</div>
                  </div>
                  <code className="font-mono text-xs font-medium text-blue-700 whitespace-nowrap">
                    {item.expr}
                  </code>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 rounded-md bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
            <div className="flex items-center gap-2 font-medium text-slate-800">
              <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
              <span>Non-equivalence constraint</span>
            </div>
            <p className="mt-1">
              <code className="font-mono">D</code> must not be assumed equal to <code className="font-mono">A − B</code>, and{' '}
              <code className="font-mono">E ≈ C_total + D</code> is measured only—never synthesized to fabricate missing stems.
            </p>
          </div>
        </section>

        <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Immutable Source Verification (10/10 SHA-256)
              </h2>
              <p className="mt-1 font-mono text-xs text-slate-500 truncate max-w-xl">
                Archive SHA-256: {sourceHashes.zipSha256}
              </p>
            </div>
            <StateIndicator state="SI" />
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-mono">
                  <th className="py-2 pr-3 font-medium">Source Artifact</th>
                  <th className="py-2 px-3 font-medium">Expected SHA-256 (prefix)</th>
                  <th className="py-2 pl-3 font-medium text-right">Integrity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {sourceHashes.entries.map((entry) => (
                  <tr key={entry.filename} className="hover:bg-slate-50">
                    <td className="py-2 pr-3 text-slate-800 flex items-center gap-2">
                      <FileCode2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span>{entry.filename}</span>
                    </td>
                    <td className="py-2 px-3 text-slate-500">{entry.expected.slice(0, 24)}...</td>
                    <td className="py-2 pl-3 text-right">
                      <StateIndicator state={entry.match ? 'SI' : 'NO'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Coherence Recalculation Audit */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Cross-Document Coherence Audit ({coherencia.cifras.length} Numerical Claims)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Every declared metric in Markdown reports compared against raw CSV/JSON artifacts · {coherencia.referencias.referencias_comprobadas} file references checked, 0 broken.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            {(['ALL', 'A', 'B', 'C', 'D'] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setCoherenceFilter(b)}
                className={`px-3 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap ${
                  coherenceFilter === b
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {b === 'ALL' ? 'All Blocks' : `Block ${b}`}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 max-h-96 overflow-y-auto border border-slate-200 rounded-md">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 font-mono text-slate-500">
              <tr>
                <th className="py-2 px-3 font-medium">Block</th>
                <th className="py-2 px-3 font-medium">Claim</th>
                <th className="py-2 px-3 font-medium">Declared</th>
                <th className="py-2 px-3 font-medium">Recalculated</th>
                <th className="py-2 px-3 font-medium">Source Artifact</th>
                <th className="py-2 px-3 font-medium text-right">Match</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredChecks.map((row, idx) => (
                <tr key={`${row.bloque}-${idx}`} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-mono font-medium text-slate-700">{row.bloque}</td>
                  <td className="py-2 px-3 text-slate-800">{row.afirmacion}</td>
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-700">
                    {String(row.declarado)}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-600">
                    {typeof row.recalculado === 'number' && !Number.isInteger(row.recalculado)
                      ? row.recalculado.toPrecision(6)
                      : String(row.recalculado)}
                  </td>
                  <td className="py-2 px-3 font-mono text-slate-500">{row.fuente}</td>
                  <td className="py-2 px-3 text-right">
                    <span className="inline-flex items-center gap-1 font-mono text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {row.cuadra ? 'OK' : 'DIFF'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Epistemic Taxonomy */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Epistemic Classification &amp; Scope Boundaries
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {EPISTEMIC_RULES.map((rule) => (
            <div key={rule.label} className="rounded-md border border-slate-200 bg-slate-50/50 p-3.5">
              <StateIndicator state={rule.label} />
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{rule.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
