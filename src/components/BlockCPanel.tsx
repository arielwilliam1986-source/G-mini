import React, { useEffect, useState } from 'react';
import type { FormulaEvalResult } from '../types';
import { StateIndicator } from './StateIndicator';

interface BlockCData {
  audit: {
    fichero: string;
    n_lineas: number;
    formulas: Record<string, string>;
    busqueda_sdi_f2: {
      patrones: string[];
      SDI_F2_presente: boolean;
      conclusion: string;
    };
  };
  guards: Array<{
    caso: string;
    rc: number;
    stdout: string;
    stderr: string;
    out_existe: boolean;
  }>;
  complementarityBranches: Array<{
    rama: string;
    snr_db: number;
    rms_e: number;
    max_abs_e: number;
    complementaria_umbral_100dB: boolean;
  }>;
  complementarityTrivial: Array<{
    caso: string;
    snr_e_db: number;
    max_abs_e: number;
    complementaria_100dB: boolean;
    separacion_real: string;
  }>;
  complementarityDegraded: Array<{
    caso: string;
    snr_e_db: number;
    rms_e: number;
    max_abs_e: number;
    complementaria_100dB: boolean;
  }>;
  deltaIdentityResidual: Array<{
    caso: string;
    max_abs_residuo: number;
    max_abs_residuo_menos_e_id: number;
    rms_e_id: number;
    identidad_exacta: boolean;
  }>;
}

export const BlockCPanel: React.FC = () => {
  const [data, setData] = useState<BlockCData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedGuardIdx, setSelectedGuardIdx] = useState<number>(4); // longitudes_allow_crop default highlight

  // Live mix_delta evaluator controls
  const [trivialMode, setTrivialMode] = useState<'none' | 'all_mix_sdv' | 'all_mix_sdi'>('none');
  const [guideScaleNorm, setGuideScaleNorm] = useState<number>(1.0);
  const [guideNoiseNorm, setGuideNoiseNorm] = useState<number>(0.0);
  const [idLagSamples, setIdLagSamples] = useState<number>(0);
  const [idInvertPolarity, setIdInvertPolarity] = useState<boolean>(false);
  const [evalRes, setEvalRes] = useState<FormulaEvalResult | null>(null);

  useEffect(() => {
    fetch('/api/block-c')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch((e) => setError((e as Error).message));
  }, []);

  const runEval = async (
    tMode = trivialMode,
    scale = guideScaleNorm,
    noise = guideNoiseNorm,
    lag = idLagSamples,
    pol = idInvertPolarity,
  ) => {
    const res = await fetch('/api/formula/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gain: 0.5,
        guideScaleNorm: scale,
        guideNoiseNorm: noise,
        idLagSamples: lag,
        idInvertPolarity: pol,
        trivialMode: tMode,
      }),
    });
    const json = (await res.json()) as FormulaEvalResult;
    setEvalRes(json);
  };

  useEffect(() => {
    runEval('none', 1.0, 0.0, 0, false);
  }, []);

  if (error) {
    return <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">{error}</div>;
  }
  if (!data) {
    return <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading Block C formula audit...</div>;
  }

  const guard = data.guards[selectedGuardIdx] ?? data.guards[0];

  return (
    <div className="space-y-8">
      {/* SDI_F2 & Exact Formulas */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
              Block C · Formula Audit (mix_delta.py &amp; SDI_F2)
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              SDI_F2 Absence, Complementarity Fallacy &amp; Exact Identity Residual
            </h1>
          </div>
          <StateIndicator state="UNKNOWN" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-md border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">SDI_F2 Codebase Search</span>
              <StateIndicator state="NOT_IMPLEMENTED" />
            </div>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              {data.audit.busqueda_sdi_f2.conclusion}. Searched across all 10 immutable sources and manifests for{' '}
              {data.audit.busqueda_sdi_f2.patrones.map((p) => (
                <code key={p} className="font-mono mx-1 text-slate-800">
                  {p}
                </code>
              ))}
              — 0 occurrences. Not reconstructed by inference.
            </p>
            <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3">
              {Object.entries(data.audit.formulas).map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="text-slate-500">{k}</span>
                  <code className="font-mono text-blue-700 text-right">{v}</code>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Proof: Complementarity (e = 0) Does Not Prove Separation
              </h3>
              <table className="w-full text-left text-xs font-mono tabular-nums border border-slate-200">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">Scenario</th>
                    <th className="py-2 px-3 font-medium text-right">SNR(e) dB</th>
                    <th className="py-2 px-3 font-medium">≥ 100 dB</th>
                    <th className="py-2 px-3 font-medium">Actual Separation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.complementarityTrivial.map((row) => (
                    <tr key={row.caso}>
                      <td className="py-2 px-3 text-slate-800">{row.caso}</td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-900">
                        {row.snr_e_db.toFixed(2)} dB
                      </td>
                      <td className="py-2 px-3">{row.complementaria_100dB ? 'Yes' : 'No'}</td>
                      <td className="py-2 px-3 text-slate-700">{row.separacion_real}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Degraded Guides Prove Complementarity Depends on Guides, Not Branch
              </h3>
              <table className="w-full text-left text-xs font-mono tabular-nums border border-slate-200">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">Guide Quality (v3 normal)</th>
                    <th className="py-2 px-3 font-medium text-right">SNR(e) dB</th>
                    <th className="py-2 px-3 font-medium text-right">max|e|</th>
                    <th className="py-2 px-3 font-medium">≥ 100 dB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.complementarityDegraded.map((row) => (
                    <tr key={row.caso}>
                      <td className="py-2 px-3 text-slate-800">{row.caso}</td>
                      <td className="py-2 px-3 text-right">{row.snr_e_db.toFixed(2)} dB</td>
                      <td className="py-2 px-3 text-right">{row.max_abs_e.toExponential(2)}</td>
                      <td className="py-2 px-3">
                        <StateIndicator state={row.complementaria_100dB ? 'PASS' : 'NO'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Live mix_delta Identity & Residual Lab */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Live Algebraic Identity Verifier: Residual ≡ e_id = SDV_id + SDI_id − Mix
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Perturb guide scaling, noise, identity lag, or polarity inversion on deterministic signals and verify{' '}
          <code className="font-mono">max|residuo − e_id| === 0</code>.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-5 rounded-md border border-slate-200 bg-slate-50 p-4">
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Trivial Control</span>
            <select
              value={trivialMode}
              onChange={(e) => {
                const v = e.target.value as 'none' | 'all_mix_sdv' | 'all_mix_sdi';
                setTrivialMode(v);
                runEval(v, guideScaleNorm, guideNoiseNorm, idLagSamples, idInvertPolarity);
              }}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
            >
              <option value="none">Normal separation</option>
              <option value="all_mix_sdv">SDV=Mix, SDI=0 (null sep)</option>
              <option value="all_mix_sdi">SDV=0, SDI=Mix (null sep)</option>
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-medium text-slate-700">
              Normal Guide Scale ({guideScaleNorm.toFixed(2)}×)
            </span>
            <input
              type="range"
              min="0.5"
              max="1.2"
              step="0.1"
              value={guideScaleNorm}
              onChange={(e) => {
                const v = Number(e.target.value);
                setGuideScaleNorm(v);
                runEval(trivialMode, v, guideNoiseNorm, idLagSamples, idInvertPolarity);
              }}
              className="mt-2.5 w-full accent-blue-600"
            />
          </label>

          <label className="block text-xs">
            <span className="font-medium text-slate-700">
              Normal Noise σ ({guideNoiseNorm.toFixed(3)})
            </span>
            <input
              type="range"
              min="0"
              max="0.05"
              step="0.005"
              value={guideNoiseNorm}
              onChange={(e) => {
                const v = Number(e.target.value);
                setGuideNoiseNorm(v);
                runEval(trivialMode, guideScaleNorm, v, idLagSamples, idInvertPolarity);
              }}
              className="mt-2.5 w-full accent-blue-600"
            />
          </label>

          <label className="block text-xs">
            <span className="font-medium text-slate-700">
              Identity Lag ({idLagSamples} samples)
            </span>
            <input
              type="range"
              min="0"
              max="220"
              step="22"
              value={idLagSamples}
              onChange={(e) => {
                const v = Number(e.target.value);
                setIdLagSamples(v);
                runEval(trivialMode, guideScaleNorm, guideNoiseNorm, v, idInvertPolarity);
              }}
              className="mt-2.5 w-full accent-blue-600"
            />
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={idInvertPolarity}
              onChange={(e) => {
                const v = e.target.checked;
                setIdInvertPolarity(v);
                runEval(trivialMode, guideScaleNorm, guideNoiseNorm, idLagSamples, v);
              }}
              className="accent-blue-600"
            />
            <span>Invert Identity Polarity</span>
          </label>
        </div>

        {evalRes && (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">SNR(e_norm)</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {evalRes.snr_e_norm_db.toFixed(2)} dB
              </div>
              <div className="mt-1">
                <StateIndicator state={evalRes.complementaria_100dB ? 'PASS' : 'NO'} />
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">max|residuo|</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {evalRes.max_abs_residuo.toExponential(3)}
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">max|e_id|</div>
              <div className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                {evalRes.max_abs_e_id.toExponential(3)}
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">max|residuo − e_id|</div>
              <div className="mt-1 font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                {evalRes.max_abs_residuo_menos_e_id.toExponential(2)}
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-mono text-slate-500">IDENTITY EXACT?</div>
              <div className="mt-1">
                <StateIndicator state={evalRes.identidad_exacta_con_e_id ? 'TRUE' : 'FALSE'} />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 11 CLI Guard Tests */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          mix_delta.py Edge-Case &amp; Guard Tests (11 Scenarios)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Highlights two unpatched gaps: <code className="font-mono">--allow-crop</code> fails when{' '}
          <code className="font-mono">SDV_id</code> exists (compares against pre-crop length), and inverted polarity passes silently with <code className="font-mono">rc=0</code>.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 divide-y divide-slate-100 border border-slate-200 rounded-md overflow-hidden">
            {data.guards.map((g, idx) => (
              <button
                key={g.caso}
                type="button"
                onClick={() => setSelectedGuardIdx(idx)}
                className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between text-xs font-mono transition-colors ${
                  idx === selectedGuardIdx
                    ? 'bg-blue-50 text-blue-900 font-medium'
                    : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{g.caso}</span>
                <span className="text-slate-500">rc={g.rc} · {g.out_existe ? 'out' : 'no-out'}</span>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7 rounded-md border border-slate-200 bg-slate-50 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-slate-900">{guard.caso}</span>
              <span className="font-mono text-xs text-slate-600">
                exit={guard.rc} · output_written={String(guard.out_existe)}
              </span>
            </div>
            {guard.stdout && (
              <div>
                <div className="text-[11px] font-mono uppercase text-slate-500 mb-1">stdout</div>
                <pre className="max-h-48 overflow-auto rounded border border-slate-200 bg-white p-3 font-mono text-[11px] text-slate-700 whitespace-pre-wrap">
                  {guard.stdout}
                </pre>
              </div>
            )}
            {guard.stderr && (
              <div>
                <div className="text-[11px] font-mono uppercase text-rose-600 mb-1">stderr</div>
                <pre className="max-h-40 overflow-auto rounded border border-rose-200 bg-rose-50 p-3 font-mono text-[11px] text-rose-800 whitespace-pre-wrap">
                  {guard.stderr}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
