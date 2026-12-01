import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ConsensusSimResult } from '../types';
import { StateIndicator } from './StateIndicator';

interface BlockAData {
  inventory: Record<
    string,
    {
      fichero: string;
      sha256: string;
      n_lineas: number;
      cli_consensus_linea: number | null;
      cli_consensus_order_linea: number | null;
      CONSENSUS_METHODS?: { linea: number; texto: string };
      CONSENSUS_ORDERS?: { linea: number; texto: string };
      bloque_metodos_iguales?: number | null;
      bloque_metodos_iguales_texto?: string[];
    }
  >;
  verdicts: Array<{
    motor: string;
    order: string | null;
    n_ejecutados_ok: number;
    n_salidas_distintas_sdv: number;
    metodos: string[];
    llega_a_operacion: boolean;
    max_abs_entre_metodos_sdv: number;
  }>;
  methodNote: Record<string, unknown>;
  grid: Array<Record<string, string>>;
  complex: Array<Record<string, string>>;
}

export const BlockAPanel: React.FC = () => {
  const [data, setData] = useState<BlockAData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tableTab, setTableTab] = useState<'grid' | 'complex'>('grid');

  // Interactive consensus simulator controls
  const [simK, setSimK] = useState<number>(3);
  const [simModel, setSimModel] = useState<string>('outlier_1');
  const [simOrder, setSimOrder] = useState<'magnitudes_first' | 'masks_first'>('masks_first');
  const [simBeta, setSimBeta] = useState<number>(1.0);
  const [simResult, setSimResult] = useState<ConsensusSimResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => {
    fetch('/api/block-a')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch((e) => setError((e as Error).message));
  }, []);

  const runSimulation = async (k = simK, model = simModel, order = simOrder, beta = simBeta) => {
    setSimLoading(true);
    try {
      const res = await fetch('/api/consensus/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ K: k, model, order, beta }),
      });
      const json = (await res.json()) as ConsensusSimResult;
      setSimResult(json);
    } finally {
      setSimLoading(false);
    }
  };

  useEffect(() => {
    runSimulation(3, 'outlier_1', 'masks_first', 1.0);
  }, []);

  if (error) {
    return <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">{error}</div>;
  }
  if (!data) {
    return <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading Block A consensus datasets...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Summary & E2E Verdict Table */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
              Block A · Consensus Validation
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              Which Consensus Options Actually Alter Audio Output?
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-3xl">
              End-to-end execution of the 4 source engines with K=3 independent guides (4 s, 44.1 kHz).
              Because libsndfile embeds a timestamped <code className="font-mono">PEAK</code> chunk at byte
              offset 60, equality is verified on decoded <code className="font-mono">float32</code> arrays rather than file SHA-256.
            </p>
          </div>
          <div className="font-mono text-xs text-slate-500 whitespace-nowrap">
            hardened ≡ EVO in both orders
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 font-mono text-slate-500">
                <th className="py-2 pr-4 font-medium">Engine</th>
                <th className="py-2 px-3 font-medium">Consensus Order</th>
                <th className="py-2 px-3 font-medium text-right">Distinct Outputs</th>
                <th className="py-2 px-3 font-medium text-right">max|Δ| Audio (SDV)</th>
                <th className="py-2 pl-3 font-medium text-right">Reaches Operation?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {data.verdicts.map((v, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{v.motor}</td>
                  <td className="py-2.5 px-3 text-slate-700">{v.order ?? '— (no order)'}</td>
                  <td className="py-2.5 px-3 text-right text-slate-800">
                    {v.n_salidas_distintas_sdv} / {v.n_ejecutados_ok}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-800">
                    {v.max_abs_entre_metodos_sdv === 0
                      ? '0.0 (exact)'
                      : v.max_abs_entre_metodos_sdv.toExponential(3)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <StateIndicator state={v.llega_a_operacion ? 'YES' : 'NO'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Code collapse callout */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold text-slate-800">
              Verified Source Defect: magnitudes_first Object Aliasing
            </div>
            <p className="mt-1 text-xs text-slate-600">
              In <code className="font-mono">hardened_3.1.1</code> (l.1540–1544) and{' '}
              <code className="font-mono">EVO</code> (l.1650–1654), all three consensus dictionary keys
              point to the identical <code className="font-mono">Mv_consensus</code> array, and the
              write loop skips non-default methods.
            </p>
            <pre className="mt-2 overflow-x-auto rounded bg-white border border-slate-200 p-2.5 font-mono text-[11px] text-slate-700">
{`consensus = {
  "weighted_mean": Mv_consensus,
  "median": Mv_consensus,
  "confidence_weighted_mean": Mv_consensus
}`}
            </pre>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-semibold text-slate-800">
              Taxonomy Collision Across Versions
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
              <li>
                <span className="font-mono font-medium text-slate-800">v3 (l.643):</span>{' '}
                <code className="font-mono">magnitudes_first</code> is a complex STFT method (median
                of magnitudes + phase of complex mean).
              </li>
              <li>
                <span className="font-mono font-medium text-slate-800">hardened / EVO (l.127):</span>{' '}
                <code className="font-mono">magnitudes_first</code> is a pipeline stage order, not a method.
              </li>
              <li>
                <span className="font-mono font-medium text-slate-800">mqr (l.3371):</span> always
                computes all 3 methods; <code className="font-mono">--consensus</code> only selects which candidate is written to disk.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Interactive Mask Consensus Simulator */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live Mask Consensus Simulator (hardened / EVO Formulas)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Executes <code className="font-mono">dis = std(masks)</code>,{' '}
              <code className="font-mono">c_k = 1 − mean|m_k − m_j|</code>, and{' '}
              <code className="font-mono">w_k = clip(c_k, 1e-6)^β</code> on 512 synthetic T-F bins.
            </p>
          </div>
          <button
            type="button"
            onClick={() => runSimulation()}
            disabled={simLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${simLoading ? 'animate-spin' : ''}`} />
            <span>Recompute</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4 rounded-md border border-slate-200 bg-slate-50 p-4">
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Guides (K)</span>
            <select
              value={simK}
              onChange={(e) => {
                const k = Number(e.target.value);
                setSimK(k);
                runSimulation(k, simModel, simOrder, simBeta);
              }}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            >
              {[2, 3, 5, 7].map((k) => (
                <option key={k} value={k}>
                  K = {k} {k === 2 ? '(algebraic collapse)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-medium text-slate-700">Error Model</span>
            <select
              value={simModel}
              onChange={(e) => {
                const m = e.target.value;
                setSimModel(m);
                runSimulation(simK, m, simOrder, simBeta);
              }}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            >
              <option value="independiente">Independent Gaussian</option>
              <option value="correlacionado">Correlated (ρ=0.9)</option>
              <option value="outlier_1">1 Outlier Guide</option>
              <option value="outlier_2">2 Outlier Guides</option>
              <option value="mayoria_degradada">Degraded Majority</option>
              <option value="escalas">Asymmetric Scales</option>
              <option value="polaridad">Inverted Polarity</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-medium text-slate-700">Consensus Order</span>
            <select
              value={simOrder}
              onChange={(e) => {
                const o = e.target.value as 'magnitudes_first' | 'masks_first';
                setSimOrder(o);
                runSimulation(simK, simModel, o, simBeta);
              }}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            >
              <option value="masks_first">masks_first (active)</option>
              <option value="magnitudes_first">magnitudes_first (default/aliased)</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-medium text-slate-700">Confidence β ({simBeta.toFixed(1)})</span>
            <input
              type="range"
              min="0.5"
              max="3.0"
              step="0.5"
              value={simBeta}
              onChange={(e) => {
                const b = Number(e.target.value);
                setSimBeta(b);
                runSimulation(simK, simModel, simOrder, b);
              }}
              className="mt-2.5 w-full accent-blue-600"
            />
          </label>
        </div>

        {simResult && (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">3 METHODS IDENTICAL?</div>
              <div className="mt-1">
                <StateIndicator state={simResult.identical_all_3 ? 'TRUE' : 'FALSE'} />
              </div>
            </div>
            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">max|WM − CWM|</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {simResult.max_abs_wm_vs_cwm.toFixed(4)}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">MAE (WM / MED / CWM)</div>
              <div className="mt-1 font-mono text-xs font-medium text-slate-800 tabular-nums">
                {simResult.mae_wm.toFixed(4)} / {simResult.mae_med.toFixed(4)} / {simResult.mae_cwm.toFixed(4)}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">MEAN c_k</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {simResult.c_k_media.toFixed(4)}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">MIN c_k (FLOOR 1e-6)</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {simResult.c_k_min.toFixed(4)}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">NEGATIVE c_k %</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {simResult.c_k_negativos_pct.toFixed(1)}%
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Recorded Grids (36 mask rows + 44 complex rows) */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recorded Consensus Sweep Datasets (Unordered)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Full MAE &amp; phase-error measurements published without ranking or declaring a winning method.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTableTab('grid')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                tableTab === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Mask Domain ({data.grid.length} configs)
            </button>
            <button
              type="button"
              onClick={() => setTableTab('complex')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                tableTab === 'complex' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Complex STFT v3 ({data.complex.length} configs)
            </button>
          </div>
        </div>

        <div className="mt-4 max-h-96 overflow-auto border border-slate-200 rounded-md">
          {tableTab === 'grid' ? (
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 px-3 font-medium">K</th>
                  <th className="py-2 px-3 font-medium">Model</th>
                  <th className="py-2 px-3 font-medium">3 Identical</th>
                  <th className="py-2 px-3 font-medium text-right">max|WM−CWM|</th>
                  <th className="py-2 px-3 font-medium text-right">MAE WM</th>
                  <th className="py-2 px-3 font-medium text-right">MAE Med</th>
                  <th className="py-2 px-3 font-medium text-right">MAE CWM</th>
                  <th className="py-2 px-3 font-medium text-right">min(c_k)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.grid.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-1.5 px-3">{r.K}</td>
                    <td className="py-1.5 px-3 text-slate-800">{r.modelo}</td>
                    <td className="py-1.5 px-3">{r.identicos_3}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.max_abs_wm_vs_cwm).toFixed(4)}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.mae_wm).toFixed(4)}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.mae_med).toFixed(4)}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.mae_cwm).toFixed(4)}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.c_k_min).toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 px-3 font-medium">K</th>
                  <th className="py-2 px-3 font-medium">Model</th>
                  <th className="py-2 px-3 font-medium text-right">Phase mag_first (°)</th>
                  <th className="py-2 px-3 font-medium text-right">Phase mean (°)</th>
                  <th className="py-2 px-3 font-medium text-right">Phase median (°)</th>
                  <th className="py-2 px-3 font-medium text-right">Phase median_ri (°)</th>
                  <th className="py-2 px-3 font-medium text-right">max diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.complex.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="py-1.5 px-3">{r.K}</td>
                    <td className="py-1.5 px-3 text-slate-800">{r.modelo}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.fase_deg_magnitudes_first).toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.fase_deg_mean).toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.fase_deg_median).toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.fase_deg_median_ri).toFixed(2)}</td>
                    <td className="py-1.5 px-3 text-right">{Number(r.max_dif_entre_metodos).toExponential(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
