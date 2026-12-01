#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AT-01 — Batería independiente de inyección de fallos (H2) sobre la sonda PC-02 congelada.

Fuente bajo prueba (solo lectura, byte a byte):
  SDV-SDI_SGM @ cc120f96d25663864a938cf848d0596d1ab797c5
  herramientas/fase0_termux_6g1/sonda_pc02_soundfile_io.py
  sha256 428f43e669471504a7e53d2ca57869c300f23659e113fc3f5f49479c7105081f
"""

import errno
import hashlib
import importlib.util
import os
import sys
import tempfile
import time
import types
import unittest
from unittest import mock

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
FROZEN_PATH = os.path.join(HERE, "frozen", "sonda_pc02_soundfile_io.py")
FROZEN_SHA256 = "428f43e669471504a7e53d2ca57869c300f23659e113fc3f5f49479c7105081f"
FROZEN_COMMIT = "cc120f96d25663864a938cf848d0596d1ab797c5"
FROZEN_SOURCE_URL = (
    "https://raw.githubusercontent.com/arielwilliam1986-source/SDV-SDI_SGM/"
    + FROZEN_COMMIT
    + "/herramientas/fase0_termux_6g1/sonda_pc02_soundfile_io.py"
)


def load_frozen_module():
    """Carga la copia congelada verificando su hash; nunca ejecuta su función principal."""
    with open(FROZEN_PATH, "rb") as fh:
        raw = fh.read()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != FROZEN_SHA256:
        raise AssertionError(
            "La copia congelada no coincide con el SHA-256 exigido: %s != %s"
            % (digest, FROZEN_SHA256)
        )
    spec = importlib.util.spec_from_file_location("pc02_frozen_at01", FROZEN_PATH)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod, digest


FROZEN, FROZEN_DIGEST = load_frozen_module()


# --------------------------------------------------------------------------------------
# Doble mínimo de la dependencia externa `soundfile` para la vista B1
#
# HALLAZGO AT01-26: cffi 2.0.0 (el `_ffi` que expone soundfile 0.12.1) NO acepta el tipo
# de callback "sf_count_t(const void *, sf_count_t, void *)" que la sonda congelada usa
# para _cb_write, de modo que B1PreadVirtualReader.open() falla con
# `error: expected ')'` y B1 nunca llega a abrir con soundfile real en esta plataforma.
# Este doble conserva libsndfile real (_snd), los callbacks reales del código congelado y
# el descriptor real: solo reescribe ese tipo de callback (mismo ABI).
# --------------------------------------------------------------------------------------


class FfiConstStrippingProxy:
    def __init__(self, real_ffi):
        object.__setattr__(self, "_real", real_ffi)
        object.__setattr__(self, "rewritten", [])

    def callback(self, cdecl, *args, **kwargs):
        new_cdecl = cdecl.replace("const void *", "void *")
        self.rewritten.append((cdecl, new_cdecl))
        return object.__getattribute__(self, "_real").callback(new_cdecl, *args, **kwargs)

    def __getattr__(self, name):
        return getattr(object.__getattribute__(self, "_real"), name)


class SoundfileB1Compat:
    """`soundfile` real con el único ajuste del tipo de callback descrito arriba."""

    def __init__(self, real):
        self._real = real
        self._ffi = FfiConstStrippingProxy(real._ffi)
        self._snd = real._snd
        self.__version__ = real.__version__
        self.__libsndfile_version__ = real.__libsndfile_version__

    def __getattr__(self, name):
        return getattr(self._real, name)


SF_B1 = SoundfileB1Compat(sf)


# --------------------------------------------------------------------------------------
# Dobles de prueba: SOLO inyección de fallos / observación
# --------------------------------------------------------------------------------------


class OsProxy:
    """
    Vista de `os` para el módulo congelado.

    - Registra cada descriptor abierto (para comprobarlo luego con os.fstat/EBADF).
    - Permite inyectar fallos con hooks(kind, info) que pueden levantar excepciones en
      `before_open`, `before_pread` o `before_close`.
    Se instala con mock.patch.object(FROZEN, "os", proxy): solo afecta al código bajo prueba.
    """

    def __init__(self, real_os, hooks=()):
        object.__setattr__(self, "_real", real_os)
        object.__setattr__(self, "hooks", list(hooks))
        object.__setattr__(self, "opened", [])
        object.__setattr__(self, "events", [])
        object.__setattr__(self, "n_open", 0)
        object.__setattr__(self, "n_pread", 0)

    def _fire(self, kind, info):
        self.events.append((kind, dict(info)))
        for hook in self.hooks:
            hook(kind, info)

    def open(self, path, flags, mode=0o777, *, dir_fd=None):
        self.n_open += 1
        info = {"n": self.n_open, "path": path, "dir_fd": dir_fd, "fd": None}
        self._fire("before_open", info)
        if dir_fd is None:
            fd = self._real.open(path, flags, mode)
        else:
            fd = self._real.open(path, flags, mode, dir_fd=dir_fd)
        info["fd"] = fd
        self.opened.append({"n": self.n_open, "path": path, "dir_fd": dir_fd, "fd": fd})
        return fd

    def pread(self, fd, n, offset):
        self.n_pread += 1
        info = {"n": self.n_pread, "fd": fd, "n": n, "offset": offset}
        self._fire("before_pread", info)
        return self._real.pread(fd, n, offset)

    def close(self, fd):
        self._fire("before_close", {"fd": fd})
        return self._real.close(fd)

    def __getattr__(self, name):
        return getattr(object.__getattribute__(self, "_real"), name)


class TimeProxy:
    """Proxy de `time` que falla en la llamada N a monotonic() con una excepción dada."""

    def __init__(self, real_time, fail_on_call, exc):
        object.__setattr__(self, "_real", real_time)
        object.__setattr__(self, "fail_on", fail_on_call)
        object.__setattr__(self, "exc", exc)
        object.__setattr__(self, "n", 0)

    def monotonic(self):
        object.__setattr__(self, "n", self.n + 1)
        if self.n == self.fail_on:
            raise self.exc
        return self._real.monotonic()

    def __getattr__(self, name):
        return getattr(object.__getattribute__(self, "_real"), name)


def _fail_on_nth_instantiation(real_cls, nth, message):
    """Doble del constructor: la instanciación N-ésima falla (resto: clase real)."""

    class _NthFail:
        def __init__(self):
            self.count = 0

        def __call__(self, *args, **kwargs):
            self.count += 1
            if self.count == nth:
                raise RuntimeError(message)
            return real_cls(*args, **kwargs)

    double = _NthFail()
    double.real_cls = real_cls
    return double


def _make_open_failing_subclass(base_cls, nth, message, state=None):
    """Doble con la clase REAL: la llamada N-ésima a open() falla; el resto es real."""

    class _FailOpen(base_cls):
        calls = 0

        def open(self):
            type(self).calls += 1
            if type(self).calls == nth:
                raise RuntimeError(message)
            reader = super().open()
            if state is not None:
                state["open_ok"] = True
            return reader

    return _FailOpen


def _close_quietly(fd):
    try:
        os.close(fd)
    except OSError:
        pass


# --------------------------------------------------------------------------------------
# Fixture sintético (sin audio musical real) usando la ruta de escritura congelada
# --------------------------------------------------------------------------------------


def build_synthetic_wav(directory):
    """Crea sintetico_at01.wav con _write_single_synthetic_container_and_register real."""
    dir_fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY)
    artifacts = []
    sig_base = FROZEN._build_analytic_base_signal(np)
    sig_wav_f32 = sig_base.astype(np.float32)
    expected_wav_f64 = sig_wav_f32.astype(np.float64)
    try:
        meta = FROZEN._write_single_synthetic_container_and_register(
            sf,
            dir_fd,
            directory,
            "sintetico_at01.wav",
            "WAV",
            "FLOAT",
            sig_wav_f32,
            expected_wav_f64,
            artifacts,
        )
    finally:
        os.close(dir_fd)
    return meta, artifacts


class FdLedgerMixin(unittest.TestCase):
    def assert_fds_released(self, proxy, allow_open=()):
        """Todo fd que el código bajo prueba abrió debe estar cerrado (fstat -> EBADF)."""
        still_open = []
        for rec in proxy.opened:
            fd = rec["fd"]
            if fd is None or fd in allow_open:
                continue
            try:
                os.fstat(fd)
            except OSError as exc:
                self.assertEqual(
                    exc.errno,
                    errno.EBADF,
                    "fstat(%r) falló con errno inesperado: %s" % (fd, exc),
                )
                continue
            still_open.append({"fd": fd, "path": rec["path"]})
        self.assertEqual(
            still_open, [], "descriptores NO liberados al terminar la evaluación: %r" % still_open
        )

    def assert_never_pass(self, res, where):
        self.assertNotEqual(res.get("status"), "PASS", "%s devolvió PASS: %r" % (where, res))
        self.assertIn(res.get("status"), ("FAIL", "UNKNOWN"), "%s: estado inesperado %r" % (where, res))


class ProbeFixtureTest(FdLedgerMixin):
    """Fixture común: WAV sintético + referencia PCM independiente (ambos con código real)."""

    def setUp(self):
        tmp = tempfile.TemporaryDirectory(prefix="at01_pc02_")
        self.addCleanup(tmp.cleanup)
        self.dir_path = tmp.name
        self.meta, self.artifacts = build_synthetic_wav(self.dir_path)
        self.filename = self.meta["filename"]
        self.dir_fd = os.open(self.dir_path, os.O_RDONLY | os.O_DIRECTORY)
        self.addCleanup(_close_quietly, self.dir_fd)
        self.ref_pcm, self.ref_diag = FROZEN._prepare_independent_pcm_reference(
            sf, np, self.dir_fd, "WAV", self.meta
        )
        self.assertEqual(
            self.ref_diag["status"], "OK", "el fixture debe producir una referencia válida"
        )
        self.assertIsNotNone(self.ref_pcm)

    def patched_os(self, hooks=()):
        proxy = OsProxy(os, hooks)
        patcher = mock.patch.object(FROZEN, "os", proxy)
        patcher.start()
        self.addCleanup(patcher.stop)
        return proxy

    def run_b1(self, sf_mod=None, **kwargs):
        return FROZEN._evaluate_b1_independent(
            SF_B1 if sf_mod is None else sf_mod,
            np,
            self.dir_fd,
            self.filename,
            kwargs.get("ref_pcm", self.ref_pcm.copy()),
            kwargs.get("ref_diag", dict(self.ref_diag)),
        )

    def run_b2(self, sf_mod=None, **kwargs):
        return FROZEN._evaluate_b2_independent(
            sf if sf_mod is None else sf_mod,
            np,
            self.dir_fd,
            self.filename,
            kwargs.get("ref_pcm", self.ref_pcm.copy()),
            kwargs.get("ref_diag", dict(self.ref_diag)),
        )


# --------------------------------------------------------------------------------------
# AT01-01..03 — Identidad de la fuente congelada
# --------------------------------------------------------------------------------------


class TestFrozenSource(unittest.TestCase):
    def test_at01_01_sha256_matches_required_source(self):
        with open(FROZEN_PATH, "rb") as fh:
            on_disk = hashlib.sha256(fh.read()).hexdigest()
        self.assertEqual(on_disk, FROZEN_SHA256)
        self.assertEqual(FROZEN_DIGEST, FROZEN_SHA256)
        self.assertEqual(FROZEN.PROBE_VERSION, "1.2.1")
        self.assertIn(FROZEN_COMMIT, FROZEN_SOURCE_URL)

    def test_at01_02_real_evaluators_present(self):
        for name in (
            "_evaluate_b1_independent",
            "_evaluate_b2_independent",
            "_evaluate_container_independently",
            "_run_isolated_alternative_boundary",
            "_prepare_independent_pcm_reference",
            "_safe_close_handle",
            "_safe_verify_final_anchor",
            "InputAnchorProbe",
            "B1PreadVirtualReader",
            "B2ReopenVerifiedReader",
        ):
            self.assertTrue(hasattr(FROZEN, name), "falta %s en la fuente congelada" % name)
            self.assertTrue(callable(getattr(FROZEN, name)), "%s no es invocable" % name)

    def test_at01_03_importing_does_not_execute_the_probe(self):
        plan = FROZEN.build_plan_description()
        self.assertEqual(plan["status"], "NOT_EXECUTED")
        self.assertEqual(plan["probe_id"], "PC-02")
        self.assertEqual(FROZEN.PROBE_NAME, "soundfile_wav_flac_b1_vs_b2")
        self.assertFalse(any(n.startswith("pc02_run_") for n in os.listdir(HERE)))


# --------------------------------------------------------------------------------------
# AT01-04..05 — Controles: el arnés alcanza PASS con el código real
# --------------------------------------------------------------------------------------


class TestBaselineControls(ProbeFixtureTest):
    def test_at01_04_b1_baseline_reaches_pass_with_real_evaluator(self):
        proxy = self.patched_os()
        res = self.run_b1()
        self.assertEqual(res["status"], "PASS", res)
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["phases"]["close"], "OK")
        self.assertEqual(res["phases"]["integrity"], "OK")
        self.assertEqual(res["max_abs_diff_reader1"], 0.0)
        self.assertEqual(res["max_abs_diff_reader2"], 0.0)
        self.assertEqual(res["teardown_errors"], [])
        self.assert_fds_released(proxy)

    def test_at01_05_b2_baseline_reaches_pass_with_real_evaluator(self):
        proxy = self.patched_os()
        res = self.run_b2()
        self.assertEqual(res["status"], "PASS", res)
        self.assertEqual(res["close_states"]["q1"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["close_states"]["q2"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["phases"]["close"], "OK")
        self.assertEqual(res["max_abs_diff_reader1"], 0.0)
        self.assertEqual(res["max_abs_diff_reader2"], 0.0)
        self.assert_fds_released(proxy)


# --------------------------------------------------------------------------------------
# AT01-06..09 — B1: ciclo de vida bajo fallo
# --------------------------------------------------------------------------------------


class TestB1Faults(ProbeFixtureTest):
    def test_at01_06_b1_failure_building_r2_closes_anchor(self):
        """Fallo al CONSTRUIR r2 después de crear r1: el ancla debe cerrarse igualmente."""
        proxy = self.patched_os()
        double = _fail_on_nth_instantiation(
            FROZEN.B1PreadVirtualReader, 2, "INYECCIÓN AT-01: fallo al construir r2"
        )
        with mock.patch.object(FROZEN, "B1PreadVirtualReader", double):
            res = self.run_b1()
        self.assertEqual(double.count, 2, "el caso exige dos construcciones de lector B1")
        self.assertEqual(res["status"], "FAIL", res)
        self.assertEqual(res["failure_category"], "open")
        self.assertIn("INYECCIÓN AT-01", res["detail"])
        self.assertEqual(res["close_states"]["r1"], FROZEN.ST_NOT_ENTERED)
        self.assertEqual(res["close_states"]["r2"], FROZEN.ST_NOT_ENTERED)
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["teardown_errors"], [])
        self.assert_fds_released(proxy)

    def test_at01_07_b1_failure_opening_r2_releases_real_r1(self):
        """Fallo al ABRIR r2 con r1 ya abierto de verdad: r1 y el ancla deben cerrarse."""
        proxy = self.patched_os()
        double = _make_open_failing_subclass(
            FROZEN.B1PreadVirtualReader, 2, "INYECCIÓN AT-01: fallo al abrir r2"
        )
        with mock.patch.object(FROZEN, "B1PreadVirtualReader", double):
            res = self.run_b1()
        self.assertEqual(double.calls, 2)
        self.assertEqual(res["status"], "FAIL", res)
        self.assertEqual(res["failure_category"], "open")
        self.assertEqual(res["close_states"]["r1"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["close_states"]["r2"], FROZEN.ST_NOT_ENTERED)
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assert_fds_released(proxy)

    def test_at01_08_b1_unconfirmed_close_never_pass(self):
        """Cierre de lector no confirmado con todo lo demás correcto: jamás PASS."""
        proxy = self.patched_os()

        class _UnconfirmedClose(FROZEN.B1PreadVirtualReader):
            def close(self):
                super().close()
                return FROZEN.ST_CLOSE_ATTEMPTED_UNCONFIRMED

        with mock.patch.object(FROZEN, "B1PreadVirtualReader", _UnconfirmedClose):
            res = self.run_b1()
        self.assert_never_pass(res, "B1 con cierre no confirmado")
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "close")
        self.assertEqual(res["close_states"]["r1"], FROZEN.ST_CLOSE_ATTEMPTED_UNCONFIRMED)
        self.assertEqual(res["phases"]["close"], "ERROR")
        self.assertTrue(
            any("close(b1_r1)" in e for e in res["teardown_errors"]), res["teardown_errors"]
        )
        self.assert_fds_released(proxy)

    def test_at01_09_b1_anchor_close_oserror_never_pass(self):
        """Fallo real de cierre del ancla (OSError en os.close): jamás PASS."""
        holder = {}

        def hook(kind, info):
            if kind == "before_pread" and "fd" not in holder:
                holder["fd"] = info["fd"]
            elif kind == "before_close" and holder.get("fd") is not None and info["fd"] == holder["fd"]:
                raise OSError(errno.EIO, "INYECCIÓN AT-01: fallo de cierre del ancla B1")

        proxy = self.patched_os([hook])
        res = self.run_b1()
        self.assert_never_pass(res, "B1 con cierre de ancla fallido")
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "close")
        self.assertEqual(res["phases"]["close"], "ERROR")
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSE_ATTEMPTED_UNCONFIRMED)
        self.assertTrue(any("b1_anchor" in e for e in res["teardown_errors"]), res["teardown_errors"])
        anchor_fd = holder["fd"]
        os.fstat(anchor_fd)
        _close_quietly(anchor_fd)
        self.assert_fds_released(proxy)


# --------------------------------------------------------------------------------------
# AT01-10..13 — B2: ciclo de vida bajo fallo
# --------------------------------------------------------------------------------------


class TestB2Faults(ProbeFixtureTest):
    def test_at01_10_b2_failure_building_q2_closes_anchor(self):
        proxy = self.patched_os()
        double = _fail_on_nth_instantiation(
            FROZEN.B2ReopenVerifiedReader, 2, "INYECCIÓN AT-01: fallo al construir q2"
        )
        with mock.patch.object(FROZEN, "B2ReopenVerifiedReader", double):
            res = self.run_b2()
        self.assertEqual(double.count, 2)
        self.assertEqual(res["status"], "FAIL", res)
        self.assertEqual(res["failure_category"], "open")
        self.assertEqual(res["close_states"]["q1"], FROZEN.ST_NOT_ENTERED)
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["teardown_errors"], [])
        self.assert_fds_released(proxy)

    def test_at01_11_b2_failure_opening_q2_releases_real_q1(self):
        proxy = self.patched_os()
        double = _make_open_failing_subclass(
            FROZEN.B2ReopenVerifiedReader, 2, "INYECCIÓN AT-01: fallo al abrir q2"
        )
        with mock.patch.object(FROZEN, "B2ReopenVerifiedReader", double):
            res = self.run_b2()
        self.assertEqual(double.calls, 2)
        self.assertEqual(res["status"], "FAIL", res)
        self.assertEqual(res["failure_category"], "open")
        self.assertEqual(res["close_states"]["q1"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["close_states"]["q2"], FROZEN.ST_NOT_ENTERED)
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertGreaterEqual(len(proxy.opened), 2)
        self.assert_fds_released(proxy)

    def test_at01_12_b2_open_rollback_releases_acquired_fd(self):
        """Fallo de .open() tras construir el lector: el fd adquirido se libera."""
        proxy = self.patched_os()
        anchor = FROZEN.InputAnchorProbe(self.dir_fd, self.filename)
        anchor.open_and_seal()
        try:
            broken_sf = types.SimpleNamespace(
                SoundFile=mock.Mock(side_effect=RuntimeError("INYECCIÓN AT-01: sf_open_fd falló"))
            )
            reader = FROZEN.B2ReopenVerifiedReader(broken_sf, anchor)
            with self.assertRaises(RuntimeError):
                reader.open()
            self.assertEqual(reader.lifecycle_state, FROZEN.ST_NOT_ENTERED)
            self.assertIsNone(reader.fd_r)
            self.assertIsNone(reader.sf_obj)
            self.assertEqual(len(proxy.opened), 2, "ancla + fd_r del lector B2")
            fd_r = proxy.opened[1]["fd"]
            with self.assertRaises(OSError) as ctx:
                os.fstat(fd_r)
            self.assertEqual(ctx.exception.errno, errno.EBADF)
        finally:
            anchor.close()
        self.assert_fds_released(proxy)

    def test_at01_13_b2_soundfile_close_failure_never_pass(self):
        """Fallo de cierre en B2 (SoundFile.close() levanta): el resultado jamás es PASS."""
        proxy = self.patched_os()
        leaked = []

        class _BrokenCloseB2(FROZEN.B2ReopenVerifiedReader):
            def open(self):
                super().open()
                real = self.sf_obj
                leaked.append(self.fd_r)

                class _Broken:
                    def close(self):
                        raise RuntimeError("INYECCIÓN AT-01: fallo de cierre de SoundFile")

                    def seek(self, *a, **k):
                        return real.seek(*a, **k)

                    def read(self, *a, **k):
                        return real.read(*a, **k)

                self.sf_obj = _Broken()
                return self

        with mock.patch.object(FROZEN, "B2ReopenVerifiedReader", _BrokenCloseB2):
            res = self.run_b2()
        self.assert_never_pass(res, "B2 con cierre de SoundFile fallido")
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "close")
        self.assertEqual(res["close_states"]["q1"], FROZEN.ST_CLOSE_ATTEMPTED_UNCONFIRMED)
        self.assertEqual(res["phases"]["close"], "ERROR")
        self.assertTrue(
            any("close(b2_q1)" in e for e in res["teardown_errors"]), res["teardown_errors"]
        )
        open_after = []
        for fd in leaked:
            try:
                os.fstat(fd)
                open_after.append(fd)
            except OSError:
                pass
        self.assertEqual(
            sorted(open_after), sorted(leaked), "se esperaba el fd_r sin cerrar (condición inyectada)"
        )
        for fd in leaked:
            _close_quietly(fd)


# --------------------------------------------------------------------------------------
# AT01-14..16 — Verificación final del ancla
# --------------------------------------------------------------------------------------


class TestFinalVerification(ProbeFixtureTest):
    def test_at01_14_verify_final_detects_real_post_seal_modification(self):
        """Prueba unitaria REAL del ancla: mutar el archivo tras el sellado invalida verify_final."""
        anchor = FROZEN.InputAnchorProbe(self.dir_fd, self.filename)
        anchor.open_and_seal()
        try:
            ok, msg = anchor.verify_final()
            self.assertTrue(ok, msg)
            fd = os.open(self.filename, os.O_WRONLY, dir_fd=self.dir_fd)
            try:
                os.pwrite(fd, b"\x00" * 8, 1024)
            finally:
                os.close(fd)
            ok2, msg2 = anchor.verify_final()
            self.assertFalse(ok2, "verify_final aceptó un archivo modificado tras el sellado")
            self.assertIsInstance(msg2, str)
        finally:
            anchor.close()

    def test_at01_15_b1_final_verification_failure_never_pass(self):
        class _TamperedVerify(FROZEN.InputAnchorProbe):
            def verify_final(self):
                super().verify_final()
                return False, "INYECCIÓN AT-01: verificación final del ancla fallida"

        proxy = self.patched_os()
        with mock.patch.object(FROZEN, "InputAnchorProbe", _TamperedVerify):
            res = self.run_b1()
        self.assert_never_pass(res, "B1 con verificación final fallida")
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "final_verification")
        self.assertEqual(res["phases"]["final_verification"], "ERROR")
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertTrue(
            any("verify_final" in e for e in res["teardown_errors"]), res["teardown_errors"]
        )
        self.assert_fds_released(proxy)

    def test_at01_16_b2_final_verification_failure_never_pass(self):
        class _TamperedVerifyB2(FROZEN.InputAnchorProbe):
            def verify_final(self):
                super().verify_final()
                return False, "INYECCIÓN AT-01: verificación final del ancla B2 fallida"

        proxy = self.patched_os()
        with mock.patch.object(FROZEN, "InputAnchorProbe", _TamperedVerifyB2):
            res = self.run_b2()
        self.assert_never_pass(res, "B2 con verificación final fallida")
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "final_verification")
        self.assertEqual(res["phases"]["final_verification"], "ERROR")
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assert_fds_released(proxy)


# --------------------------------------------------------------------------------------
# AT01-17..20 — Límite de excepción y señales
# --------------------------------------------------------------------------------------


class TestBoundaryAndSignals(ProbeFixtureTest):
    def test_at01_17_unexpected_ordinary_exception_in_b1_still_evaluates_b2(self):
        """Excepción ordinaria que escapa de B1: confinada en el límite y B2 se ejecuta."""
        proxy = self.patched_os()
        clock = TimeProxy(
            time, 2, RuntimeError("INYECCIÓN AT-01: excepción ordinaria inesperada en B1")
        )
        with mock.patch.object(FROZEN, "time", clock):
            out = FROZEN._evaluate_container_independently(
                SF_B1, np, self.dir_fd, "WAV", self.meta
            )
        self.assertEqual(clock.n, 4, "B1 y B2 deben haber medido su tiempo (2 llamadas cada uno)")
        self.assertEqual(out["B1"]["status"], "UNKNOWN", out["B1"])
        self.assertTrue(out["B1"].get("escaped_exception"))
        self.assertEqual(out["B1"]["failure_category"], "escaped_unexpected_exception")
        self.assertIn("INYECCIÓN AT-01", out["B1"]["detail"])
        self.assertEqual(out["B2"]["status"], "PASS", out["B2"])
        self.assertEqual(out["B2"]["close_states"]["q1"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertNotEqual(out["container_status"], "PASS")
        self.assert_fds_released(proxy)

    def test_at01_18_keyboardinterrupt_propagates_and_cleanup_is_attempted(self):
        """KeyboardInterrupt dentro de un callback SF_VIRTUAL_IO: se propaga y limpia."""
        state = {}
        spy_anchors = []

        class _SpyAnchor(FROZEN.InputAnchorProbe):
            def __init__(self, *a, **k):
                super().__init__(*a, **k)
                spy_anchors.append(self)
                self.verify_calls = 0
                self.close_calls = 0

            def verify_final(self):
                self.verify_calls += 1
                return super().verify_final()

            def close(self):
                self.close_calls += 1
                return super().close()

        def hook(kind, info):
            if kind == "before_pread" and state.get("open_ok") and not state.get("fired"):
                state["fired"] = True
                raise KeyboardInterrupt()

        proxy = self.patched_os([hook])
        double = _make_open_failing_subclass(
            FROZEN.B1PreadVirtualReader, 10 ** 9, "no se usa", state=state
        )
        with mock.patch.object(FROZEN, "InputAnchorProbe", _SpyAnchor), mock.patch.object(
            FROZEN, "B1PreadVirtualReader", double
        ):
            with self.assertRaises(KeyboardInterrupt):
                self.run_b1()
        self.assertTrue(state.get("fired"), "la inyección nunca se disparó")
        self.assertEqual(len(spy_anchors), 1)
        anchor = spy_anchors[0]
        self.assertIsNotNone(anchor.stamp0, "el ancla debía estar sellada al inyectar")
        self.assertEqual(anchor.close_calls, 1, "el ancla debía cerrarse durante el desenrollado")
        self.assertEqual(anchor.state, FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(anchor.verify_calls, 0, "verify_final se omite al desenrollar una señal")
        self.assert_fds_released(proxy)

    def test_at01_19_systemexit_inside_callback_is_absorbed_as_fail(self):
        """SystemExit dentro de un callback no se propaga: se registra y el evaluador da FAIL."""
        state = {}

        def hook(kind, info):
            if kind == "before_pread" and state.get("open_ok") and not state.get("fired"):
                state["fired"] = True
                raise SystemExit(7)

        proxy = self.patched_os([hook])
        double = _make_open_failing_subclass(
            FROZEN.B1PreadVirtualReader, 10 ** 9, "no se usa", state=state
        )
        with mock.patch.object(FROZEN, "B1PreadVirtualReader", double):
            res = self.run_b1()
        self.assertTrue(state.get("fired"))
        self.assert_never_pass(res, "B1 con SystemExit dentro de callback")
        self.assertEqual(res["status"], "FAIL")
        self.assertIn("SystemExit", res["detail"])
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assert_fds_released(proxy)

    def test_at01_20_systemexit_outside_callbacks_propagates_after_cleanup(self):
        """SystemExit fuera de los callbacks: se propaga y la limpieza ya se ejecutó."""
        proxy = self.patched_os()
        clock = TimeProxy(time, 2, SystemExit(9))
        with mock.patch.object(FROZEN, "time", clock):
            with self.assertRaises(SystemExit):
                self.run_b1()
        self.assertEqual(clock.n, 2)
        self.assert_fds_released(proxy)


class TestIndependence(ProbeFixtureTest):
    def test_at01_21_reference_copies_are_independent(self):
        """Copias de referencia y estados mutables de B1 y B2 no se comparten."""
        captured = {}
        real_b1 = FROZEN._evaluate_b1_independent
        real_b2 = FROZEN._evaluate_b2_independent

        def spy_b1(sf_mod, np_mod, dir_fd, filename, ref_pcm, ref_diag):
            captured["b1"] = (ref_pcm, ref_diag)
            ref_pcm[:] = 0.0
            ref_diag["status"] = "MUTADO_POR_AT01"
            return real_b1(sf_mod, np_mod, dir_fd, filename, ref_pcm, ref_diag)

        def spy_b2(sf_mod, np_mod, dir_fd, filename, ref_pcm, ref_diag):
            captured["b2"] = (ref_pcm, ref_diag)
            return real_b2(sf_mod, np_mod, dir_fd, filename, ref_pcm, ref_diag)

        with mock.patch.object(FROZEN, "_evaluate_b1_independent", spy_b1), mock.patch.object(
            FROZEN, "_evaluate_b2_independent", spy_b2
        ):
            out = FROZEN._evaluate_container_independently(
                SF_B1, np, self.dir_fd, "WAV", self.meta
            )

        ref_b1, diag_b1 = captured["b1"]
        ref_b2, diag_b2 = captured["b2"]
        self.assertIsNot(ref_b1, ref_b2)
        self.assertFalse(np.shares_memory(ref_b1, ref_b2))
        self.assertIsNot(diag_b1, diag_b2)
        self.assertEqual(out["independent_reference"]["status"], "OK")
        self.assertEqual(out["B1"]["status"], "FAIL", "B1 debía fallar con su copia corrupta")
        self.assertEqual(out["B2"]["status"], "PASS", "B2 no debía verse afectado por la mutación de B1")
        self.assertEqual(out["B2"]["phases"]["reference_preparation"], "OK")
        self.assertEqual(out["container_status"], "FAIL")

    def test_at01_22_anchors_and_fds_are_not_shared_between_alternatives(self):
        spy_anchors = []

        class _SpyAnchor(FROZEN.InputAnchorProbe):
            def __init__(self, *a, **k):
                super().__init__(*a, **k)
                spy_anchors.append(self)
                self.sealed_fd = None

            def open_and_seal(self):
                stamp, raw = super().open_and_seal()
                self.sealed_fd = self.fd
                return stamp, raw

        proxy = self.patched_os()
        with mock.patch.object(FROZEN, "InputAnchorProbe", _SpyAnchor):
            out = FROZEN._evaluate_container_independently(
                SF_B1, np, self.dir_fd, "WAV", self.meta
            )
        self.assertEqual(out["B1"]["status"], "PASS")
        self.assertEqual(out["B2"]["status"], "PASS")
        self.assertEqual(len(spy_anchors), 3, "referencia + ancla de B1 + ancla de B2")
        ref_anchor, b1_anchor, b2_anchor = spy_anchors
        self.assertIsNot(b1_anchor, b2_anchor)
        self.assertIsNot(ref_anchor, b1_anchor)
        self.assertIsNot(b1_anchor.stamp0, b2_anchor.stamp0, "Stamp_0 no debe compartirse")
        self.assertEqual(b1_anchor.filename, b2_anchor.filename)
        for a in spy_anchors:
            self.assertIsNotNone(a.sealed_fd, "cada ancla debia quedar sellada")
        for a in spy_anchors:
            self.assertEqual(a.state, FROZEN.ST_CLOSED_CONFIRMED)
        self.assert_fds_released(proxy)

    def test_at01_23_b1_failure_does_not_alter_b2_outcome(self):
        proxy = self.patched_os()
        double = _make_open_failing_subclass(
            FROZEN.B1PreadVirtualReader, 1, "INYECCIÓN AT-01: B1 falla en su primer lector"
        )
        with mock.patch.object(FROZEN, "B1PreadVirtualReader", double):
            out = FROZEN._evaluate_container_independently(
                SF_B1, np, self.dir_fd, "WAV", self.meta
            )
        self.assertEqual(out["B1"]["status"], "FAIL", out["B1"])
        self.assertEqual(out["B1"]["failure_category"], "open")
        self.assertEqual(out["B2"]["status"], "PASS", out["B2"])
        self.assertEqual(out["container_status"], "FAIL")
        self.assertNotEqual(out["container_status"], "PASS")
        self.assert_fds_released(proxy)


# --------------------------------------------------------------------------------------
# AT01-24..25 — Auxiliares de cierre/verificación (unitarias sobre código real)
# --------------------------------------------------------------------------------------


class TestSafeHelpers(unittest.TestCase):
    def test_at01_24_safe_close_handle_states(self):
        close_errors = []

        class _Raises:
            def close(self):
                raise OSError(errno.EBADF, "INYECCIÓN AT-01: close falló")

        class _Unconfirmed:
            def close(self):
                return FROZEN.ST_CLOSE_ATTEMPTED_UNCONFIRMED

        class _Confirmed:
            def close(self):
                return FROZEN.ST_CLOSED_CONFIRMED

        self.assertEqual(
            FROZEN._safe_close_handle(None, "nulo", close_errors), FROZEN.ST_NOT_ENTERED
        )
        self.assertEqual(close_errors, [])
        self.assertEqual(
            FROZEN._safe_close_handle(_Raises(), "roto", close_errors),
            FROZEN.ST_CLOSE_ATTEMPTED_UNCONFIRMED,
        )
        self.assertEqual(len(close_errors), 1)
        self.assertIn("close(roto)", close_errors[0])
        self.assertEqual(
            FROZEN._safe_close_handle(_Unconfirmed(), "no_conf", close_errors),
            FROZEN.ST_CLOSE_ATTEMPTED_UNCONFIRMED,
        )
        self.assertEqual(len(close_errors), 2)
        self.assertIn("close(no_conf)", close_errors[1])
        self.assertEqual(
            FROZEN._safe_close_handle(_Confirmed(), "ok", close_errors),
            FROZEN.ST_CLOSED_CONFIRMED,
        )
        self.assertEqual(len(close_errors), 2)

    def test_at01_25_safe_verify_final_anchor_never_reports_ok_on_failure(self):
        verify_errors = []

        class _Raising:
            def verify_final(self):
                raise RuntimeError("INYECCIÓN AT-01: verify_final levantó")

        class _False:
            def verify_final(self):
                return False, "sello alterado"

        self.assertEqual(
            FROZEN._safe_verify_final_anchor(None, verify_errors),
            (False, "anchor_not_initialized"),
        )
        self.assertFalse(FROZEN._safe_verify_final_anchor(_Raising(), verify_errors)[0])
        self.assertEqual(len(verify_errors), 1)
        self.assertIn("verify_final", verify_errors[0])
        ok, msg = FROZEN._safe_verify_final_anchor(_False(), verify_errors)
        self.assertFalse(ok)
        self.assertEqual(msg, "sello alterado")
        self.assertEqual(len(verify_errors), 2)


class TestCffiDefect(ProbeFixtureTest):
    def test_at01_26_b1_blocked_by_cffi_callback_type_with_real_soundfile(self):
        """Defecto reproducido: cffi 2.0.0 rechaza el tipo de callback literal del código."""
        with self.assertRaises(Exception) as ctx:
            sf._ffi.callback("sf_count_t(const void *, sf_count_t, void *)")
        self.assertIn("expected ')'", str(ctx.exception))
        proxy = self.patched_os()
        res = self.run_b1(sf_mod=sf)  # soundfile real, sin el ajuste de SF_B1
        self.assertEqual(res["status"], "FAIL", res)
        self.assertEqual(res["failure_category"], "open")
        self.assertIn("expected ')'", res["detail"])
        self.assertEqual(res["close_states"]["anchor"], FROZEN.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["teardown_errors"], [])
        self.assert_fds_released(proxy)


if __name__ == "__main__":
    print("Fuente congelada:", FROZEN_PATH)
    print("sha256:", FROZEN_DIGEST)
    print("commit:", FROZEN_COMMIT)
    print("python:", sys.version.split()[0], "| numpy:", np.__version__, "| soundfile:", sf.__version__)
    unittest.main(verbosity=2)
