import crypto from 'node:crypto';

export type OrchestratorState =
  | 'ACCEPT'
  | 'INCOMPLETE'
  | 'AMBIGUOUS'
  | 'INCOMPATIBLE'
  | 'REJECTED';

export const PRECEDENCE: OrchestratorState[] = [
  'ACCEPT',
  'INCOMPLETE',
  'AMBIGUOUS',
  'INCOMPATIBLE',
  'REJECTED',
];

const STATE_ALIAS: Record<string, OrchestratorState | null> = {
  OK: 'ACCEPT',
  NO_APLICA: null,
  LISTO: 'ACCEPT',
};

export interface ProfilePattern {
  regex: string;
  prioridad?: number;
  excluye?: string[];
}

export interface ProfileSpec {
  model_id: string;
  version?: string;
  arbol?: string;
  procedencia?: string;
  representaciones_alternativas?: {
    declara?: boolean;
    usar?: 'aggregate' | 'split';
  };
  roles: Record<string, ProfilePattern[]>;
}

export interface ProfilesDocument {
  schema?: string;
  extensiones?: string[];
  mix_patrones?: string[];
  resolucion?: Record<string, unknown>;
  perfiles: ProfileSpec[];
}

export interface VirtualAudioBuffer {
  channels: Float64Array[];
  sr: number;
  frames: number;
}

export interface VirtualFileInput {
  rel: string;
  sr?: number;
  ch?: number;
  frames?: number;
  subtype?: string;
  format?: string;
  corrupt?: boolean;
  hasNaN?: boolean;
  sha256?: string;
  buffer?: VirtualAudioBuffer;
}

export interface FormulaSpec {
  expr: string;
  req: string[];
}

export const FORMULAS: Record<string, FormulaSpec> = {
  SDV1: { expr: 'SDV1 = M - B', req: ['B_INSTRUMENT'] },
  SDV2: { expr: 'SDV2 = M - A + D', req: ['A_RESTORED', 'D_DRY_VOCAL'] },
  SDI1: { expr: 'SDI1 = M - E', req: ['E_VOCALS'] },
  SDI2: { expr: 'SDI2 = M - C_total - D', req: ['C_TOTAL', 'D_DRY_VOCAL'] },
  SDV_SIMPLE: { expr: 'SDV_simple = M - Instrumental', req: ['INSTRUMENTAL'] },
  SDI_SIMPLE: { expr: 'SDI_simple = M - Vocals', req: ['VOCALS'] },
};

function pythonRegexToJs(pattern: string): RegExp {
  const jsPattern = pattern.replace(/\(\?P<([A-Za-z_][A-Za-z0-9_]*)>/g, '(?<$1>');
  return new RegExp(jsPattern);
}

function worstState(states: Array<string | null | undefined>): OrchestratorState {
  let worst: OrchestratorState = 'ACCEPT';
  for (const raw of states) {
    if (!raw) continue;
    const mapped = raw in STATE_ALIAS ? STATE_ALIAS[raw] : (raw as OrchestratorState);
    if (!mapped) continue;
    const idx = PRECEDENCE.indexOf(mapped);
    if (idx === -1) {
      throw new Error(`State outside vocabulary: ${raw}`);
    }
    if (idx > PRECEDENCE.indexOf(worst)) {
      worst = mapped;
    }
  }
  return worst;
}

function fileSha256(f: VirtualFileInput): string {
  if (f.sha256) return f.sha256;
  const h = crypto.createHash('sha256');
  h.update(`${f.rel}|${f.sr ?? 44100}|${f.ch ?? 2}|${f.frames ?? 88200}|${f.subtype ?? 'FLOAT'}`);
  if (f.buffer) {
    for (const chArr of f.buffer.channels) {
      h.update(Buffer.from(chArr.buffer, chArr.byteOffset, chArr.byteLength));
    }
  }
  return h.digest('hex');
}

function splitPath(rel: string): { dir: string; nombre: string; ext: string } {
  const clean = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  const idx = clean.lastIndexOf('/');
  const dir = idx === -1 ? '' : clean.slice(0, idx);
  const nombre = idx === -1 ? clean : clean.slice(idx + 1);
  const dotIdx = nombre.lastIndexOf('.');
  const ext = dotIdx === -1 ? '' : nombre.slice(dotIdx).toLowerCase();
  return { dir, nombre, ext };
}

interface InternalFile extends VirtualFileInput {
  dir: string;
  nombre: string;
  ext: string;
}

function checkBufferFinite(f: VirtualFileInput): boolean {
  if (f.hasNaN) return false;
  if (!f.buffer) return true;
  for (const chArr of f.buffer.channels) {
    for (let i = 0; i < chArr.length; i++) {
      if (!Number.isFinite(chArr[i])) return false;
    }
  }
  return true;
}

function fileMeta(f: VirtualFileInput) {
  const sr = f.sr ?? 44100;
  const ch = f.ch ?? 2;
  const frames = f.frames ?? 88200;
  const subtype = f.subtype ?? 'FLOAT';
  const format = f.format ?? 'WAV';
  return {
    sr,
    ch,
    frames,
    subtype,
    format,
    duracion_s: Number((frames / sr).toFixed(6)),
  };
}

function validateInputs(
  items: Array<[string, InternalFile]>,
  estrictoSubtype = true,
): { ok: boolean; motivos: string[]; meta: Record<string, ReturnType<typeof fileMeta>>; rechazado: boolean } {
  if (items.length === 0) {
    return { ok: false, motivos: ['sin entradas'], meta: {}, rechazado: false };
  }
  const metas: Record<string, ReturnType<typeof fileMeta>> = {};
  const motivos: string[] = [];

  for (const [etq, file] of items) {
    if (file.corrupt) {
      return {
        ok: false,
        motivos: [`${etq}: no legible como WAV (archivo corrupto)`],
        meta: metas,
        rechazado: true,
      };
    }
    metas[etq] = fileMeta(file);
  }

  const refEtq = items[0][0];
  const ref = metas[refEtq];
  for (const [etq, m] of Object.entries(metas)) {
    if (m.sr !== ref.sr) {
      motivos.push(`sample_rate distinto: ${etq}=${m.sr} vs ${refEtq}=${ref.sr}`);
    }
    if (m.ch !== ref.ch) {
      motivos.push(`canales distintos: ${etq}=${m.ch} vs ${refEtq}=${ref.ch}`);
    }
    if (m.frames !== ref.frames) {
      motivos.push(`frames distintos: ${etq}=${m.frames} vs ${refEtq}=${ref.frames} (no se trunca)`);
    }
    if (estrictoSubtype && m.subtype !== ref.subtype) {
      motivos.push(`subtype distinto: ${etq}=${m.subtype} vs ${refEtq}=${ref.subtype}`);
    }
  }

  const noFinitos: string[] = [];
  for (const [etq, file] of items) {
    if (!checkBufferFinite(file)) {
      noFinitos.push(etq);
      motivos.push(`${etq}: contiene NaN/Inf`);
    }
  }

  return {
    ok: motivos.length === 0,
    motivos,
    meta: metas,
    rechazado: noFinitos.length > 0,
  };
}

export interface ExecutionOptions {
  mixNombre?: string | null;
  estrictoSubtype?: boolean;
  generar?: boolean;
  soloGrupos?: string[] | null;
  mixShaEsperado?: string | null;
}

export interface OrchestratorOutput {
  estado: OrchestratorState;
  motivo: string;
  inventario: {
    n_ficheros: number;
    n_ignorados: number;
    ignorados: Array<{ rel: string; motivo: string }>;
  };
  mix: Record<string, unknown>;
  grupos: Array<Record<string, unknown>>;
  manifiesto: Record<string, unknown> | null;
  residualBuffers?: Record<string, VirtualAudioBuffer>;
}

export function ejecutarOrquestador(
  files: VirtualFileInput[],
  doc: ProfilesDocument,
  options: ExecutionOptions = {},
): OrchestratorOutput {
  const estrictoSubtype = options.estrictoSubtype ?? true;
  const generar = options.generar ?? true;
  const extSet = new Set((doc.extensiones ?? ['.wav']).map((e) => e.toLowerCase()));

  // Phase 1: Inventory
  const ficheros: InternalFile[] = [];
  const ignorados: Array<{ rel: string; motivo: string }> = [];
  const sorted = [...files].sort((a, b) => a.rel.localeCompare(b.rel));
  for (const f of sorted) {
    const parts = splitPath(f.rel);
    if (!extSet.has(parts.ext)) {
      ignorados.push({ rel: f.rel, motivo: `extension no permitida (${parts.ext || 'sin ext'})` });
      continue;
    }
    ficheros.push({ ...f, ...parts });
  }

  const invResumen = {
    n_ficheros: ficheros.length,
    n_ignorados: ignorados.length,
    ignorados,
  };

  // Phase 6 (Mix validation)
  const mixRegexes = (doc.mix_patrones ?? ['^Mix']).map((p) => pythonRegexToJs(p));
  const mixCands = ficheros.filter((f) => mixRegexes.some((r) => r.test(f.nombre)));

  let selectedMix: InternalFile | null = null;
  if (options.mixNombre) {
    const exactos = mixCands.filter((c) => c.nombre === options.mixNombre);
    if (exactos.length === 0) {
      return {
        estado: 'REJECTED',
        motivo: `Mix declarado '${options.mixNombre}' no existe`,
        mix: { ok: false, estado: 'REJECTED', candidatos: [] },
        inventario: invResumen,
        grupos: [],
        manifiesto: null,
      };
    }
    if (exactos.length > 1) {
      return {
        estado: 'REJECTED',
        motivo: `Mix declarado '${options.mixNombre}' aparece ${exactos.length} veces`,
        mix: { ok: false, estado: 'REJECTED', candidatos: exactos.map((c) => c.rel) },
        inventario: invResumen,
        grupos: [],
        manifiesto: null,
      };
    }
    selectedMix = exactos[0];
  } else {
    if (mixCands.length === 0) {
      return {
        estado: 'REJECTED',
        motivo: 'no hay ningun Mix candidato',
        mix: { ok: false, estado: 'REJECTED', candidatos: [] },
        inventario: invResumen,
        grupos: [],
        manifiesto: null,
      };
    }
    if (mixCands.length > 1) {
      return {
        estado: 'REJECTED',
        motivo: `${mixCands.length} mixes candidatos: no se elige el primero`,
        mix: { ok: false, estado: 'REJECTED', candidatos: mixCands.map((c) => c.rel) },
        inventario: invResumen,
        grupos: [],
        manifiesto: null,
      };
    }
    selectedMix = mixCands[0];
  }

  if (selectedMix.corrupt) {
    return {
      estado: 'REJECTED',
      motivo: 'el Mix esta corrupto o no es legible como WAV',
      mix: { ok: false, estado: 'REJECTED', ruta: selectedMix.rel },
      inventario: invResumen,
      grupos: [],
      manifiesto: null,
    };
  }

  const mixSha = fileSha256(selectedMix);
  if (options.mixShaEsperado && mixSha !== options.mixShaEsperado) {
    return {
      estado: 'REJECTED',
      motivo: `hash del Mix no coincide: declarado ${options.mixShaEsperado.slice(0, 16)}... real ${mixSha.slice(0, 16)}...`,
      mix: { ok: false, estado: 'REJECTED', sha256_real: mixSha, candidatos: [selectedMix.rel] },
      inventario: invResumen,
      grupos: [],
      manifiesto: null,
    };
  }

  if (!checkBufferFinite(selectedMix)) {
    return {
      estado: 'REJECTED',
      motivo: 'el Mix contiene NaN/Inf',
      mix: { ok: false, estado: 'REJECTED', ruta: selectedMix.rel },
      inventario: invResumen,
      grupos: [],
      manifiesto: null,
    };
  }

  const mixMeta = fileMeta(selectedMix);
  const resto = ficheros.filter((f) => f.rel !== selectedMix!.rel);

  // Phase 2: Classification
  const compiled: Array<{
    perfil: string;
    rol: string;
    re: RegExp;
    exc: RegExp[];
    prio: number;
    regex: string;
  }> = [];

  for (const p of doc.perfiles) {
    for (const [rol, patterns] of Object.entries(p.roles)) {
      for (const pat of patterns) {
        compiled.push({
          perfil: p.model_id,
          rol,
          re: pythonRegexToJs(pat.regex),
          exc: (pat.excluye ?? []).map((x) => pythonRegexToJs(x)),
          prio: Number(pat.prioridad ?? 0),
          regex: pat.regex,
        });
      }
    }
  }

  interface ClassifiedFile extends InternalFile {
    rol: string | null;
    perfil: string | null;
    run: string;
    clasEstado: 'CLASIFICADO' | 'AMBIGUO' | 'SIN_ROL';
    evidencia: unknown;
    descartados: unknown[];
  }

  const clasificados: ClassifiedFile[] = [];
  for (const it of resto) {
    const cands: Array<{ perfil: string; rol: string; prio: number; regex: string; run: string }> = [];
    for (const c of compiled) {
      const m = c.re.exec(it.nombre);
      if (!m) continue;
      if (c.exc.some((x) => x.test(it.nombre))) continue;
      const run = m.groups?.run ?? '';
      cands.push({
        perfil: c.perfil,
        rol: c.rol,
        prio: c.prio,
        regex: c.regex,
        run,
      });
    }

    if (cands.length === 0) {
      clasificados.push({
        ...it,
        rol: null,
        perfil: null,
        run: '',
        clasEstado: 'SIN_ROL',
        evidencia: null,
        descartados: [],
      });
      continue;
    }

    const topPrio = Math.max(...cands.map((c) => c.prio));
    const mejores = cands.filter((c) => c.prio === topPrio);
    const distinctRoles = new Set(mejores.map((c) => `${c.perfil}::${c.rol}`));
    const descartados = cands.filter((c) => c.prio < topPrio);

    if (distinctRoles.size > 1) {
      clasificados.push({
        ...it,
        rol: null,
        perfil: null,
        run: '',
        clasEstado: 'AMBIGUO',
        evidencia: mejores,
        descartados,
      });
      continue;
    }

    const winner = mejores[0];
    clasificados.push({
      ...it,
      rol: winner.rol,
      perfil: winner.perfil,
      run: winner.run,
      clasEstado: 'CLASIFICADO',
      evidencia: { regex: winner.regex, perfil: winner.perfil, prioridad: winner.prio },
      descartados,
    });
  }

  // Phase 3 & 4: Grouping by (perfil, run, carpeta)
  interface GroupBucket {
    perfil: string;
    run: string;
    carpeta: string;
    roles: Record<string, ClassifiedFile[]>;
    ambiguos: ClassifiedFile[];
    sinRol: ClassifiedFile[];
  }

  const groupMap = new Map<string, GroupBucket>();
  for (const f of clasificados) {
    let keyTuple: [string, string, string];
    if (f.clasEstado === 'AMBIGUO') {
      keyTuple = [String(f.perfil ?? 'None'), f.run || '', f.dir];
    } else if (f.clasEstado === 'SIN_ROL') {
      keyTuple = ['', '', f.dir];
    } else {
      keyTuple = [f.perfil ?? '', f.run || '', f.dir];
    }
    const keyStr = JSON.stringify(keyTuple);
    let bucket = groupMap.get(keyStr);
    if (!bucket) {
      bucket = {
        perfil: keyTuple[0],
        run: keyTuple[1],
        carpeta: keyTuple[2],
        roles: {},
        ambiguos: [],
        sinRol: [],
      };
      groupMap.set(keyStr, bucket);
    }
    if (f.clasEstado === 'AMBIGUO') {
      bucket.ambiguos.push(f);
    } else if (f.clasEstado === 'SIN_ROL') {
      bucket.sinRol.push(f);
    } else if (f.rol) {
      if (!bucket.roles[f.rol]) bucket.roles[f.rol] = [];
      bucket.roles[f.rol].push(f);
    }
  }

  const perfilesById = new Map(doc.perfiles.map((p) => [p.model_id, p]));
  const salidas: Array<Record<string, unknown>> = [];
  const gruposMan: Array<Record<string, unknown>> = [];
  const residualBuffers: Record<string, VirtualAudioBuffer> = {};

  const sortedEntries = [...groupMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  for (const [, g] of sortedEntries) {
    const perfil = perfilesById.get(g.perfil);
    if (!perfil) {
      if (g.sinRol.length > 0 || g.perfil === '') {
        gruposMan.push({
          grupo_id: 'SIN_PERFIL',
          estado: 'REJECTED',
          motivos: ['ficheros sin rol semantico: no se procesan'],
          ficheros: g.sinRol.map((f) => f.rel),
        });
      }
      continue;
    }

    if (options.soloGrupos && !options.soloGrupos.includes(g.run)) {
      continue;
    }

    const rolesPresentes = Object.keys(g.roles).sort();
    const duplicados: Record<string, string[]> = {};
    for (const [r, list] of Object.entries(g.roles)) {
      if (list.length > 1) duplicados[r] = list.map((x) => x.rel);
    }

    const grupoId = `${g.perfil || 'SIN_PERFIL'}::${g.run || '-'}::${g.carpeta || '.'}`;
    const out: Record<string, unknown> = {
      grupo_id: grupoId,
      perfil: perfil.model_id,
      run: g.run,
      carpeta: g.carpeta,
      roles_presentes: rolesPresentes,
      duplicados,
      ambiguos: g.ambiguos.map((x) => x.rel),
      sin_rol: g.sinRol.map((x) => x.rel),
      residuales: [],
      no_generados: {},
      motivos: [],
    };

    // Phase 7: C_total construction
    let agg = g.roles.C_AGGREGATE ?? [];
    let rev = g.roles.C_REVERB ?? [];
    let oth = g.roles.C_OTHERS ?? [];
    const ctMotivos: string[] = [];
    let ctResult: {
      estado: string;
      estrategia: string | null;
      formula?: string;
      sumandos: Array<{ rol: string; rel: string }>;
      motivos: string[];
      buffer?: VirtualAudioBuffer;
    };

    const decl = perfil.representaciones_alternativas;
    if (agg.length > 0 && (rev.length > 0 || oth.length > 0)) {
      if (decl?.declara && (decl.usar === 'aggregate' || decl.usar === 'split')) {
        ctMotivos.push(`conflicto resuelto por el perfil: usar='${decl.usar}'`);
        if (decl.usar === 'aggregate') {
          rev = [];
          oth = [];
        } else {
          agg = [];
        }
        ctResult = buildCTotalPostConflict(agg, rev, oth, ctMotivos, estrictoSubtype);
      } else {
        ctResult = {
          estado: 'AMBIGUOUS',
          estrategia: 'conflicto',
          sumandos: [],
          motivos: [
            'C agregado Y subcomponentes presentes sin declaracion de alternativas: no se elige ni se suma',
          ],
        };
      }
    } else {
      ctResult = buildCTotalPostConflict(agg, rev, oth, ctMotivos, estrictoSubtype);
    }

    out.c_total = {
      estado: ctResult.estado,
      estrategia: ctResult.estrategia,
      formula: ctResult.formula ?? null,
      sumandos: ctResult.sumandos,
      motivos: ctResult.motivos,
    };

    // Structural ambiguity check
    if (Object.keys(duplicados).length > 0 || g.ambiguos.length > 0) {
      out.estado = 'AMBIGUOUS';
      (out.motivos as string[]).push(
        'duplicados o ficheros con rol ambiguo: no se elige ninguno',
      );
      salidas.push(out);
      gruposMan.push(out);
      continue;
    }

    if (ctResult.estado === 'AMBIGUOUS') {
      out.estado = 'AMBIGUOUS';
      (out.motivos as string[]).push(...ctResult.motivos);
      salidas.push(out);
      gruposMan.push(out);
      continue;
    }

    // Phase 8: Formula planning
    const disp = new Set(rolesPresentes);
    if (ctResult.estado === 'OK') disp.add('C_TOTAL');

    const plan: Record<string, { estado: string; motivo: string }> = {};
    const noGenerados: Record<string, unknown> = {};
    const noAplica: Record<string, string> = {};

    for (const [nombre, spec] of Object.entries(FORMULAS)) {
      const declaredInProfile = spec.req.some((r) => r in perfil.roles);
      if (!declaredInProfile) {
        const motivo = `el perfil ${perfil.model_id} no declara ${JSON.stringify(spec.req)}`;
        plan[nombre] = { estado: 'NO_APLICA', motivo };
        noAplica[nombre] = motivo;
        continue;
      }
      const faltan = spec.req.filter((r) => !disp.has(r));
      if (faltan.length > 0) {
        const p = { estado: 'INCOMPLETE', motivo: `faltan insumos: ${JSON.stringify(faltan)}` };
        plan[nombre] = p;
        noGenerados[nombre] = p;
      } else if (spec.req.includes('C_TOTAL') && ctResult.estado !== 'OK') {
        const p = { estado: 'INCOMPLETE', motivo: `C_total no valido (${ctResult.estado})` };
        plan[nombre] = p;
        noGenerados[nombre] = p;
      } else {
        plan[nombre] = { estado: 'LISTO', motivo: '' };
      }
    }

    if (Object.keys(noAplica).length > 0) out.no_aplica = noAplica;

    const listos = Object.entries(plan)
      .filter(([, p]) => p.estado === 'LISTO')
      .map(([n]) => n);

    if (listos.length === 0) {
      out.no_generados = noGenerados;
      out.estado = 'INCOMPLETE';
      (out.motivos as string[]).push('ninguna formula tiene insumos completos');
      salidas.push(out);
      gruposMan.push(out);
      continue;
    }

    // Phase 5: Strict validation per formula
    const validos: string[] = [];
    for (const nombre of listos) {
      const spec = FORMULAS[nombre];
      const items: Array<[string, InternalFile]> = [['MIX', selectedMix]];
      for (const r of spec.req) {
        if (r === 'C_TOTAL') {
          for (const s of ctResult.sumandos) {
            const matchFile = (g.roles[s.rol] ?? []).find((x) => x.rel === s.rel);
            if (matchFile) items.push([`C_TOTAL/${s.rol}`, matchFile]);
          }
        } else if (g.roles[r]?.[0]) {
          items.push([r, g.roles[r][0]]);
        }
      }
      const v = validateInputs(items, estrictoSubtype);
      if (!v.ok) {
        noGenerados[nombre] = {
          estado: v.rechazado ? 'REJECTED' : 'INCOMPATIBLE',
          motivos: v.motivos,
        };
      } else {
        validos.push(nombre);
      }
    }

    out.no_generados = noGenerados;
    if (validos.length === 0) {
      const states = Object.values(noGenerados).map(
        (x) => (x as { estado?: string }).estado ?? 'INCOMPATIBLE',
      );
      out.estado = worstState(states);
      const uniqueMotivos = new Set<string>();
      for (const x of Object.values(noGenerados)) {
        const obj = x as { motivos?: string[]; motivo?: string };
        for (const m of obj.motivos ?? (obj.motivo ? [obj.motivo] : [])) {
          uniqueMotivos.add(m);
        }
      }
      (out.motivos as string[]).push(...[...uniqueMotivos].sort());
      salidas.push(out);
      gruposMan.push(out);
      continue;
    }

    // Compute residuals if buffers are provided
    const residualList: Array<Record<string, unknown>> = [];
    if (generar) {
      for (const nombre of validos) {
        const spec = FORMULAS[nombre];
        let computedBuf: VirtualAudioBuffer | undefined;
        if (selectedMix.buffer) {
          const getBuf = (role: string): VirtualAudioBuffer | undefined => {
            if (role === 'C_TOTAL') return ctResult.buffer;
            return g.roles[role]?.[0]?.buffer;
          };
          computedBuf = computeResidualBuffer(nombre, selectedMix.buffer, getBuf);
        }

        const outKey = `${perfil.model_id}__${g.run || 'run'}__${nombre}.wav`;
        if (computedBuf) {
          residualBuffers[outKey] = computedBuf;
          const rmsL = rms(computedBuf.channels[0]);
          const rmsR = computedBuf.channels[1] ? rms(computedBuf.channels[1]) : null;
          residualList.push({
            formula: nombre,
            expr: spec.expr,
            ruta: outKey,
            frames: computedBuf.frames,
            canales: computedBuf.channels.length,
            rms_L: rmsL,
            rms_R: rmsR,
            estado: 'OK',
          });
        } else {
          residualList.push({
            formula: nombre,
            expr: spec.expr,
            ruta: outKey,
            frames: mixMeta.frames,
            canales: mixMeta.ch,
            estado: 'OK',
          });
        }
      }
    }
    out.residuales = residualList;

    // E vs C_total + D measurement (measurement only, never inferred)
    const eFile = g.roles.E_VOCALS?.[0];
    const dFile = g.roles.D_DRY_VOCAL?.[0];
    if (eFile?.buffer && dFile?.buffer && ctResult.buffer) {
      if (
        eFile.buffer.frames === selectedMix.buffer?.frames &&
        dFile.buffer.frames === selectedMix.buffer?.frames &&
        ctResult.buffer.frames === selectedMix.buffer?.frames
      ) {
        out.e_vs_c_total_d = measureEVsCTotalPlusD(eFile.buffer, ctResult.buffer, dFile.buffer);
      }
    }

    const estList: string[] = [
      ...residualList.map((x) => (x.estado as string) ?? 'ACCEPT'),
      ...Object.values(noGenerados).map((v) => (v as { estado?: string }).estado ?? 'ACCEPT'),
    ];
    let finalGrupoEstado = estList.length > 0 ? worstState(estList) : 'INCOMPLETE';
    if (residualList.length === 0 && finalGrupoEstado === 'ACCEPT') {
      finalGrupoEstado = 'INCOMPLETE';
    }
    out.estado = finalGrupoEstado;
    salidas.push(out);
    gruposMan.push(out);
  }

  const groupStates = salidas.map((x) => x.estado as string);
  const globalEstado = groupStates.length > 0 ? worstState(groupStates) : 'ACCEPT';

  const mixManifest = { ruta: selectedMix.rel, sha256: mixSha, ...mixMeta };
  const manifiesto = {
    schema: 'orchestrator_manifest/1',
    transformaciones_aplicadas: 'none',
    politica: {
      primer_match: false,
      no_truncar: true,
      no_resamplear: true,
      no_normalizar: true,
      estricto_subtype: estrictoSubtype,
      generar,
    },
    mix: mixManifest,
    grupos: gruposMan,
  };

  return {
    estado: globalEstado,
    motivo: '',
    inventario: invResumen,
    mix: mixManifest,
    grupos: salidas,
    manifiesto,
    residualBuffers,
  };
}

function buildCTotalPostConflict(
  agg: InternalFile[],
  rev: InternalFile[],
  oth: InternalFile[],
  baseMotivos: string[],
  estrictoSubtype: boolean,
) {
  if (agg.length > 1 || rev.length > 1 || oth.length > 1) {
    return {
      estado: 'AMBIGUOUS',
      estrategia: 'duplicado',
      sumandos: [],
      motivos: [
        ...baseMotivos,
        `varios candidatos para un mismo rol C: agg=${agg.length} rev=${rev.length} oth=${oth.length}`,
      ],
    };
  }
  if (agg.length === 1) {
    return {
      estado: 'OK',
      estrategia: 'single_aggregate',
      formula: 'C_total = C_aggregate',
      sumandos: [{ rol: 'C_AGGREGATE', rel: agg[0].rel }],
      motivos: baseMotivos,
      buffer: agg[0].buffer,
    };
  }
  if (rev.length === 1 && oth.length === 1) {
    const v = validateInputs(
      [
        ['C_REVERB', rev[0]],
        ['C_OTHERS', oth[0]],
      ],
      estrictoSubtype,
    );
    if (!v.ok) {
      return {
        estado: 'INCOMPATIBLE',
        estrategia: 'split_reverb_others',
        sumandos: [],
        motivos: [...baseMotivos, ...v.motivos],
      };
    }
    let sumBuf: VirtualAudioBuffer | undefined;
    if (rev[0].buffer && oth[0].buffer) {
      sumBuf = addBuffers(rev[0].buffer, oth[0].buffer);
    }
    return {
      estado: 'OK',
      estrategia: 'split_reverb_others',
      formula: 'C_total = C_reverb + C_others',
      sumandos: [
        { rol: 'C_REVERB', rel: rev[0].rel },
        { rol: 'C_OTHERS', rel: oth[0].rel },
      ],
      motivos: baseMotivos,
      buffer: sumBuf,
    };
  }
  if (rev.length === 1 || oth.length === 1) {
    const presente = rev.length === 1 ? 'C_REVERB' : 'C_OTHERS';
    return {
      estado: 'INCOMPLETE',
      estrategia: 'parcial',
      sumandos: [],
      motivos: [
        ...baseMotivos,
        `solo existe ${presente} sin el otro subcomponente: no se infiere C_total`,
      ],
    };
  }
  return {
    estado: 'INCOMPLETE',
    estrategia: 'ausente',
    sumandos: [],
    motivos: [...baseMotivos, 'no hay ningun componente C'],
  };
}

function addBuffers(a: VirtualAudioBuffer, b: VirtualAudioBuffer): VirtualAudioBuffer {
  const channels = a.channels.map((chA, idx) => {
    const chB = b.channels[idx];
    const out = new Float64Array(a.frames);
    for (let i = 0; i < a.frames; i++) out[i] = chA[i] + chB[i];
    return out;
  });
  return { channels, sr: a.sr, frames: a.frames };
}

function computeResidualBuffer(
  formula: string,
  M: VirtualAudioBuffer,
  getBuf: (role: string) => VirtualAudioBuffer | undefined,
): VirtualAudioBuffer | undefined {
  const make = (fn: (ch: number, i: number) => number): VirtualAudioBuffer => ({
    sr: M.sr,
    frames: M.frames,
    channels: M.channels.map((_, ch) => {
      const out = new Float64Array(M.frames);
      for (let i = 0; i < M.frames; i++) out[i] = fn(ch, i);
      return out;
    }),
  });

  if (formula === 'SDV1') {
    const B = getBuf('B_INSTRUMENT');
    return B ? make((c, i) => M.channels[c][i] - B.channels[c][i]) : undefined;
  }
  if (formula === 'SDV2') {
    const A = getBuf('A_RESTORED');
    const D = getBuf('D_DRY_VOCAL');
    return A && D ? make((c, i) => M.channels[c][i] - A.channels[c][i] + D.channels[c][i]) : undefined;
  }
  if (formula === 'SDI1') {
    const E = getBuf('E_VOCALS');
    return E ? make((c, i) => M.channels[c][i] - E.channels[c][i]) : undefined;
  }
  if (formula === 'SDI2') {
    const C = getBuf('C_TOTAL');
    const D = getBuf('D_DRY_VOCAL');
    return C && D ? make((c, i) => M.channels[c][i] - C.channels[c][i] - D.channels[c][i]) : undefined;
  }
  if (formula === 'SDV_SIMPLE') {
    const I = getBuf('INSTRUMENTAL');
    return I ? make((c, i) => M.channels[c][i] - I.channels[c][i]) : undefined;
  }
  if (formula === 'SDI_SIMPLE') {
    const V = getBuf('VOCALS');
    return V ? make((c, i) => M.channels[c][i] - V.channels[c][i]) : undefined;
  }
  return undefined;
}

function rms(arr: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i] * arr[i];
  return Math.sqrt(sum / Math.max(1, arr.length));
}

function measureEVsCTotalPlusD(
  E: VirtualAudioBuffer,
  C: VirtualAudioBuffer,
  D: VirtualAudioBuffer,
) {
  const labels = ['L', 'R'];
  const canales: Record<string, { rms_residuo: number; pico_residuo: number; rms_E: number; snr_db: number | null }> = {};
  let maxAbsGlobal = 0;
  for (let ch = 0; ch < Math.min(2, E.channels.length); ch++) {
    const e = E.channels[ch];
    const c = C.channels[ch];
    const d = D.channels[ch];
    let sumR = 0;
    let sumE = 0;
    let maxR = 0;
    for (let i = 0; i < e.length; i++) {
      const r = e[i] - c[i] - d[i];
      const absR = Math.abs(r);
      if (absR > maxR) maxR = absR;
      if (absR > maxAbsGlobal) maxAbsGlobal = absR;
      sumR += r * r;
      sumE += e[i] * e[i];
    }
    const rmsR = Math.sqrt(sumR / e.length);
    const rmsE = Math.sqrt(sumE / e.length);
    const snr = rmsR > 0 ? 20 * Math.log10(rmsE / rmsR) : null;
    canales[labels[ch]] = {
      rms_residuo: rmsR,
      pico_residuo: maxR,
      rms_E: rmsE,
      snr_db: snr,
    };
  }
  return {
    canales,
    max_abs_global: maxAbsGlobal,
    exacta: maxAbsGlobal === 0,
  };
}
