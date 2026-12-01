import React, { useEffect, useState } from 'react';
import { StateIndicator } from './StateIndicator';

interface BlockBData {
  summary: {
    n_casos: number;
    aciertos_1_muestra: number;
    falsos_positivos: number;
    falsos_negativos: number;
    casos_retardo_cero: number;
    retardo_cero_declarados_aligned: number;
    retardo_cero_declarados_warning: number;
    retardo_cero_declarados_misaligned: number;
    casos_con_ratio_superior_0_999: number;
    pearson_fp_rango: [number, number];
    pearson_aciertos_rango: [number, number];
    contrafactual_puerta_confianza: Array<{
      umbral: number;
      fp_retirados: number;
      fp_total: number;
      aciertos_perdidos: number;
      aciertos_total: number;
    }>;
    contrafactual_solape_alto: {
      detalle_ms: Array<{
        contenido: string;
        dur_s: number;
        ganador_libre_ms: number;
        ganador_solape_alto_ms: number;
      }>;
    };
    por_contenido: Record<string, { n: number; aciertos: number; fp: number; fn: number }>;
    alcance_solape_alto: {
      alcanzables_por_el_refinamiento: { libre: number; restringido: number };
      mejoran: number;
      empeoran: number;
      casos_fuera_de_alcance: number;
      tabla_por_duracion: Array<{
        dur_s: number;
        n_muestras: number;
        n_env: number;
        k_max_env: number;
        desplazamiento_max_ms: number;
      }>;
    };
  };
  lrAsymmetric: Record<string, unknown>;
  svgs: {
    pearson: string;
    nccPerc30s: string;
    nccVoz4s: string;
  };
  cases: {
    total: number;
    offset: number;
    limit: number;
    rows: Array<Record<string, string>>;
  };
}

export const BlockBPanel: React.FC = () => {
  const [data, setData] = useState<BlockBData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeSvg, setActiveSvg] = useState<'pearson' | 'perc30s' | 'voz4s'>('pearson');
  const [selectedTheta, setSelectedTheta] = useState<number>(0.35);

  // Case browser filters
  const [contenido, setContenido] = useState<string>('');
  const [clase, setClase] = useState<string>('');
  const [onlyFp, setOnlyFp] = useState<boolean>(false);
  const [offset, setOffset] = useState<number>(0);

  const loadBlockB = (params: {
    contenido?: string;
    clase?: string;
    onlyFp?: boolean;
    offset?: number;
  }) => {
    const q = new URLSearchParams();
    if (params.contenido) q.set('contenido', params.contenido);
    if (params.clase) q.set('clase', params.clase);
    if (params.onlyFp) q.set('onlyFp', 'true');
    q.set('offset', String(params.offset ?? 0));
    q.set('limit', '25');
    fetch(`/api/block-b?${q.toString()}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch((e) => setError((e as Error).message));
  };

  useEffect(() => {
    loadBlockB({ contenido: '', clase: '', onlyFp: false, offset: 0 });
  }, []);

  if (error) {
    return <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">{error}</div>;
  }
  if (!data) {
    return <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading Block B alignment diagnostics...</div>;
  }

  const s = data.summary;
  const thetaRow =
    s.contrafactual_puerta_confianza.find((r) => Math.abs(r.umbral - selectedTheta) < 0.01) ??
    s.contrafactual_puerta_confianza[3];

  const svgMarkup =
    activeSvg === 'pearson'
      ? data.svgs.pearson
      : activeSvg === 'perc30s'
        ? data.svgs.nccPerc30s
        : data.svgs.nccVoz4s;

  return (
    <div className="space-y-8">
      {/* Header & Metrics */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
              Block B · Alignment Diagnostics (Closed as Diagnostic — Unpatched)
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              Why the Verifier Reported MISALIGNED at True 0 ms Lag
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-3xl">
              780 synthetic cases (6 contents × 5 durations × 13 lags × 2 engines). The verifier has 0
              false negatives, but triggers 10 false positives because NCC surfaces tie within{' '}
              <code className="font-mono">3e-7</code> and classification ignores{' '}
              <code className="font-mono">alignment_confidence</code>.
            </p>
          </div>
          <div className="font-mono text-xs text-slate-500 whitespace-nowrap">
            hardened ≡ EVO (390/390 identical)
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-md border border-slate-200 p-3.5">
            <div className="text-[11px] font-mono text-slate-500">HITS (≤ 1 SAMPLE)</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {s.aciertos_1_muestra}
              <span className="text-xs font-normal text-slate-400"> / {s.n_casos}</span>
            </div>
          </div>
          <div className="rounded-md border border-slate-200 p-3.5">
            <div className="text-[11px] font-mono text-slate-500">FALSE POSITIVES</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
              {s.falsos_positivos}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 p-3.5">
            <div className="text-[11px] font-mono text-slate-500">FALSE NEGATIVES</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {s.falsos_negativos}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 p-3.5">
            <div className="text-[11px] font-mono text-slate-500">RATIO &gt; 0.999</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {s.casos_con_ratio_superior_0_999}
              <span className="text-xs font-normal text-slate-400"> / 780</span>
            </div>
          </div>
          <div className="rounded-md border border-slate-200 p-3.5">
            <div className="text-[11px] font-mono text-slate-500">PEARSON (FP)</div>
            <div className="mt-1 font-mono text-sm font-semibold text-rose-700 tabular-nums">
              {s.pearson_fp_rango[0].toFixed(4)} – {s.pearson_fp_rango[1].toFixed(4)}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 p-3.5">
            <div className="text-[11px] font-mono text-slate-500">PEARSON (HITS)</div>
            <div className="mt-1 font-mono text-sm font-semibold text-emerald-700 tabular-nums">
              {s.pearson_aciertos_rango[0].toFixed(4)} – {s.pearson_aciertos_rango[1].toFixed(4)}
            </div>
          </div>
        </div>

        {/* Content breakdown & L/R stereo limitation */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 overflow-x-auto">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Accuracy by Content Type (130 cases each)
            </h3>
            <table className="w-full text-left text-xs font-mono tabular-nums border border-slate-200">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 px-3 font-medium">Content</th>
                  <th className="py-2 px-3 font-medium text-right">Hits</th>
                  <th className="py-2 px-3 font-medium text-right">FP</th>
                  <th className="py-2 px-3 font-medium text-right">FN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.entries(s.por_contenido).map(([key, val]) => (
                  <tr key={key}>
                    <td className="py-2 px-3 text-slate-800">{key}</td>
                    <td className="py-2 px-3 text-right">
                      {val.aciertos} / {val.n}
                    </td>
                    <td className="py-2 px-3 text-right text-rose-700">{val.fp}</td>
                    <td className="py-2 px-3 text-right text-emerald-700">{val.fn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 rounded-md border border-slate-200 bg-slate-50 p-4 flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Mono Downmix Limitation: Asymmetric L/R Case
              </h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Testing <code className="font-mono">+10 ms</code> on L and <code className="font-mono">−10 ms</code> on R (20 s stereo): <code className="font-mono">mono_downmix</code> averages both channels into one intermediate value, failing to certify stereo alignment.
              </p>
              <div className="mt-3 space-y-1.5 font-mono text-xs tabular-nums">
                <div className="flex justify-between border-b border-slate-200 pb-1">
                  <span className="text-slate-600">Downmix verdict</span>
                  <span className="text-slate-900">−9.98 ms (WARNING)</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-1">
                  <span className="text-slate-600">Isolated L (true −10 ms)</span>
                  <span className="text-emerald-700">−9.98 ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Isolated R (true +10 ms)</span>
                  <span className="text-amber-700">+15.06 ms (+5.06 ms err)</span>
                </div>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-slate-500">
              Note: Correlation index uses opposite sign (delayed guide d &gt; 0 peaks at lag k = −d).
            </p>
          </div>
        </div>
      </section>

      {/* Two Measured (Unapplied) Counterfactual Proposals */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Two Measured Counterfactual Proposals (Not Applied to Source Engines)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Evaluated externally over the 780 recorded runs. Both require external validation on real music before modifying any engine.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Proposal 1: Confidence Gate */}
          <div className="rounded-md border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                1. Confidence Gate (alignment_confidence &lt; θ → AMBIGUOUS)
              </h3>
              <span className="font-mono text-xs text-blue-700">θ = {selectedTheta.toFixed(2)}</span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Any θ in <code className="font-mono">(0.067, 0.660)</code> removes 10/10 false positives with 0 lost hits. θ = 0.35 is exploratory only.
            </p>

            <div className="mt-3 flex flex-wrap gap-1">
              {s.contrafactual_puerta_confianza.map((row) => (
                <button
                  key={row.umbral}
                  type="button"
                  onClick={() => setSelectedTheta(row.umbral)}
                  className={`px-2.5 py-1 font-mono text-xs rounded border transition-colors ${
                    Math.abs(selectedTheta - row.umbral) < 0.01
                      ? 'border-blue-600 bg-blue-50 text-blue-800 font-medium'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {row.umbral.toFixed(2)}
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
              <div className="rounded bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-slate-500">FP Removed</div>
                <div className="mt-0.5 text-base font-semibold text-emerald-700">
                  {thetaRow.fp_retirados} / {thetaRow.fp_total}
                </div>
              </div>
              <div className="rounded bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-slate-500">Hits Lost</div>
                <div
                  className={`mt-0.5 text-base font-semibold ${
                    thetaRow.aciertos_perdidos === 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {thetaRow.aciertos_perdidos} / {thetaRow.aciertos_total}
                </div>
              </div>
            </div>
          </div>

          {/* Proposal 2: High Overlap >= 90% */}
          <div className="rounded-md border border-slate-200 p-4">
            <h3 className="text-sm font-semibold text-slate-900">
              2. Restrict Argmax to Overlap ≥ 90% (|k| ≤ 0.1 · N)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Bounds coarse stage search to ±10% of duration (±400 ms at 4 s, ±3000 ms at 30 s).
            </p>
            <div className="mt-3 grid grid-cols-3 gap-3 font-mono text-xs tabular-nums">
              <div className="rounded bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-slate-500">Coarse Reach</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900">
                  {s.alcance_solape_alto.alcanzables_por_el_refinamiento.libre} →{' '}
                  {s.alcance_solape_alto.alcanzables_por_el_refinamiento.restringido}
                </div>
              </div>
              <div className="rounded bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-slate-500">Improved / Worsened</div>
                <div className="mt-0.5 text-sm font-semibold text-emerald-700">
                  +{s.alcance_solape_alto.mejoran} / {s.alcance_solape_alto.empeoran}
                </div>
              </div>
              <div className="rounded bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-slate-500">Out of Bounds</div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900">
                  {s.alcance_solape_alto.casos_fuera_de_alcance} / 780
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Authentic Diagnostic SVG Figures */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Measured Diagnostic Figures (Phase 1B Artifacts)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Rendered directly from the laboratory SVG outputs (<code className="font-mono">fig_b_*.svg</code>).
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveSvg('pearson')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                activeSvg === 'pearson' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Pearson Separation Gap
            </button>
            <button
              type="button"
              onClick={() => setActiveSvg('perc30s')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                activeSvg === 'perc30s' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              NCC Curve (Percussive 30s)
            </button>
            <button
              type="button"
              onClick={() => setActiveSvg('voz4s')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                activeSvg === 'voz4s' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              NCC Curve (Harmonic Voice 4s)
            </button>
          </div>
        </div>

        <div
          className="mt-4 rounded-md border border-slate-200 bg-white p-4 svg-lab-frame overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      </section>

      {/* 780-Case Explorer */}
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              780-Case Alignment Matrix Explorer
            </h2>
            <p className="mt-1 text-xs font-mono text-slate-500">
              Showing {data.cases.rows.length} of {data.cases.total} matching cases (offset {data.cases.offset})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              value={contenido}
              onChange={(e) => {
                const v = e.target.value;
                setContenido(v);
                setOffset(0);
                loadBlockB({ contenido: v, clase, onlyFp, offset: 0 });
              }}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
            >
              <option value="">All contents</option>
              {Object.keys(s.por_contenido).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={clase}
              onChange={(e) => {
                const v = e.target.value;
                setClase(v);
                setOffset(0);
                loadBlockB({ contenido, clase: v, onlyFp, offset: 0 });
              }}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
            >
              <option value="">All classes</option>
              <option value="ALIGNED">ALIGNED</option>
              <option value="WARNING">WARNING</option>
              <option value="MISALIGNED">MISALIGNED</option>
            </select>

            <label className="inline-flex items-center gap-1.5 font-mono text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFp}
                onChange={(e) => {
                  const v = e.target.checked;
                  setOnlyFp(v);
                  setOffset(0);
                  loadBlockB({ contenido, clase, onlyFp: v, offset: 0 });
                }}
                className="accent-blue-600"
              />
              <span>Only False Positives</span>
            </label>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 px-3 font-medium">Motor</th>
                <th className="py-2 px-3 font-medium">Content</th>
                <th className="py-2 px-3 font-medium text-right">Dur (s)</th>
                <th className="py-2 px-3 font-medium text-right">True Lag (ms)</th>
                <th className="py-2 px-3 font-medium text-right">Est Lag (ms)</th>
                <th className="py-2 px-3 font-medium text-right">Pearson</th>
                <th className="py-2 px-3 font-medium text-right">Ratio Real/Max</th>
                <th className="py-2 px-3 font-medium">Class</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.cases.rows.map((r, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  <td className="py-1.5 px-3">{r.motor}</td>
                  <td className="py-1.5 px-3">{r.contenido}</td>
                  <td className="py-1.5 px-3 text-right">{r.dur_s}</td>
                  <td className="py-1.5 px-3 text-right">{Number(r.retardo_real_ms).toFixed(1)}</td>
                  <td className="py-1.5 px-3 text-right">{Number(r.lag_estimado_ms).toFixed(2)}</td>
                  <td className="py-1.5 px-3 text-right">
                    {Number(r.peak_pearson_refinado).toFixed(4)}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {Number(r.ratio_real_vs_max).toFixed(6)}
                  </td>
                  <td className="py-1.5 px-3">
                    <StateIndicator state={r.clase} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs font-mono">
          <button
            type="button"
            disabled={offset === 0}
            onClick={() => {
              const next = Math.max(0, offset - 25);
              setOffset(next);
              loadBlockB({ contenido, clase, onlyFp, offset: next });
            }}
            className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40 hover:bg-slate-50"
          >
            Previous
          </button>
          <span className="text-slate-500">
            Page {Math.floor(offset / 25) + 1} of {Math.max(1, Math.ceil(data.cases.total / 25))}
          </span>
          <button
            type="button"
            disabled={offset + 25 >= data.cases.total}
            onClick={() => {
              const next = offset + 25;
              setOffset(next);
              loadBlockB({ contenido, clase, onlyFp, offset: next });
            }}
            className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40 hover:bg-slate-50"
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
};
