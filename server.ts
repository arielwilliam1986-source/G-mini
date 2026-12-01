import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { getAuditData } from './server/core/dataLoader.ts';
import {
  ejecutarOrquestador,
  type ProfilesDocument,
  type VirtualFileInput,
} from './server/core/orchestrator.ts';
import { runAll27Fixtures } from './server/core/fixtures.ts';
import {
  evaluateMixDeltaMath,
  simulateMaskConsensus,
  type ConsensusErrorModel,
} from './server/core/dspAudit.ts';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/overview', (_req, res) => {
    try {
      const data = getAuditData();
      res.json({
        resultsSummary: data.resultsSummary,
        coherencia: data.coherencia,
        sourceHashes: data.sourceHashes,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/block-a', (_req, res) => {
    try {
      const data = getAuditData();
      res.json({
        inventory: data.consensusInventory,
        verdicts: data.consensusVerdicts,
        methodNote: data.consensusMethodNote,
        grid: data.consensusGrid,
        complex: data.consensusComplex,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/consensus/simulate', (req, res) => {
    try {
      const { K = 3, model = 'independiente', order = 'magnitudes_first', beta = 1.0, seed = 20261117 } =
        req.body ?? {};
      const result = simulateMaskConsensus({
        K: Number(K),
        model: model as ConsensusErrorModel,
        order: order === 'masks_first' ? 'masks_first' : 'magnitudes_first',
        beta: Number(beta),
        seed: Number(seed),
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/block-b', (req, res) => {
    try {
      const data = getAuditData();
      const contentFilter = typeof req.query.contenido === 'string' ? req.query.contenido : '';
      const classFilter = typeof req.query.clase === 'string' ? req.query.clase : '';
      const motorFilter = typeof req.query.motor === 'string' ? req.query.motor : '';
      const onlyFp = req.query.onlyFp === 'true';
      const limit = Math.min(200, Math.max(10, Number(req.query.limit ?? 50)));
      const offset = Math.max(0, Number(req.query.offset ?? 0));

      let filtered = data.alignmentCases;
      if (contentFilter) filtered = filtered.filter((r) => r.contenido === contentFilter);
      if (classFilter) filtered = filtered.filter((r) => r.clase === classFilter);
      if (motorFilter) filtered = filtered.filter((r) => r.motor === motorFilter);
      if (onlyFp) filtered = filtered.filter((r) => r.falso_positivo === 'True');

      res.json({
        summary: data.alignmentSummary,
        identity: data.alignmentIdentity,
        lrAsymmetric: data.alignmentLrAsymmetric,
        svgs: data.alignmentSvgs,
        cases: {
          total: filtered.length,
          offset,
          limit,
          rows: filtered.slice(offset, offset + limit),
        },
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/block-c', (_req, res) => {
    try {
      const data = getAuditData();
      res.json({
        audit: data.mixDeltaAudit,
        guards: data.mixDeltaGuards,
        allowCropIsolated: data.allowCropIsolated,
        complementarityBranches: data.complementarityBranches,
        complementarityTrivial: data.complementarityTrivial,
        complementarityDegraded: data.complementarityDegraded,
        deltaIdentity: data.deltaIdentity,
        deltaIdentityResidual: data.deltaIdentityResidual,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/formula/evaluate', (req, res) => {
    try {
      const {
        gain = 0.5,
        guideScaleNorm = 1.0,
        guideNoiseNorm = 0.0,
        idLagSamples = 0,
        idInvertPolarity = false,
        trivialMode = 'none',
      } = req.body ?? {};
      const result = evaluateMixDeltaMath({
        gain: Number(gain),
        guideScaleNorm: Number(guideScaleNorm),
        guideNoiseNorm: Number(guideNoiseNorm),
        idLagSamples: Number(idLagSamples),
        idInvertPolarity: Boolean(idInvertPolarity),
        trivialMode,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/block-d', (_req, res) => {
    try {
      const data = getAuditData();
      res.json({
        perfiles: data.perfiles,
        fixturesSpec: data.fixturesSpec,
        orchestratorReport: {
          auditoria: data.orchestratorReport.auditoria,
          demos_original: data.orchestratorReport.demos_original,
          verificaciones_extra: data.orchestratorReport.verificaciones_extra,
        },
        sr48Demo: data.orchestratorSr48Demo,
        measuredDemos: data.orchestratorMeasuredDemos,
        manifests: {
          sep: data.manifestSep,
          genio: data.manifestGenio,
        },
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/orchestrator/run-all-fixtures', (_req, res) => {
    try {
      const data = getAuditData();
      const doc = data.perfiles as unknown as ProfilesDocument;
      const run = runAll27Fixtures(doc);
      res.json(run);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/orchestrator/evaluate', (req, res) => {
    try {
      const data = getAuditData();
      const {
        files,
        perfilesDoc,
        mixNombre = 'Mix.wav',
        estrictoSubtype = true,
        mixShaEsperado = null,
      } = req.body ?? {};
      if (!Array.isArray(files)) {
        res.status(400).json({ error: 'files must be an array' });
        return;
      }
      const doc = (perfilesDoc ?? data.perfiles) as ProfilesDocument;
      const result = ejecutarOrquestador(files as VirtualFileInput[], doc, {
        mixNombre,
        estrictoSubtype: Boolean(estrictoSubtype),
        generar: true,
        mixShaEsperado,
      });
      // Strip raw binary buffers before JSON response
      const { residualBuffers: _ignored, ...jsonSafe } = result;
      res.json(jsonSafe);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const idx = path.join(distDir, 'index.html');
      if (fs.existsSync(idx)) {
        res.sendFile(idx);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SDV-SDI / SGM Audit Lab listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
