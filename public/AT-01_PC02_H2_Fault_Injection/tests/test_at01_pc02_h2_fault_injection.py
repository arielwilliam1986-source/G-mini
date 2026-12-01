# -*- coding: utf-8 -*-
"""AT-01 — PC-02 H2 Fault-Injection sobre sonda_pc02_soundfile_io.py congelada."""
import errno
import hashlib
import importlib.util
import os
import sys
import tempfile
import unittest

THIS_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(THIS_DIR)
FROZEN_PATH = os.path.join(BASE_DIR, "frozen", "sonda_pc02_soundfile_io.py")
EXPECTED_FROZEN_SHA256 = "428f43e669471504a7e53d2ca57869c300f23659e113fc3f5f49479c7105081f"

if THIS_DIR not in sys.path:
    sys.path.insert(0, THIS_DIR)

from fakes_at01 import FakeNumPy, FakeSoundFileModule, build_synthetic_float32_wav  # noqa: E402


def _load_frozen_sonda():
    with open(FROZEN_PATH, "rb") as fh:
        digest = hashlib.sha256(fh.read()).hexdigest()
    if digest != EXPECTED_FROZEN_SHA256:
        raise AssertionError(f"SHA-256 congelado no coincide: {digest} != {EXPECTED_FROZEN_SHA256}")
    spec = importlib.util.spec_from_file_location("sonda_pc02_frozen", FROZEN_PATH)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


sonda = _load_frozen_sonda()


def _assert_fd_closed(test_case, fd, label="fd"):
    test_case.assertIsNotNone(fd, f"{label} nunca fue capturado")
    with test_case.assertRaises(OSError, msg=f"{label}={fd} sigue abierto en kernel") as ctx:
        os.fstat(fd)
    test_case.assertEqual(
        ctx.exception.errno,
        errno.EBADF,
        f"{label}={fd} lanzo errno={ctx.exception.errno} en vez de EBADF",
    )


class _SpyHooks:
    """Observadores pasivos / inyector de fallo de constructor sin alterar limites try/finally."""

    def __init__(self, b2_ctor_fail_on=None):
        self.anchors = []
        self.b1_readers = []
        self.b2_readers = []
        self._b2_ctor_fail_on = b2_ctor_fail_on
        self._orig_anchor_open = sonda.InputAnchorProbe.open_and_seal
        self._orig_b1_cls = sonda.B1PreadVirtualReader
        self._orig_b2_cls = sonda.B2ReopenVerifiedReader

    def __enter__(self):
        hooks = self

        def _obs_open_and_seal(anchor_self):
            res = hooks._orig_anchor_open(anchor_self)
            hooks.anchors.append((anchor_self, anchor_self.fd))
            return res

        class _ObsB1(hooks._orig_b1_cls):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, **kwargs)
                hooks.b1_readers.append(self)

        class _ObsB2(hooks._orig_b2_cls):
            def __init__(self, *args, **kwargs):
                call_num = len(hooks.b2_readers) + 1
                if hooks._b2_ctor_fail_on == call_num:
                    raise RuntimeError(f"injected B2 constructor failure on call #{call_num}")
                super().__init__(*args, **kwargs)
                hooks.b2_readers.append(self)

        sonda.InputAnchorProbe.open_and_seal = _obs_open_and_seal
        sonda.B1PreadVirtualReader = _ObsB1
        sonda.B2ReopenVerifiedReader = _ObsB2
        return self

    def __exit__(self, _exc_type, _exc, _tb):
        sonda.InputAnchorProbe.open_and_seal = self._orig_anchor_open
        sonda.B1PreadVirtualReader = self._orig_b1_cls
        sonda.B2ReopenVerifiedReader = self._orig_b2_cls


class TestAT01PC02H2FaultInjection(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="at01_pc02_")
        self.np_mod = FakeNumPy()
        self.wav_name = "sintetico_at01.wav"
        self.wav_path = os.path.join(self.tmp.name, self.wav_name)
        wav_bytes, expected_f64 = build_synthetic_float32_wav(sonda, self.np_mod)
        with open(self.wav_path, "wb") as fh:
            fh.write(wav_bytes)
        self.expected_f64 = expected_f64
        self.dir_fd = os.open(self.tmp.name, os.O_RDONLY | os.O_DIRECTORY)

    def tearDown(self):
        try:
            os.close(self.dir_fd)
        except OSError:
            pass
        self.tmp.cleanup()

    def _ref_diag_ok(self):
        return {"status": "OK", "phase": "reference_preparation"}

    def _meta_entry(self):
        return {"filename": self.wav_name, "expected_math_f64": self.expected_f64}

    def test_00_baseline_b1_and_b2_pass_and_close_all_fds(self):
        sf_mod = FakeSoundFileModule()
        with _SpyHooks() as hooks:
            res = sonda._evaluate_container_independently(
                sf_mod, self.np_mod, self.dir_fd, "WAV", self._meta_entry()
            )
        self.assertEqual(res["container_status"], "PASS")
        self.assertEqual(res["B1"]["status"], "PASS")
        self.assertEqual(res["B2"]["status"], "PASS")
        self.assertEqual(res["B1"]["max_abs_diff_reader1"], 0.0)
        self.assertEqual(res["B2"]["max_abs_diff_reader1"], 0.0)
        self.assertTrue(res["B1"]["partial_read_reassembly_exercised"])
        for anchor_obj, fd in hooks.anchors:
            self.assertEqual(anchor_obj.state, sonda.ST_CLOSED_CONFIRMED)
            _assert_fd_closed(self, fd, "anchor_fd")
        for fd_r in sf_mod.captured_b2_fds:
            _assert_fd_closed(self, fd_r, "b2_fd_r")

    def test_01_b1_r2_constructor_failure_closes_r1_and_anchor(self):
        # hasattr(sf_mod, "_snd") en l.1200 (=1), r1.__init__ (=2), r2.__init__ (=3)
        sf_mod = FakeSoundFileModule(
            faults={"b1_snd_access": (3, RuntimeError("injected r2 constructor fail"))}
        )
        with _SpyHooks() as hooks:
            res = sonda._evaluate_b1_independent(
                sf_mod, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "open")
        self.assertEqual(res["phases"]["open"], "ERROR")
        self.assertEqual(len(hooks.b1_readers), 1)
        r1 = hooks.b1_readers[0]
        self.assertTrue(r1.vstate.closed)
        self.assertEqual(
            res["close_states"],
            {"r1": sonda.ST_NOT_ENTERED, "r2": sonda.ST_NOT_ENTERED,
             "rt_trunc": sonda.ST_NOT_ENTERED, "anchor": sonda.ST_CLOSED_CONFIRMED},
        )
        _assert_fd_closed(self, hooks.anchors[0][1], "b1_anchor_fd")

    def test_01b_b1_r2_open_failure_after_r1_open_closes_r1_and_anchor(self):
        sf_mod = FakeSoundFileModule(faults={"sf_open_virtual": (2, "RETURN_NULL")})
        with _SpyHooks() as hooks:
            res = sonda._evaluate_b1_independent(
                sf_mod, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "open")
        self.assertEqual(sf_mod._snd_impl.close_calls, 1)
        self.assertEqual(res["close_states"]["r1"], sonda.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["close_states"]["r2"], sonda.ST_NOT_ENTERED)
        self.assertEqual(res["close_states"]["anchor"], sonda.ST_CLOSED_CONFIRMED)
        self.assertTrue(hooks.b1_readers[0].vstate.closed)
        self.assertTrue(hooks.b1_readers[1].vstate.closed)
        _assert_fd_closed(self, hooks.anchors[0][1], "b1_anchor_fd")

    def test_02_b2_q2_constructor_failure_closes_q1_and_anchor(self):
        sf_mod = FakeSoundFileModule()
        with _SpyHooks(b2_ctor_fail_on=2) as hooks:
            res = sonda._evaluate_b2_independent(
                sf_mod, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "open")
        self.assertEqual(res["phases"]["open"], "ERROR")
        self.assertEqual(len(hooks.b2_readers), 1)
        self.assertEqual(
            res["close_states"],
            {"q1": sonda.ST_NOT_ENTERED, "q2": sonda.ST_NOT_ENTERED, "anchor": sonda.ST_CLOSED_CONFIRMED},
        )
        _assert_fd_closed(self, hooks.anchors[0][1], "b2_anchor_fd")

    def test_02b_b2_q2_open_failure_after_q1_open_closes_both_fds_and_anchor(self):
        sf_mod = FakeSoundFileModule(
            faults={"b2_soundfile_open": (2, RuntimeError("injected q2 SoundFile fail"))}
        )
        with _SpyHooks() as hooks:
            res = sonda._evaluate_b2_independent(
                sf_mod, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertEqual(res["status"], "FAIL")
        self.assertEqual(res["failure_category"], "open")
        self.assertEqual(len(sf_mod.captured_b2_fds), 2)
        self.assertEqual(res["close_states"]["q1"], sonda.ST_CLOSED_CONFIRMED)
        self.assertEqual(res["close_states"]["q2"], sonda.ST_NOT_ENTERED)
        self.assertEqual(res["close_states"]["anchor"], sonda.ST_CLOSED_CONFIRMED)
        _assert_fd_closed(self, sf_mod.captured_b2_fds[0], "q1_fd_r")
        _assert_fd_closed(self, sf_mod.captured_b2_fds[1], "q2_fd_r")
        _assert_fd_closed(self, hooks.anchors[0][1], "b2_anchor_fd")

    def test_03_open_failure_after_reader_construction_releases_resources(self):
        # B1: r1 y r2 construidos; falla r1.open()
        sf_b1 = FakeSoundFileModule(faults={"sf_open_virtual": (1, OSError("EIO in sf_open_virtual"))})
        with _SpyHooks() as h1:
            res_b1 = sonda._evaluate_b1_independent(
                sf_b1, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertEqual(res_b1["status"], "FAIL")
        self.assertTrue(h1.b1_readers[0].vstate.closed)
        self.assertTrue(h1.b1_readers[1].vstate.closed)
        _assert_fd_closed(self, h1.anchors[0][1], "b1_anchor_fd")

        # B2: q1 y q2 construidos; os.open abre fd_r y SoundFile(fd_r) falla en q1.open()
        sf_b2 = FakeSoundFileModule(faults={"b2_soundfile_open": (1, RuntimeError("SoundFile open boom"))})
        with _SpyHooks() as h2:
            res_b2 = sonda._evaluate_b2_independent(
                sf_b2, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertEqual(res_b2["status"], "FAIL")
        self.assertEqual(len(sf_b2.captured_b2_fds), 1)
        _assert_fd_closed(self, sf_b2.captured_b2_fds[0], "b2_q1_fd_r")
        _assert_fd_closed(self, h2.anchors[0][1], "b2_anchor_fd")

    def test_04_close_failure_never_returns_pass(self):
        # 4a) B1: sf_close devuelve -1
        sf_b1 = FakeSoundFileModule(faults={"sf_close": (1, -1)})
        with _SpyHooks() as h1:
            res_b1 = sonda._evaluate_b1_independent(
                sf_b1, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertNotEqual(res_b1["status"], "PASS")
        self.assertEqual(res_b1["status"], "FAIL")
        self.assertEqual(res_b1["failure_category"], "close")
        self.assertEqual(res_b1["phases"]["close"], "ERROR")
        self.assertEqual(res_b1["close_states"]["r1"], sonda.ST_CLOSE_ATTEMPTED_UNCONFIRMED)
        _assert_fd_closed(self, h1.anchors[0][1], "b1_anchor_fd")

        # 4b) B2: sf_obj.close() lanza RuntimeError en q1
        sf_b2 = FakeSoundFileModule(faults={"b2_sf_close": (1, RuntimeError("sf_obj close fail"))})
        with _SpyHooks() as h2:
            res_b2 = sonda._evaluate_b2_independent(
                sf_b2, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        try:
            self.assertNotEqual(res_b2["status"], "PASS")
            self.assertEqual(res_b2["status"], "FAIL")
            self.assertEqual(res_b2["failure_category"], "close")
            self.assertEqual(res_b2["phases"]["close"], "ERROR")
            self.assertEqual(res_b2["close_states"]["q1"], sonda.ST_CLOSE_ATTEMPTED_UNCONFIRMED)
            _assert_fd_closed(self, sf_b2.captured_b2_fds[1], "b2_q2_fd_r")
            _assert_fd_closed(self, h2.anchors[0][1], "b2_anchor_fd")
            # Verificacion empirica del fd_r de q1 ante excepcion de sf_obj.close():
            fd_q1 = sf_b2.captured_b2_fds[0]
            try:
                os.fstat(fd_q1)
                self.q1_fd_leaked_on_sf_close_exc = True
            except OSError as exc:
                self.q1_fd_leaked_on_sf_close_exc = (exc.errno != errno.EBADF)
            # Hallazgo real en sonda_pc02_soundfile_io.py:809-819:
            # cuando sf_obj.close() lanza Exception, close() retorna antes de os.close(fd_r).
            self.assertTrue(
                self.q1_fd_leaked_on_sf_close_exc,
                "Se esperaba constatar si fd_r permanece abierto cuando sf_obj.close() lanza excepcion",
            )
        finally:
            for fd in sf_b2.captured_b2_fds:
                try:
                    os.close(fd)
                except OSError:
                    pass

        # 4c) B2: sf_obj.close() OK pero os.close(fd_r) falla con EBADF (doble cierre externo)
        sf_b2_os = FakeSoundFileModule()
        with _SpyHooks() as h2c:
            orig_close = os.close
            closed_once = set()
            def _bad_close(fd):
                if sf_b2_os.captured_b2_fds and fd == sf_b2_os.captured_b2_fds[0] and fd not in closed_once:
                    closed_once.add(fd)
                    orig_close(fd)
                    raise OSError(errno.EIO, "injected os.close failure")
                return orig_close(fd)
            os.close = _bad_close
            try:
                res_b2_os = sonda._evaluate_b2_independent(
                    sf_b2_os, self.np_mod, self.dir_fd, self.wav_name,
                    self.expected_f64.copy(), self._ref_diag_ok()
                )
            finally:
                os.close = orig_close
        self.assertNotEqual(res_b2_os["status"], "PASS")
        self.assertEqual(res_b2_os["status"], "FAIL")
        self.assertEqual(res_b2_os["close_states"]["q1"], sonda.ST_CLOSE_ATTEMPTED_UNCONFIRMED)
        _assert_fd_closed(self, h2c.anchors[0][1], "b2_anchor_fd")

    def test_05_final_anchor_verification_failure_never_returns_pass(self):
        def _tamper_file():
            with open(self.wav_path, "ab") as fh:
                fh.write(b"\x00")

        # B1: modificacion en disco detectada por InputAnchorProbe.verify_final() real
        sf_b1 = FakeSoundFileModule(faults={"sf_readf_double": (1, _tamper_file)})
        with _SpyHooks() as h1:
            res_b1 = sonda._evaluate_b1_independent(
                sf_b1, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertNotEqual(res_b1["status"], "PASS")
        self.assertEqual(res_b1["status"], "FAIL")
        self.assertEqual(res_b1["phases"]["final_verification"], "ERROR")
        self.assertEqual(res_b1["failure_category"], "final_verification")
        _assert_fd_closed(self, h1.anchors[0][1], "b1_anchor_fd")

        # Restaurar tamano valido antes de B2
        wav_bytes, _ = build_synthetic_float32_wav(sonda, self.np_mod)
        with open(self.wav_path, "wb") as fh:
            fh.write(wav_bytes)

        # B2: reemplazo/mutacion en disco detectada por InputAnchorProbe.verify_final() real
        sf_b2 = FakeSoundFileModule(faults={"b2_read": (1, _tamper_file)})
        with _SpyHooks() as h2:
            res_b2 = sonda._evaluate_b2_independent(
                sf_b2, self.np_mod, self.dir_fd, self.wav_name,
                self.expected_f64.copy(), self._ref_diag_ok()
            )
        self.assertNotEqual(res_b2["status"], "PASS")
        self.assertEqual(res_b2["status"], "FAIL")
        self.assertEqual(res_b2["phases"]["final_verification"], "ERROR")
        self.assertEqual(res_b2["failure_category"], "final_verification")
        _assert_fd_closed(self, h2.anchors[0][1], "b2_anchor_fd")
        for fd_r in sf_b2.captured_b2_fds:
            _assert_fd_closed(self, fd_r, "b2_fd_r")

    def test_06_ordinary_exception_in_b1_still_executes_b2(self):
        # 6a) Excepcion ordinaria dentro de B1 via dependencia externa sf_open_virtual
        sf_mod = FakeSoundFileModule(
            faults={"sf_open_virtual": (1, RuntimeError("unexpected B1 failure"))}
        )
        with _SpyHooks() as hooks:
            res = sonda._evaluate_container_independently(
                sf_mod, self.np_mod, self.dir_fd, "WAV", self._meta_entry()
            )
        self.assertEqual(res["B1"]["status"], "FAIL")
        self.assertEqual(res["B2"]["status"], "PASS")
        self.assertEqual(res["container_status"], "FAIL")
        for _, fd in hooks.anchors:
            _assert_fd_closed(self, fd, "anchor_fd")
        for fd_r in sf_mod.captured_b2_fds:
            _assert_fd_closed(self, fd_r, "b2_fd_r")

        # 6b) Excepcion escapada de _evaluate_b1_independent capturada por _run_isolated_alternative_boundary
        orig_b1 = sonda._evaluate_b1_independent
        def _escaping_b1(*_a, **_kw):
            raise RuntimeError("escaped boundary exception")
        sonda._evaluate_b1_independent = _escaping_b1
        sf_mod2 = FakeSoundFileModule()
        try:
            res2 = sonda._evaluate_container_independently(
                sf_mod2, self.np_mod, self.dir_fd, "WAV", self._meta_entry()
            )
        finally:
            sonda._evaluate_b1_independent = orig_b1
        self.assertEqual(res2["B1"]["status"], "UNKNOWN")
        self.assertTrue(res2["B1"]["escaped_exception"])
        self.assertEqual(res2["B2"]["status"], "PASS")
        self.assertEqual(res2["container_status"], "UNKNOWN")

    def test_07_keyboard_interrupt_and_system_exit_propagate_with_cleanup(self):
        # 7a) B1 KeyboardInterrupt desde sf_readf_double
        sf_ki = FakeSoundFileModule(faults={"sf_readf_double": (1, KeyboardInterrupt("ctrl-c b1"))})
        with _SpyHooks() as h_ki:
            with self.assertRaises(KeyboardInterrupt):
                sonda._run_isolated_alternative_boundary(
                    "B1_PreadVirtualIO", sonda._evaluate_b1_independent,
                    sf_ki, self.np_mod, self.dir_fd, self.wav_name,
                    self.expected_f64.copy(), self._ref_diag_ok()
                )
        self.assertTrue(h_ki.b1_readers[0].vstate.closed)
        self.assertTrue(h_ki.b1_readers[1].vstate.closed)
        _assert_fd_closed(self, h_ki.anchors[0][1], "b1_anchor_fd_ki")

        # 7b) B1 SystemExit desde sf_readf_double
        sf_se = FakeSoundFileModule(faults={"sf_readf_double": (1, SystemExit(42))})
        with _SpyHooks() as h_se:
            with self.assertRaises(SystemExit) as ctx_se:
                sonda._run_isolated_alternative_boundary(
                    "B1_PreadVirtualIO", sonda._evaluate_b1_independent,
                    sf_se, self.np_mod, self.dir_fd, self.wav_name,
                    self.expected_f64.copy(), self._ref_diag_ok()
                )
        self.assertEqual(ctx_se.exception.code, 42)
        self.assertTrue(h_se.b1_readers[0].vstate.closed)
        self.assertTrue(h_se.b1_readers[1].vstate.closed)
        _assert_fd_closed(self, h_se.anchors[0][1], "b1_anchor_fd_se")

        # 7c) B2 KeyboardInterrupt desde SoundFile.read
        sf_b2_ki = FakeSoundFileModule(faults={"b2_read": (1, KeyboardInterrupt("ctrl-c b2"))})
        with _SpyHooks() as h_b2_ki:
            with self.assertRaises(KeyboardInterrupt):
                sonda._run_isolated_alternative_boundary(
                    "B2_ReopenVerifiedFD", sonda._evaluate_b2_independent,
                    sf_b2_ki, self.np_mod, self.dir_fd, self.wav_name,
                    self.expected_f64.copy(), self._ref_diag_ok()
                )
        for fd_r in sf_b2_ki.captured_b2_fds:
            _assert_fd_closed(self, fd_r, "b2_fd_r_ki")
        _assert_fd_closed(self, h_b2_ki.anchors[0][1], "b2_anchor_fd_ki")

        # 7d) B2 SystemExit desde SoundFile.read
        sf_b2_se = FakeSoundFileModule(faults={"b2_read": (1, SystemExit(77))})
        with _SpyHooks() as h_b2_se:
            with self.assertRaises(SystemExit) as ctx_b2_se:
                sonda._run_isolated_alternative_boundary(
                    "B2_ReopenVerifiedFD", sonda._evaluate_b2_independent,
                    sf_b2_se, self.np_mod, self.dir_fd, self.wav_name,
                    self.expected_f64.copy(), self._ref_diag_ok()
                )
        self.assertEqual(ctx_b2_se.exception.code, 77)
        for fd_r in sf_b2_se.captured_b2_fds:
            _assert_fd_closed(self, fd_r, "b2_fd_r_se")
        _assert_fd_closed(self, h_b2_se.anchors[0][1], "b2_anchor_fd_se")

        # 7e) B1 SystemExit dentro de callback CFFI (_cb_read -> os.pread):
        # _PreadVirtualState.record_exc solo marca interrupted=True para KeyboardInterrupt,
        # por lo que SystemExit dentro del callback se convierte en LecturaVirtualFallida6G1 (FAIL)
        # y aun asi libera todos los recursos.
        sf_cb_se = FakeSoundFileModule()
        orig_pread = os.pread
        cb_se_fired = {"done": False}
        def _pread_raises_sysexit(fd, length, offset):
            if sf_cb_se._snd_impl.read_calls >= 1 and offset >= 44 and not cb_se_fired["done"]:
                cb_se_fired["done"] = True
                raise SystemExit(99)
            return orig_pread(fd, length, offset)
        os.pread = _pread_raises_sysexit
        try:
            with _SpyHooks() as h_cb_se:
                res_cb_se = sonda._evaluate_b1_independent(
                    sf_cb_se, self.np_mod, self.dir_fd, self.wav_name,
                    self.expected_f64.copy(), self._ref_diag_ok()
                )
        finally:
            os.pread = orig_pread
        self.assertTrue(cb_se_fired["done"])
        self.assertEqual(res_cb_se["status"], "FAIL")
        self.assertEqual(res_cb_se["failure_category"], "read")
        self.assertTrue(h_cb_se.b1_readers[0].vstate.closed)
        self.assertTrue(h_cb_se.b1_readers[1].vstate.closed)
        _assert_fd_closed(self, h_cb_se.anchors[0][1], "b1_anchor_fd_cb_se")

    def test_08_independence_of_reference_copies_and_mutable_state(self):
        sf_mod = FakeSoundFileModule()
        observed = {}
        orig_b1 = sonda._evaluate_b1_independent
        orig_b2 = sonda._evaluate_b2_independent

        with _SpyHooks() as hooks:
            def _spy_b1(sf_m, np_m, dir_fd, fn, ref_pcm, ref_diag):
                observed["b1_ref_id"] = id(ref_pcm)
                observed["b1_diag_id"] = id(ref_diag)
                observed["anchors_before_b1"] = len(hooks.anchors)
                _assert_fd_closed(self, hooks.anchors[0][1], "ref_anchor_before_b1")
                # Mutar copia asignada a B1 antes de evaluar
                ref_pcm[0, 0] = 999.0
                ref_diag["dirty_from_b1"] = True
                return orig_b1(sf_m, np_m, dir_fd, fn, ref_pcm, ref_diag)

            def _spy_b2(sf_m, np_m, dir_fd, fn, ref_pcm, ref_diag):
                observed["b2_ref_id"] = id(ref_pcm)
                observed["b2_diag_id"] = id(ref_diag)
                observed["b2_saw_dirty_diag"] = ("dirty_from_b1" in ref_diag)
                observed["anchors_before_b2"] = len(hooks.anchors)
                _assert_fd_closed(self, hooks.anchors[1][1], "b1_anchor_before_b2")
                return orig_b2(sf_m, np_m, dir_fd, fn, ref_pcm, ref_diag)

            sonda._evaluate_b1_independent = _spy_b1
            sonda._evaluate_b2_independent = _spy_b2
            try:
                res = sonda._evaluate_container_independently(
                    sf_mod, self.np_mod, self.dir_fd, "WAV", self._meta_entry()
                )
            finally:
                sonda._evaluate_b1_independent = orig_b1
                sonda._evaluate_b2_independent = orig_b2

        self.assertNotEqual(observed["b1_ref_id"], observed["b2_ref_id"])
        self.assertNotEqual(observed["b1_diag_id"], observed["b2_diag_id"])
        self.assertFalse(observed["b2_saw_dirty_diag"])
        self.assertEqual(observed["anchors_before_b1"], 1)
        self.assertEqual(observed["anchors_before_b2"], 2)
        # B1 falla integrity contra la copia mutada, pero B2 sigue PASS intacto
        self.assertEqual(res["B1"]["status"], "FAIL")
        self.assertEqual(res["B1"]["failure_category"], "integrity")
        self.assertEqual(res["B2"]["status"], "PASS")
        self.assertEqual(res["B2"]["max_abs_diff_reader1"], 0.0)
        self.assertEqual(res["B2"]["max_abs_diff_reader2"], 0.0)
        # Cada fase abrio su propio InputAnchorProbe y B2 tuvo 3 FDs concurrentes distintos
        self.assertEqual(len(hooks.anchors), 3)
        self.assertEqual(len(sf_mod.captured_b2_fds), 2)
        b2_live_fds = [hooks.anchors[2][1], sf_mod.captured_b2_fds[0], sf_mod.captured_b2_fds[1]]
        self.assertEqual(len(b2_live_fds), len(set(b2_live_fds)))
        for fd in [fd for _, fd in hooks.anchors] + list(sf_mod.captured_b2_fds):
            _assert_fd_closed(self, fd, "indep_fd")


if __name__ == "__main__":
    unittest.main(verbosity=2)
