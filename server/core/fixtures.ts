import {
  ejecutarOrquestador,
  type ProfilesDocument,
  type VirtualAudioBuffer,
  type VirtualFileInput,
} from './orchestrator.ts';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randn(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
}

/**
 * Generates deterministic stereo signals (44100 Hz, 2.0 s or custom frames)
 * matching Phase 1B convention: M = V_true + I_true with L-only Hanning pulse event.
 */
export function generateDeterministicSignals(durSec = 0.5, sr = 44100, seed = 20261117) {
  const n = Math.floor(durSec * sr);
  const rng = mulberry32(seed);
  const vL = new Float64Array(n);
  const vR = new Float64Array(n);
  const iL = new Float64Array(n);
  const iR = new Float64Array(n);
  const mL = new Float64Array(n);
  const mR = new Float64Array(n);

  const f0v = 196.0;
  const f0i = 98.0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const vib = 1 + 0.015 * Math.sin(2 * Math.PI * 5.2 * t);
    const vMono =
      0.32 * Math.sin(2 * Math.PI * f0v * vib * t) +
      0.18 * Math.sin(2 * Math.PI * 2 * f0v * vib * t + 0.3) +
      0.09 * Math.sin(2 * Math.PI * 3 * f0v * vib * t + 0.7) +
      0.004 * randn(rng);
    const iMono =
      0.26 * Math.sin(2 * Math.PI * f0i * t) +
      0.16 * Math.sin(2 * Math.PI * f0i * 1.26 * t + 0.5) +
      0.12 * Math.sin(2 * Math.PI * f0i * 1.5 * t + 1.1) +
      0.002 * randn(rng);

    // Asymmetric L/R panning
    vL[i] = vMono * 0.85;
    vR[i] = vMono * 0.52;
    iL[i] = iMono * 0.55;
    iR[i] = iMono * 0.83;
  }

  // Exclusive L-channel event (mirrors bloque_d.py base_senales L-channel 0.35 Hanning pulse)
  const n0 = Math.floor(0.45 * n);
  const n1 = Math.floor(0.55 * n);
  const len = Math.max(1, n1 - n0);
  for (let i = n0; i < n1; i++) {
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * (i - n0)) / Math.max(1, len - 1)));
    vL[i] += 0.35 * hann;
  }

  // Quantize to Float32 precision (simulating WAV FLOAT round-trip) and build M = V + I
  for (let i = 0; i < n; i++) {
    vL[i] = Math.fround(vL[i]);
    vR[i] = Math.fround(vR[i]);
    iL[i] = Math.fround(iL[i]);
    iR[i] = Math.fround(iR[i]);
    mL[i] = Math.fround(vL[i] + iL[i]);
    mR[i] = Math.fround(vR[i] + iR[i]);
  }

  return {
    sr,
    n,
    V: { sr, frames: n, channels: [vL, vR] } as VirtualAudioBuffer,
    I: { sr, frames: n, channels: [iL, iR] } as VirtualAudioBuffer,
    M: { sr, frames: n, channels: [mL, mR] } as VirtualAudioBuffer,
  };
}

function scaleBuffer(buf: VirtualAudioBuffer, factor: number): VirtualAudioBuffer {
  return {
    sr: buf.sr,
    frames: buf.frames,
    channels: buf.channels.map((ch) => {
      const out = new Float64Array(buf.frames);
      for (let i = 0; i < buf.frames; i++) out[i] = Math.fround(ch[i] * factor);
      return out;
    }),
  };
}

function addBufs(a: VirtualAudioBuffer, b: VirtualAudioBuffer): VirtualAudioBuffer {
  return {
    sr: a.sr,
    frames: a.frames,
    channels: a.channels.map((ch, idx) => {
      const out = new Float64Array(a.frames);
      for (let i = 0; i < a.frames; i++) out[i] = Math.fround(ch[i] + b.channels[idx][i]);
      return out;
    }),
  };
}

function addNoise(buf: VirtualAudioBuffer, sigma: number, seed = 7): VirtualAudioBuffer {
  const rng = mulberry32(seed);
  return {
    sr: buf.sr,
    frames: buf.frames,
    channels: buf.channels.map((ch) => {
      const out = new Float64Array(buf.frames);
      for (let i = 0; i < buf.frames; i++) out[i] = Math.fround(ch[i] + sigma * randn(rng));
      return out;
    }),
  };
}

export interface FixtureDefinition {
  caso: string;
  esperado: string;
  formulas: string[];
  nGrupos: number;
  nota: string;
  files: VirtualFileInput[];
  options?: {
    mixNombre?: string | null;
    mixShaEsperado?: string | null;
  };
}

export function buildAll27Fixtures(): FixtureDefinition[] {
  const { sr, n, V, I, M } = generateDeterministicSignals(0.25, 44100, 20261117);
  const S = 'Stems Masks Simples';
  const RV = 'Stems Masks Reverb Removal';

  const mk = (
    rel: string,
    buf?: VirtualAudioBuffer,
    overrides: Partial<VirtualFileInput> = {},
  ): VirtualFileInput => ({
    rel,
    sr: overrides.sr ?? buf?.sr ?? sr,
    ch: overrides.ch ?? buf?.channels.length ?? 2,
    frames: overrides.frames ?? buf?.frames ?? n,
    subtype: overrides.subtype ?? 'FLOAT',
    buffer: buf,
    ...overrides,
  });

  const casos: FixtureDefinition[] = [
    {
      caso: '01_simple_par_valido',
      esperado: 'ACCEPT',
      formulas: ['SDI_SIMPLE', 'SDV_SIMPLE'],
      nGrupos: 1,
      nota: 'Par simple completo con nomenclatura real del manifiesto',
      files: [
        mk('Mix.wav', M),
        mk(`${S}/par1_roformer_instrum_only.wav`, I),
        mk(`${S}/par1_roformer_vocals_full.wav`, V),
      ],
    },
    {
      caso: '02_simple_vocals_ausente',
      esperado: 'INCOMPLETE',
      formulas: ['SDV_SIMPLE'],
      nGrupos: 1,
      nota: 'Falta vocals: genera SDV_SIMPLE y reporta INCOMPLETE',
      files: [mk('Mix.wav', M), mk(`${S}/par1_roformer_instrum_only.wav`, I)],
    },
    {
      caso: '03_simple_duplicado',
      esperado: 'AMBIGUOUS',
      formulas: [],
      nGrupos: 1,
      nota: 'dos ficheros reclaman INSTRUMENTAL en la misma corrida: no se elige ninguno',
      files: [
        mk('Mix.wav', M),
        mk(`${S}/par1_roformer_instrum_only.wav`, I),
        mk(`${S}/par1_roformer_instrumental.wav`, scaleBuffer(I, 0.5)),
        mk(`${S}/par1_roformer_vocals_full.wav`, V),
      ],
    },
    {
      caso: '03b_simple_corridas_vecinas',
      esperado: 'INCOMPLETE',
      formulas: ['SDI_SIMPLE', 'SDV_SIMPLE'],
      nGrupos: 2,
      nota: 'se separan por corrida; no se mezclan',
      files: [
        mk('Mix.wav', M),
        mk(`${S}/par1_roformer_instrum_only.wav`, I),
        mk(`${S}/par1_roformer_vocals_full.wav`, V),
        mk(`${S}/par1_otro_instrum_only.wav`, scaleBuffer(I, 0.5)),
      ],
    },
    {
      caso: '04_simple_dos_corridas',
      esperado: 'ACCEPT',
      formulas: ['SDI_SIMPLE', 'SDV_SIMPLE'],
      nGrupos: 2,
      nota: 'Dos corridas independientes en la misma carpeta',
      files: [
        mk('Mix.wav', M),
        mk(`${S}/par1_roformer_instrum_only.wav`, I),
        mk(`${S}/par1_roformer_vocals_full.wav`, V),
        mk(`${S}/par2_roformer_instrum_only.wav`, scaleBuffer(I, 0.7)),
        mk(`${S}/par2_roformer_vocals_full.wav`, scaleBuffer(V, 0.8)),
      ],
    },
    {
      caso: '05_reverb_c_agregado',
      esperado: 'INCOMPLETE',
      formulas: ['SDI2', 'SDV2'],
      nGrupos: 1,
      nota: 'B y E ausentes: SDV1/SDI1 quedan INCOMPLETE',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '06_reverb_c_dividido',
      esperado: 'INCOMPLETE',
      formulas: ['SDI2', 'SDV2'],
      nGrupos: 1,
      nota: 'C_total = Reverb + Others',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/sucial_Reverb [C].wav`, scaleBuffer(I, 0.5)),
        mk(`${RV}/sucial_Others [C].wav`, scaleBuffer(I, 0.3)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '07_reverb_solo_reverb',
      esperado: 'INCOMPLETE',
      formulas: ['SDV2'],
      nGrupos: 1,
      nota: 'no se infiere C_total',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/sucial_Reverb [C].wav`, scaleBuffer(I, 0.5)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '08_reverb_conflicto',
      esperado: 'AMBIGUOUS',
      formulas: [],
      nGrupos: 1,
      nota: 'nunca se suman agregado+subs',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_Reverb [C].wav`, scaleBuffer(I, 0.5)),
        mk(`${RV}/sucial_Others [C].wav`, scaleBuffer(I, 0.3)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '09_reverb_abcde',
      esperado: 'ACCEPT',
      formulas: ['SDI1', 'SDI2', 'SDV1', 'SDV2'],
      nGrupos: 1,
      nota: 'A/B/C/D/E completos: genera las 4 formulas',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/anvuew_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/anvuew_[B].wav`, scaleBuffer(I, 0.97)),
        mk(`${RV}/anvuew_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/anvuew_[D].wav`, scaleBuffer(V, 0.95)),
        mk(`${RV}/anvuew_[E].wav`, scaleBuffer(V, 0.99)),
      ],
    },
    {
      caso: '10_reverb_solo_b',
      esperado: 'INCOMPLETE',
      formulas: ['SDV1'],
      nGrupos: 1,
      nota: 'Solo B presente -> SDV1',
      files: [mk('Mix.wav', M), mk(`${RV}/anvuew_[B].wav`, scaleBuffer(I, 0.97))],
    },
  ];

  // 11a / 11b / 11c: E vs C_total + D
  const C_ = scaleBuffer(I, 0.8);
  const D_ = scaleBuffer(V, 0.95);
  const CplusD = addBufs(C_, D_);
  const variants11: Array<[string, VirtualAudioBuffer, string]> = [
    ['11a_e_vs_cd_exacto', CplusD, 'relacion E~C+D: exacto'],
    ['11b_e_vs_cd_leve', scaleBuffer(CplusD, 1.01), 'relacion E~C+D: leve'],
    ['11c_e_vs_cd_severo', addNoise(scaleBuffer(CplusD, 1.5), 0.02, 7), 'relacion E~C+D: severo'],
  ];
  for (const [etq, E_, nota] of variants11) {
    casos.push({
      caso: etq,
      esperado: 'INCOMPLETE',
      formulas: ['SDI1', 'SDI2', 'SDV2'],
      nGrupos: 1,
      nota,
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/mdxb_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/mdxb_[C].wav`, C_),
        mk(`${RV}/mdxb_[D].wav`, D_),
        mk(`${RV}/mdxb_[E].wav`, E_),
      ],
    });
  }

  casos.push(
    {
      caso: '12_modelo_nuevo_nombres_alt',
      esperado: 'ACCEPT',
      formulas: ['SDI1', 'SDI2', 'SDV1', 'SDV2'],
      nGrupos: 1,
      nota: 'Perfil nuevo sin corchetes ni cambios de codigo',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/SA3v2__restored.wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/SA3v2__backing.wav`, scaleBuffer(I, 0.97)),
        mk(`${RV}/SA3v2__wet.wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/SA3v2__dryvox.wav`, scaleBuffer(V, 0.95)),
        mk(`${RV}/SA3v2__vox.wav`, scaleBuffer(V, 0.99)),
      ],
    },
    {
      caso: '13_corridas_mezcladas',
      esperado: 'INCOMPLETE',
      formulas: ['SDI2', 'SDV2'],
      nGrupos: 2,
      nota: 'Separa runA y runB en la misma carpeta',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/runA_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/runA_[C].wav`, scaleBuffer(I, 0.72)),
        mk(`${RV}/runA_[D].wav`, scaleBuffer(V, 0.95)),
        mk(`${RV}/runB_[A].wav`, scaleBuffer(I, 0.7)),
        mk(`${RV}/runB_[C].wav`, scaleBuffer(I, 0.56)),
        mk(`${RV}/runB_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '14a_sr_distinta',
      esperado: 'INCOMPATIBLE',
      formulas: ['SDI2'],
      nGrupos: 1,
      nota: 'A a 48 kHz: rechaza SDV2 pero genera SDI2',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9), { sr: 48000 }),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '14b_canales_distintos',
      esperado: 'INCOMPATIBLE',
      formulas: ['SDI2'],
      nGrupos: 1,
      nota: 'A en mono vs Mix estereo: rechaza SDV2, genera SDI2',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9), { ch: 1 }),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '14c_longitud_distinta',
      esperado: 'INCOMPATIBLE',
      formulas: ['SDI2'],
      nGrupos: 1,
      nota: 'A mas corto: no se trunca, genera SDI2',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9), { frames: Math.floor(0.75 * n) }),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '14d_subtype_distinto',
      esperado: 'INCOMPATIBLE',
      formulas: ['SDI2'],
      nGrupos: 1,
      nota: 'A en PCM_16 vs FLOAT: rechaza SDV2, genera SDI2',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9), { subtype: 'PCM_16' }),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '14e_nan_inf',
      esperado: 'REJECTED',
      formulas: ['SDI2'],
      nGrupos: 1,
      nota: 'A con NaN: formula afectada REJECTED, SDI2 sigue intacta',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9), { hasNaN: true }),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '15_lr_asimetrico_gt',
      esperado: 'ACCEPT',
      formulas: ['SDI1', 'SDI2', 'SDV1', 'SDV2'],
      nGrupos: 1,
      nota: 'SDV1 y SDI1 deben coincidir EXACTO con V_true e I_true',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/sucial_[B].wav`, I),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
        mk(`${RV}/sucial_[E].wav`, V),
      ],
    },
    {
      caso: '16a_corrupto',
      esperado: 'REJECTED',
      formulas: ['SDI2'],
      nGrupos: 1,
      nota: 'WAV corrupto en [A]: formula afectada REJECTED, SDI2 generada',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, undefined, { corrupt: true }),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
      ],
    },
    {
      caso: '16b_no_wav',
      esperado: 'INCOMPLETE',
      formulas: ['SDI2', 'SDV2'],
      nGrupos: 1,
      nota: 'el .txt se ignora y se registra en el inventario',
      files: [
        mk('Mix.wav', M),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9)),
        mk(`${RV}/sucial_[C].wav`, scaleBuffer(I, 0.8)),
        mk(`${RV}/sucial_[D].wav`, scaleBuffer(V, 0.95)),
        { rel: `${RV}/notas.txt` },
      ],
    },
    {
      caso: '17a_mix_ausente',
      esperado: 'REJECTED',
      formulas: [],
      nGrupos: 0,
      nota: 'Sin Mix -> REJECTED global',
      files: [mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9))],
    },
    {
      caso: '17b_dos_mix',
      esperado: 'REJECTED',
      formulas: [],
      nGrupos: 0,
      nota: 'Dos mixes candidatos sin desambiguar -> REJECTED',
      files: [
        mk('Mix.wav', M),
        mk('Mix_alt.wav', scaleBuffer(M, 0.9)),
        mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9)),
      ],
      options: { mixNombre: null },
    },
    {
      caso: '17c_hash_cambiado',
      esperado: 'REJECTED',
      formulas: [],
      nGrupos: 0,
      nota: 'Hash SHA-256 esperado no coincide -> REJECTED',
      files: [mk('Mix.wav', M), mk(`${RV}/sucial_[A].wav`, scaleBuffer(I, 0.9))],
      options: { mixShaEsperado: '0'.repeat(64) },
    },
  );

  return casos;
}

export function runAll27Fixtures(perfilesDoc: ProfilesDocument) {
  const { V, I, M } = generateDeterministicSignals(0.25, 44100, 20261117);
  const fixtures = buildAll27Fixtures();
  const results = fixtures.map((fx) => {
    const mixName = fx.options && 'mixNombre' in fx.options ? fx.options.mixNombre : 'Mix.wav';
    const res = ejecutarOrquestador(fx.files, perfilesDoc, {
      mixNombre: mixName,
      mixShaEsperado: fx.options?.mixShaEsperado ?? null,
    });
    const gotFormulas = new Set<string>();
    for (const g of res.grupos) {
      const rList = (g.residuales as Array<{ formula: string; estado: string }>) ?? [];
      for (const r of rList) {
        if (r.estado === 'OK') gotFormulas.add(r.formula);
      }
    }
    const sortedGot = [...gotFormulas].sort();
    const sortedExpected = [...fx.formulas].sort();
    const estadoOk = res.estado === fx.esperado;
    const formulasOk = JSON.stringify(sortedGot) === JSON.stringify(sortedExpected);
    const gruposOk =
      fx.esperado === 'REJECTED' ? true : res.grupos.length === fx.nGrupos;

    let lrProof: Record<string, number> | undefined;
    if (fx.caso === '15_lr_asimetrico_gt' && res.residualBuffers) {
      const sdv1 = res.residualBuffers['reverb_tagged__sucial__SDV1.wav'];
      const sdi1 = res.residualBuffers['reverb_tagged__sucial__SDI1.wav'];
      if (sdv1 && sdi1) {
        let maxErrSdv = 0;
        let maxErrSdi = 0;
        let maxSwapErr = 0;
        for (let ch = 0; ch < 2; ch++) {
          for (let i = 0; i < M.frames; i++) {
            maxErrSdv = Math.max(maxErrSdv, Math.abs(sdv1.channels[ch][i] - V.channels[ch][i]));
            maxErrSdi = Math.max(maxErrSdi, Math.abs(sdi1.channels[ch][i] - I.channels[ch][i]));
            maxSwapErr = Math.max(
              maxSwapErr,
              Math.abs(sdv1.channels[ch][i] - V.channels[1 - ch][i]),
            );
          }
        }
        lrProof = {
          max_abs_SDV1_menos_Vtrue: maxErrSdv,
          max_abs_SDI1_menos_Itrue: maxErrSdi,
          max_abs_si_se_intercambiaran_LR: maxSwapErr,
        };
      }
    }

    return {
      caso: fx.caso,
      esperado: fx.esperado,
      observado: res.estado,
      formulas: sortedGot,
      esperado_formulas: sortedExpected,
      n_grupos: res.grupos.length,
      pasa: estadoOk && formulasOk && gruposOk,
      nota: fx.nota,
      motivo: res.motivo,
      lrProof,
    };
  });

  return {
    total: results.length,
    passed: results.filter((r) => r.pasa).length,
    results,
  };
}
