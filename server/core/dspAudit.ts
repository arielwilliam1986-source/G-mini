import { generateDeterministicSignals } from './fixtures.ts';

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

export type ConsensusErrorModel =
  | 'independiente'
  | 'correlacionado'
  | 'outlier_1'
  | 'outlier_2'
  | 'mayoria_degradada'
  | 'escalas'
  | 'polaridad';

export function simulateMaskConsensus(params: {
  K: number;
  model: ConsensusErrorModel;
  order: 'magnitudes_first' | 'masks_first';
  beta?: number;
  seed?: number;
}) {
  const K = Math.max(2, Math.min(7, params.K));
  const beta = params.beta ?? 1.0;
  const FLOOR = 1e-6;
  const N = 512; // 32 x 16 time-frequency bins
  const rng = mulberry32(params.seed ?? 20261117);

  // Ground truth mask in [0.05, 0.95]
  const mTrue = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    mTrue[i] = 0.5 + 0.4 * Math.sin((2 * Math.PI * i) / 47) * Math.cos((2 * Math.PI * i) / 13);
  }

  // Generate K noisy masks
  const masks: Float64Array[] = [];
  const sharedNoise = new Float64Array(N);
  for (let i = 0; i < N; i++) sharedNoise[i] = randn(rng);

  for (let k = 0; k < K; k++) {
    const m = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      let val = mTrue[i];
      if (params.model === 'independiente') {
        val += 0.05 * randn(rng);
      } else if (params.model === 'correlacionado') {
        val += 0.05 * (0.9 * sharedNoise[i] + 0.1 * randn(rng));
      } else if (params.model === 'outlier_1') {
        val = k === K - 1 ? 1.0 - mTrue[i] : val + 0.03 * randn(rng);
      } else if (params.model === 'outlier_2') {
        val = k >= K - 2 ? 1.0 - mTrue[i] : val + 0.03 * randn(rng);
      } else if (params.model === 'mayoria_degradada') {
        val = k >= 1 ? 0.15 + 0.25 * rng() : val + 0.01 * randn(rng);
      } else if (params.model === 'escalas') {
        const scale = 0.7 + (k * 0.55) / Math.max(1, K - 1);
        val = val * scale;
      } else if (params.model === 'polaridad') {
        val = k === K - 1 ? -mTrue[i] + 1.0 : val + 0.02 * randn(rng);
      }
      m[i] = Math.max(0, Math.min(1, val));
    }
    masks.push(m);
  }

  // Compute exact hardened / EVO consensus_from_masks formulas
  const wm = new Float64Array(N);
  const med = new Float64Array(N);
  const cwm = new Float64Array(N);
  let ckMin = Infinity;
  let ckSum = 0;
  let ckNegCount = 0;
  let disSum = 0;
  let confSum = 0;

  for (let i = 0; i < N; i++) {
    const vals = masks.map((m) => m[i]);
    const mean = vals.reduce((a, b) => a + b, 0) / K;
    wm[i] = mean;

    const sorted = [...vals].sort((a, b) => a - b);
    med[i] =
      K % 2 === 1 ? sorted[(K - 1) / 2] : 0.5 * (sorted[K / 2 - 1] + sorted[K / 2]);

    const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / K;
    const dis = Math.sqrt(variance);
    const conf = Math.max(0, Math.min(1, 1 - 2 * dis));
    disSum += dis;
    confSum += conf;

    const weights = new Float64Array(K);
    let wSum = 0;
    for (let k = 0; k < K; k++) {
      let diffSum = 0;
      for (let j = 0; j < K; j++) {
        if (j !== k) diffSum += Math.abs(vals[k] - vals[j]);
      }
      const ck = 1 - diffSum / Math.max(1, K - 1);
      if (ck < ckMin) ckMin = ck;
      if (ck < 0) ckNegCount++;
      ckSum += ck;
      const w = Math.pow(Math.max(FLOOR, ck), beta);
      weights[k] = w;
      wSum += w;
    }

    let cwmVal = 0;
    for (let k = 0; k < K; k++) {
      cwmVal += (weights[k] / wSum) * vals[k];
    }
    cwm[i] = cwmVal;
  }

  // In magnitudes_first, hardened & EVO assign the exact same Mv_consensus object to all 3 methods
  const effectiveMed = params.order === 'magnitudes_first' ? wm : med;
  const effectiveCwm = params.order === 'magnitudes_first' ? wm : cwm;

  let maxWmVsMed = 0;
  let maxWmVsCwm = 0;
  let maxMedVsCwm = 0;
  let maeWm = 0;
  let maeMed = 0;
  let maeCwm = 0;

  for (let i = 0; i < N; i++) {
    maxWmVsMed = Math.max(maxWmVsMed, Math.abs(wm[i] - effectiveMed[i]));
    maxWmVsCwm = Math.max(maxWmVsCwm, Math.abs(wm[i] - effectiveCwm[i]));
    maxMedVsCwm = Math.max(maxMedVsCwm, Math.abs(effectiveMed[i] - effectiveCwm[i]));
    maeWm += Math.abs(wm[i] - mTrue[i]);
    maeMed += Math.abs(effectiveMed[i] - mTrue[i]);
    maeCwm += Math.abs(effectiveCwm[i] - mTrue[i]);
  }

  return {
    K,
    model: params.model,
    order: params.order,
    identical_all_3: maxWmVsMed === 0 && maxWmVsCwm === 0 && maxMedVsCwm === 0,
    max_abs_wm_vs_med: maxWmVsMed,
    max_abs_wm_vs_cwm: maxWmVsCwm,
    max_abs_med_vs_cwm: maxMedVsCwm,
    mae_wm: maeWm / N,
    mae_med: maeMed / N,
    mae_cwm: maeCwm / N,
    conf_media: confSum / N,
    dis_media: disSum / N,
    c_k_media: ckSum / (N * K),
    c_k_min: ckMin,
    c_k_negativos_pct: (ckNegCount / (N * K)) * 100,
  };
}

export function evaluateMixDeltaMath(params: {
  gain: number;
  guideScaleNorm: number;
  guideNoiseNorm: number;
  idLagSamples: number;
  idInvertPolarity: boolean;
  trivialMode?: 'none' | 'all_mix_sdv' | 'all_mix_sdi';
}) {
  const { V, I, M } = generateDeterministicSignals(0.25, 44100, 20261117);
  const n = M.frames;
  const rng = mulberry32(99);

  // Build SDV_norm, SDI_norm, SDV_id, SDI_id
  const sdvNorm = new Float64Array(n);
  const sdiNorm = new Float64Array(n);
  const sdvId = new Float64Array(n);
  const sdiId = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const mix = M.channels[0][i];
    const v = V.channels[0][i];
    const ins = I.channels[0][i];

    if (params.trivialMode === 'all_mix_sdv') {
      sdvNorm[i] = mix;
      sdiNorm[i] = 0;
    } else if (params.trivialMode === 'all_mix_sdi') {
      sdvNorm[i] = 0;
      sdiNorm[i] = mix;
    } else {
      const noise = params.guideNoiseNorm * randn(rng);
      sdvNorm[i] = v * params.guideScaleNorm + noise;
      sdiNorm[i] = ins * params.guideScaleNorm - 0.5 * noise;
    }

    const srcIdx = i - params.idLagSamples;
    const vShift = srcIdx >= 0 && srcIdx < n ? V.channels[0][srcIdx] : 0;
    const iShift = srcIdx >= 0 && srcIdx < n ? I.channels[0][srcIdx] : 0;
    const pol = params.idInvertPolarity ? -1 : 1;

    sdvId[i] = vShift * pol;
    sdiId[i] = iShift * pol;
  }

  let sumMix2 = 0;
  let sumENorm2 = 0;
  let sumEId2 = 0;
  let maxENorm = 0;
  let maxEId = 0;
  let maxResiduo = 0;
  let maxResiduoMinusEId = 0;
  let sumDeltaInd2 = 0;

  for (let i = 0; i < n; i++) {
    const mix = M.channels[0][i];
    const eNorm = mix - sdvNorm[i] - sdiNorm[i];
    const eId = sdvId[i] + sdiId[i] - mix; // matches FORMULA_AUDIT.md §3
    const deltaInd = sdiId[i] - sdiNorm[i];
    const deltaDir = sdvNorm[i] - sdvId[i];
    const residuo = deltaInd - (deltaDir + eNorm);

    sumMix2 += mix * mix;
    sumENorm2 += eNorm * eNorm;
    sumEId2 += eId * eId;
    sumDeltaInd2 += deltaInd * deltaInd;
    maxENorm = Math.max(maxENorm, Math.abs(eNorm));
    maxEId = Math.max(maxEId, Math.abs(eId));
    maxResiduo = Math.max(maxResiduo, Math.abs(residuo));
    maxResiduoMinusEId = Math.max(maxResiduoMinusEId, Math.abs(residuo - eId));
  }

  const rmsMix = Math.sqrt(sumMix2 / n);
  const rmsENorm = Math.sqrt(sumENorm2 / n);
  const rmsEId = Math.sqrt(sumEId2 / n);
  const snrENormDb = rmsENorm > 1e-17 ? 20 * Math.log10(rmsMix / rmsENorm) : 336.87;

  return {
    rms_mix: rmsMix,
    rms_e_norm: rmsENorm,
    max_abs_e_norm: maxENorm,
    snr_e_norm_db: snrENormDb,
    complementaria_100dB: snrENormDb >= 100,
    rms_e_id: rmsEId,
    max_abs_e_id: maxEId,
    max_abs_residuo: maxResiduo,
    max_abs_residuo_menos_e_id: maxResiduoMinusEId,
    identidad_exacta_con_e_id: maxResiduoMinusEId < 1e-12,
    rms_delta_indirecta: Math.sqrt(sumDeltaInd2 / n),
    gain: params.gain,
  };
}
