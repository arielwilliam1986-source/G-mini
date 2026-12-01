import React, { useEffect, useState } from 'react';
import { Play, Plus, Trash2 } from 'lucide-react';
import type { VirtualFileFormItem } from '../types';
import { StateIndicator } from './StateIndicator';

export interface FixtureRunResponse {
  total: number;
  passed: number;
  results: Array<{
    caso: string;
    esperado: string;
    observado: string;
    formulas: string[];
    esperado_formulas: string[];
    n_grupos: number;
    pasa: boolean;
    nota: string;
    motivo: string;
    lrProof?: Record<string, number>;
  }>;
}

interface BlockDData {
  perfiles: {
    schema: string;
    perfiles: Array<{
      model_id: string;
      version: string;
      arbol?: string;
      procedencia: string;
      roles: Record<string, Array<{ regex: string; prioridad?: number; excluye?: string[] }>>;
    }>;
  };
  orchestratorReport: {
    auditoria: {
      lineas_totales: number;
      confirmados: number;
      total: number;
      hallazgos: Array<{
        id: string;
        afirmacion: string;
        linea: number | null;
        texto: string | null;
        confirmado: boolean;
      }>;
    };
    demos_original: Array<{
      demo: string;
      rc: number;
      n_pares: number;
      salidas: string[];
      esperado: string;
      observado: string;
    }>;
  };
  sr48Demo: Record<string, unknown>;
  manifests: {
    sep: Record<string, unknown>;
    genio: Record<string, unknown>;
  };
}

const WORKBENCH_PRESETS: Record<string, VirtualFileFormItem[]> = {
  real_manifest: [
    { rel: 'Mix.wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Simples/par1_roformer_instrum_only.wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Simples/par1_roformer_vocals_full.wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
  ],
  reverb_full: [
    { rel: 'Mix.wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/anvuew_[A].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/anvuew_[B].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/anvuew_Reverb [C].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/anvuew_Others [C].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/anvuew_[D].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/anvuew_[E].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
  ],
  c_conflict: [
    { rel: 'Mix.wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/sucial_[A].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/sucial_[C].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/sucial_Reverb [C].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/sucial_Others [C].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/sucial_[D].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
  ],
  sr_mismatch: [
    { rel: 'Mix.wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/sucial_[A].wav', sr: 48000, ch: 2, frames: 96000, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/sucial_[C].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
    { rel: 'Stems Masks Reverb Removal/sucial_[D].wav', sr: 44100, ch: 2, frames: 88200, subtype: 'FLOAT', corrupt: false, hasNaN: false },
  ],
};

interface BlockDPanelProps {
  fixtureRun: FixtureRunResponse | null;
  onRunFixtures: () => void;
  runningFixtures: boolean;
}

export const BlockDPanel: React.FC<BlockDPanelProps> = ({
  fixtureRun,
  onRunFixtures,
  runningFixtures,
}) => {
  const [data, setData] = useState<BlockDData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<'workbench' | 'fixtures' | 'audit' | 'profiles'>('workbench');

  // Workbench state
  const [files, setFiles] = useState<VirtualFileFormItem[]>(WORKBENCH_PRESETS.reverb_full);
  const [estrictoSubtype, setEstrictoSubtype] = useState<boolean>(true);
  const [mixNombre, setMixNombre] = useState<string>('Mix.wav');
  const [orchOut, setOrchOut] = useState<Record<string, unknown> | null>(null);
  const [orchLoading, setOrchLoading] = useState(false);

  useEffect(() => {
    fetch('/api/block-d')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch((e) => setError((e as Error).message));
  }, []);

  const evaluateCustom = async (
    nextFiles = files,
    strict = estrictoSubtype,
    mixName = mixNombre,
  ) => {
    setOrchLoading(true);
    try {
      const res = await fetch('/api/orchestrator/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: nextFiles,
          estrictoSubtype: strict,
          mixNombre: mixName.trim() || null,
        }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      setOrchOut(json);
    } finally {
      setOrchLoading(false);
    }
  };

  useEffect(() => {
    evaluateCustom(WORKBENCH_PRESETS.reverb_full, true, 'Mix.wav');
  }, []);

  useEffect(() => {
    if (fixtureRun && subTab !== 'fixtures') {
      // keep user choice unless explicitly triggered from top bar
    }
  }, [fixtureRun, subTab]);

  if (error) {
    return <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">{error}</div>;
  }
  if (!data) {
    return <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading Block D orchestrator artifacts...</div>;
  }

  const lrFixture = fixtureRun?.results.find((r) => r.caso === '15_lr_asimetrico_gt');

  return (
    <div className="space-y-8">
      {/* Header + Sub-Navigation */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
              Block D · Semantic-Profile Residual Orchestrator
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              9-Phase Orchestrator Workbench &amp; Original Engine Audit
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-3xl">
              Replaces hardcoded model names, <code className="font-mono">listdir</code> first-match,
              silent <code className="font-mono">min_len</code> cropping, and forced Mix sample rates
              with data-driven JSON profiles and strict per-formula validation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-100 p-1">
            {(
              [
                ['workbench', '9-Phase Workbench'],
                ['fixtures', `27 Fixtures${fixtureRun ? ` (${fixtureRun.passed}/${fixtureRun.total})` : ''}`],
                ['audit', '16 Defects & 8 Demos'],
                ['profiles', 'Profiles & Manifests'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  subTab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* TAB 1: Interactive 9-Phase Orchestrator Workbench */}
      {subTab === 'workbench' && (
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Interactive 9-Phase TypeScript Orchestrator
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Policy: no first-match · no cropping · no resampling · no mono/stereo conversion · never sums C_aggregate with split subcomponents.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['real_manifest', 'Preset: Real Manifest Pair'],
                  ['reverb_full', 'Preset: Reverb A–E Split C'],
                  ['c_conflict', 'Preset: C Conflict (AMBIGUOUS)'],
                  ['sr_mismatch', 'Preset: 48 kHz Mismatch'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    const next = WORKBENCH_PRESETS[key];
                    setFiles(next);
                    evaluateCustom(next, estrictoSubtype, mixNombre);
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Virtual File Tree Editor */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5 font-mono text-slate-700">
                    <span>--mix</span>
                    <input
                      type="text"
                      value={mixNombre}
                      onChange={(e) => setMixNombre(e.target.value)}
                      className="w-28 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-mono text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={estrictoSubtype}
                      onChange={(e) => setEstrictoSubtype(e.target.checked)}
                      className="accent-blue-600"
                    />
                    <span>strict_subtype</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((prev) => [
                        ...prev,
                        {
                          rel: 'Stems Masks Simples/par2_mdxb_instrum_only.wav',
                          sr: 44100,
                          ch: 2,
                          frames: 88200,
                          subtype: 'FLOAT',
                          corrupt: false,
                          hasNaN: false,
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => evaluateCustom()}
                    disabled={orchLoading}
                    className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{orchLoading ? 'Evaluating...' : 'Evaluate Tree'}</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 px-2 font-medium">Relative Path</th>
                      <th className="py-2 px-2 font-medium">SR</th>
                      <th className="py-2 px-2 font-medium">Ch</th>
                      <th className="py-2 px-2 font-medium">Frames</th>
                      <th className="py-2 px-2 font-medium">Subtype</th>
                      <th className="py-2 px-2 font-medium">Flags</th>
                      <th className="py-2 px-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {files.map((f, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-2">
                          <input
                            type="text"
                            value={f.rel}
                            onChange={(e) => {
                              const next = [...files];
                              next[idx] = { ...f, rel: e.target.value };
                              setFiles(next);
                            }}
                            className="w-64 rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <select
                            value={f.sr}
                            onChange={(e) => {
                              const next = [...files];
                              next[idx] = { ...f, sr: Number(e.target.value) };
                              setFiles(next);
                            }}
                            className="rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                          >
                            <option value={44100}>44100</option>
                            <option value={48000}>48000</option>
                          </select>
                        </td>
                        <td className="py-1.5 px-2">
                          <select
                            value={f.ch}
                            onChange={(e) => {
                              const next = [...files];
                              next[idx] = { ...f, ch: Number(e.target.value) };
                              setFiles(next);
                            }}
                            className="rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                          >
                            <option value={2}>2</option>
                            <option value={1}>1</option>
                          </select>
                        </td>
                        <td className="py-1.5 px-2">
                          <input
                            type="number"
                            value={f.frames}
                            onChange={(e) => {
                              const next = [...files];
                              next[idx] = { ...f, frames: Number(e.target.value) };
                              setFiles(next);
                            }}
                            className="w-20 rounded border border-slate-300 px-1.5 py-1 text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-2">
                          <select
                            value={f.subtype}
                            onChange={(e) => {
                              const next = [...files];
                              next[idx] = { ...f, subtype: e.target.value };
                              setFiles(next);
                            }}
                            className="rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                          >
                            <option value="FLOAT">FLOAT</option>
                            <option value="PCM_16">PCM_16</option>
                          </select>
                        </td>
                        <td className="py-1.5 px-2 whitespace-nowrap">
                          <label className="mr-2 inline-flex items-center gap-1 text-[11px]">
                            <input
                              type="checkbox"
                              checked={f.corrupt}
                              onChange={(e) => {
                                const next = [...files];
                                next[idx] = { ...f, corrupt: e.target.checked };
                                setFiles(next);
                              }}
                            />
                            <span>corrupt</span>
                          </label>
                          <label className="inline-flex items-center gap-1 text-[11px]">
                            <input
                              type="checkbox"
                              checked={f.hasNaN}
                              onChange={(e) => {
                                const next = [...files];
                                next[idx] = { ...f, hasNaN: e.target.checked };
                                setFiles(next);
                              }}
                            />
                            <span>NaN</span>
                          </label>
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove file"
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Manifest Output */}
            <div className="lg:col-span-5 rounded-md border border-slate-200 bg-slate-50 p-4 flex flex-col">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-mono text-xs font-semibold text-slate-800">
                  manifest_orquestador.json (Live Output)
                </span>
                {orchOut && <StateIndicator state={String(orchOut.estado)} />}
              </div>
              <pre className="mt-3 max-h-[420px] overflow-auto rounded border border-slate-200 bg-white p-3 font-mono text-[11px] text-slate-700 whitespace-pre-wrap">
                {orchOut ? JSON.stringify(orchOut, null, 2) : 'Click Evaluate Tree to execute...'}
              </pre>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: Live 27-Fixture Matrix */}
      {subTab === 'fixtures' && (
        <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Deterministic 27-Fixture Specification Suite (Live Execution)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Synthesizes stereo 44.1 kHz FLOAT buffers (M = V + I, seed 20261117, L-only Hanning pulse) and executes all 27 cases through the TypeScript orchestrator.
              </p>
            </div>
            <button
              type="button"
              onClick={onRunFixtures}
              disabled={runningFixtures}
              className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{runningFixtures ? 'Running...' : 'Re-run All 27 Fixtures'}</span>
            </button>
          </div>

          {lrFixture?.lrProof && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 rounded-md border border-slate-200 bg-slate-50 p-4 font-mono text-xs tabular-nums">
              <div>
                <div className="text-slate-500">max|SDV1 − V_true| (L/R intact)</div>
                <div className="mt-1 text-base font-semibold text-emerald-700">
                  {lrFixture.lrProof.max_abs_SDV1_menos_Vtrue.toExponential(2)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">max|SDI1 − I_true| (L/R intact)</div>
                <div className="mt-1 text-base font-semibold text-emerald-700">
                  {lrFixture.lrProof.max_abs_SDI1_menos_Itrue.toExponential(2)}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Error if L/R were swapped</div>
                <div className="mt-1 text-base font-semibold text-rose-700">
                  {lrFixture.lrProof.max_abs_si_se_intercambiaran_LR.toFixed(3)}
                </div>
              </div>
            </div>
          )}

          {fixtureRun ? (
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">Fixture</th>
                    <th className="py-2 px-3 font-medium">Expected</th>
                    <th className="py-2 px-3 font-medium">Observed</th>
                    <th className="py-2 px-3 font-medium">Formulas Generated</th>
                    <th className="py-2 px-3 font-medium text-right">Groups</th>
                    <th className="py-2 px-3 font-medium text-right">Pass</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fixtureRun.results.map((r) => (
                    <tr key={r.caso} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-slate-900">
                        <div>{r.caso}</div>
                        {r.nota && <div className="font-sans text-[11px] text-slate-500">{r.nota}</div>}
                      </td>
                      <td className="py-2 px-3">
                        <StateIndicator state={r.esperado} />
                      </td>
                      <td className="py-2 px-3">
                        <StateIndicator state={r.observado} />
                      </td>
                      <td className="py-2 px-3 text-slate-700">
                        {r.formulas.length > 0 ? r.formulas.join(', ') : '—'}
                      </td>
                      <td className="py-2 px-3 text-right">{r.n_grupos}</td>
                      <td className="py-2 px-3 text-right">
                        <StateIndicator state={r.pasa ? 'PASS' : 'FAIL'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded border border-slate-200 p-6 text-xs text-slate-600">
              Click "Run 27 Fixtures" to execute the full live suite.
            </div>
          )}
        </section>
      )}

      {/* TAB 3: 16 Verified Audit Defects & 8 Demos */}
      {subTab === 'audit' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Line-by-Line Audit of Original <code className="font-mono">orquestador_maestro.py</code> ({data.orchestratorReport.auditoria.confirmados}/{data.orchestratorReport.auditoria.total} Confirmed)
            </h2>
            <div className="mt-4 overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">ID</th>
                    <th className="py-2 px-3 font-medium">Line</th>
                    <th className="py-2 px-3 font-medium">Verified Behavior</th>
                    <th className="py-2 px-3 font-medium">Code Snippet</th>
                    <th className="py-2 px-3 font-medium text-right">Confirmed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.orchestratorReport.auditoria.hallazgos.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-medium text-slate-800">{h.id}</td>
                      <td className="py-2 px-3 font-mono text-slate-500">{h.linea ?? '—'}</td>
                      <td className="py-2 px-3 text-slate-800">{h.afirmacion}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-600 max-w-md truncate">
                        {h.texto ?? '—'}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <StateIndicator state={h.confirmado ? 'OK' : 'NO'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              8 Empirical Demos Executing Original Orchestrator (All Exited rc=0)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              In demo <code className="font-mono">f_sr_distinta_48000_vs_44100</code>, 7,800 samples (0.1625 s) were silently dropped and the output played 8.13% lower in pitch with <code className="font-mono">rc=0</code>.
            </p>
            <div className="mt-4 overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left text-xs font-mono tabular-nums">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">Demo Scenario</th>
                    <th className="py-2 px-3 font-medium">Exit Code</th>
                    <th className="py-2 px-3 font-medium">Pairs</th>
                    <th className="py-2 px-3 font-medium">Expected Trap</th>
                    <th className="py-2 px-3 font-medium">Observed Output</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.orchestratorReport.demos_original.map((d) => (
                    <tr key={d.demo} className="hover:bg-slate-50">
                      <td className="py-2 px-3 text-slate-900">{d.demo}</td>
                      <td className="py-2 px-3">rc={d.rc}</td>
                      <td className="py-2 px-3">{d.n_pares}</td>
                      <td className="py-2 px-3 font-sans text-slate-600">{d.esperado}</td>
                      <td className="py-2 px-3 text-slate-700 max-w-md truncate">{d.observado}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: Semantic Profiles & Real Manifests */}
      {subTab === 'profiles' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Semantic Profiles (<code className="font-mono">perfiles_orquestador.json</code>)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Adding a new model requires only a JSON profile entry—calculation code never references model names.
            </p>
            <pre className="mt-4 max-h-[520px] overflow-auto rounded border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
              {JSON.stringify(data.perfiles, null, 2)}
            </pre>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Original Project Manifests (Real Naming Evidence)
            </h2>
            <div>
              <div className="text-xs font-mono font-medium text-slate-700 mb-1">
                MANIFEST_SEP_SDV-SDI.json
              </div>
              <pre className="max-h-60 overflow-auto rounded border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
                {JSON.stringify(data.manifests.sep, null, 2)}
              </pre>
            </div>
            <div>
              <div className="text-xs font-mono font-medium text-slate-700 mb-1">
                manifest_genio.json
              </div>
              <pre className="max-h-60 overflow-auto rounded border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
                {JSON.stringify(data.manifests.genio, null, 2)}
              </pre>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
