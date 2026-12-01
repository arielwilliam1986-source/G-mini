import fs from 'node:fs';
import path from 'node:path';

const DATA_ROOT = path.resolve(process.cwd(), 'data');

export function parseCsv(content: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        // skip CR
      } else if (ch === '\n') {
        row.push(field);
        if (row.length > 1 || row[0] !== '') {
          rows.push(row);
        }
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];
  const headers = rows[0];
  return rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    for (let i = 0; i < headers.length; i++) {
      obj[headers[i]] = r[i] ?? '';
    }
    return obj;
  });
}

export function readJson<T = unknown>(relPath: string): T {
  const full = path.join(DATA_ROOT, relPath);
  return JSON.parse(fs.readFileSync(full, 'utf-8')) as T;
}

export function readText(relPath: string): string {
  const full = path.join(DATA_ROOT, relPath);
  return fs.readFileSync(full, 'utf-8');
}

export function parseSourceHashes(): {
  zipSha256: string;
  entries: Array<{ expected: string; actual: string; match: boolean; filename: string }>;
} {
  const raw = readText('hashes/FUENTES_SHA256.txt');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  let zipSha256 = '';
  const entries: Array<{ expected: string; actual: string; match: boolean; filename: string }> = [];
  for (const line of lines) {
    if (line.startsWith('# ZIP fuente:')) {
      const m = line.match(/sha256=([0-9a-f]+)/i);
      if (m) zipSha256 = m[1];
      continue;
    }
    if (line.startsWith('#')) continue;
    const m = line.match(/^([0-9a-f]+)\s+([0-9a-f]+)\s+(SI|NO)\s+(.+)$/i);
    if (m) {
      entries.push({
        expected: m[1],
        actual: m[2],
        match: m[3].toUpperCase() === 'SI',
        filename: m[4].trim(),
      });
    }
  }
  return { zipSha256, entries };
}

export interface CachedAuditData {
  resultsSummary: Record<string, unknown>;
  coherencia: Record<string, unknown>;
  sourceHashes: ReturnType<typeof parseSourceHashes>;
  perfiles: Record<string, unknown>;
  fixturesSpec: Record<string, unknown>;
  manifestSep: Record<string, unknown>;
  manifestGenio: Record<string, unknown>;
  consensusInventory: Record<string, unknown>;
  consensusVerdicts: unknown[];
  consensusMethodNote: Record<string, unknown>;
  consensusGrid: Record<string, string>[];
  consensusComplex: Record<string, string>[];
  alignmentSummary: Record<string, unknown>;
  alignmentIdentity: Record<string, unknown>;
  alignmentLrAsymmetric: Record<string, unknown>;
  alignmentCases: Record<string, string>[];
  alignmentSvgs: {
    pearson: string;
    nccPerc30s: string;
    nccVoz4s: string;
  };
  mixDeltaAudit: Record<string, unknown>;
  mixDeltaGuards: unknown[];
  allowCropIsolated: Record<string, unknown>;
  complementarityBranches: unknown[];
  complementarityTrivial: unknown[];
  complementarityDegraded: unknown[];
  deltaIdentity: Record<string, unknown>;
  deltaIdentityResidual: unknown[];
  orchestratorReport: Record<string, unknown>;
  orchestratorSr48Demo: Record<string, unknown>;
  orchestratorMeasuredDemos: Record<string, unknown>;
}

let cached: CachedAuditData | null = null;

export function getAuditData(): CachedAuditData {
  if (cached) return cached;
  cached = {
    resultsSummary: readJson('results/results.json'),
    coherencia: readJson('results/coherencia.json'),
    sourceHashes: parseSourceHashes(),
    perfiles: readJson('configs/perfiles_orquestador.json'),
    fixturesSpec: readJson('fixtures/fixtures_especificacion.json'),
    manifestSep: readJson('manifests/MANIFEST_SEP_SDV-SDI.json'),
    manifestGenio: readJson('manifests/manifest_genio.json'),
    consensusInventory: readJson('results/consenso_inventario.json'),
    consensusVerdicts: readJson('results/consenso_e2e_veredicto.json'),
    consensusMethodNote: readJson('results/consenso_e2e_metodo.json'),
    consensusGrid: parseCsv(readText('results/consenso_mallas.csv')),
    consensusComplex: parseCsv(readText('results/consenso_complejo.csv')),
    alignmentSummary: readJson('results/alineacion_resumen.json'),
    alignmentIdentity: readJson('results/alineacion_identidad.json'),
    alignmentLrAsymmetric: readJson('results/alineacion_lr_asimetrico.json'),
    alignmentCases: parseCsv(readText('results/alineacion_casos.csv')),
    alignmentSvgs: {
      pearson: readText('results/fig_b_pearson.svg'),
      nccPerc30s: readText('results/fig_b_ncc_perc30s.svg'),
      nccVoz4s: readText('results/fig_b_ncc_voz4s.svg'),
    },
    mixDeltaAudit: readJson('results/mix_delta_auditoria.json'),
    mixDeltaGuards: readJson('results/mix_delta_guardas.json'),
    allowCropIsolated: readJson('results/allow_crop_sin_sdv_id.json'),
    complementarityBranches: readJson('results/complementariedad.json'),
    complementarityTrivial: readJson('results/complementariedad_trivial.json'),
    complementarityDegraded: readJson('results/complementariedad_guias_degradadas.json'),
    deltaIdentity: readJson('results/delta_identidad.json'),
    deltaIdentityResidual: readJson('results/delta_identidad_residuo.json'),
    orchestratorReport: readJson('results/bloque_d_orquestador.json'),
    orchestratorSr48Demo: readJson('results/bloque_d_demo_sr48_real.json'),
    orchestratorMeasuredDemos: readJson('results/bloque_d_demos_medidos.json'),
  };
  return cached;
}
