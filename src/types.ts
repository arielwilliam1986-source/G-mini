export type NavSection = 'overview' | 'block-a' | 'block-b' | 'block-c' | 'block-d';

export interface OverviewResponse {
  resultsSummary: {
    fase: string;
    n_registros: number;
    por_bloque: Record<
      string,
      {
        registros: number;
        claves: string[];
        estados: Record<string, number>;
      }
    >;
    veredictos: {
      A: { estado: string; hecho: string };
      B: { estado: string; cifra: string };
      C: { SDI_F2: string; hecho: string };
      D: {
        fixtures_ok: number;
        fixtures_total: number;
        auditoria_confirmados: number;
        auditoria_total: number;
      };
    };
  };
  coherencia: {
    estructura: { exigidos: number; faltan: string[] };
    cifras: Array<{
      bloque: string;
      afirmacion: string;
      declarado: unknown;
      recalculado: unknown;
      fuente: string;
      cuadra: boolean;
    }>;
    referencias: {
      referencias_comprobadas: number;
      faltantes: string[];
      referencias_externas: string[];
    };
    literales: Array<{
      documento: string;
      literal: string;
      aparece: boolean;
      valor: number;
      fuente: string;
    }>;
  };
  sourceHashes: {
    zipSha256: string;
    entries: Array<{
      expected: string;
      actual: string;
      match: boolean;
      filename: string;
    }>;
  };
}

export interface ConsensusSimResult {
  K: number;
  model: string;
  order: 'magnitudes_first' | 'masks_first';
  identical_all_3: boolean;
  max_abs_wm_vs_med: number;
  max_abs_wm_vs_cwm: number;
  max_abs_med_vs_cwm: number;
  mae_wm: number;
  mae_med: number;
  mae_cwm: number;
  conf_media: number;
  dis_media: number;
  c_k_media: number;
  c_k_min: number;
  c_k_negativos_pct: number;
}

export interface FormulaEvalResult {
  rms_mix: number;
  rms_e_norm: number;
  max_abs_e_norm: number;
  snr_e_norm_db: number;
  complementaria_100dB: boolean;
  rms_e_id: number;
  max_abs_e_id: number;
  max_abs_residuo: number;
  max_abs_residuo_menos_e_id: number;
  identidad_exacta_con_e_id: boolean;
  rms_delta_indirecta: number;
  gain: number;
}

export interface VirtualFileFormItem {
  rel: string;
  sr: number;
  ch: number;
  frames: number;
  subtype: string;
  corrupt: boolean;
  hasNaN: boolean;
}
