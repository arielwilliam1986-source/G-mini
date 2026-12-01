# -*- coding: utf-8 -*-
"""Ejecutor de AT-01 y generador de reporte JSON verificable."""
import hashlib
import importlib.metadata
import io
import json
import os
import platform
import sys
import unittest
from datetime import datetime, timezone

THIS_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(THIS_DIR)
FROZEN_PATH = os.path.join(BASE_DIR, "frozen", "sonda_pc02_soundfile_io.py")
REPORT_PATH = os.path.join(BASE_DIR, "results", "at01_execution_report.json")
EXPECTED_SHA256 = "428f43e669471504a7e53d2ca57869c300f23659e113fc3f5f49479c7105081f"

if THIS_DIR not in sys.path:
    sys.path.insert(0, THIS_DIR)

import test_at01_pc02_h2_fault_injection as test_mod  # noqa: E402


def _probe_pkg(name):
    try:
        return importlib.metadata.version(name)
    except importlib.metadata.PackageNotFoundError:
        return None


def main():
    with open(FROZEN_PATH, "rb") as fh:
        actual_sha256 = hashlib.sha256(fh.read()).hexdigest()

    loader = unittest.TestLoader()
    suite = loader.loadTestsFromTestCase(test_mod.TestAT01PC02H2FaultInjection)
    stream = io.StringIO()
    runner = unittest.TextTestRunner(stream=stream, verbosity=2)
    result = runner.run(suite)

    failed_ids = {tc.id(): tb for tc, tb in result.failures + result.errors}
    skipped_ids = {tc.id(): reason for tc, reason in result.skipped}

    cases = []
    for test_name in loader.getTestCaseNames(test_mod.TestAT01PC02H2FaultInjection):
        full_id = f"{test_mod.TestAT01PC02H2FaultInjection.__module__}.TestAT01PC02H2FaultInjection.{test_name}"
        if full_id in failed_ids:
            status = "FAIL"
        elif full_id in skipped_ids:
            status = "SKIPPED"
        else:
            status = "PASS"
        cases.append({"test": test_name, "status": status})

    report = {
        "mission": "AT-01 — PC-02 H2 Fault-Injection",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "frozen_source": {
            "path": "AT-01_PC02_H2_Fault_Injection/frozen/sonda_pc02_soundfile_io.py",
            "expected_sha256": EXPECTED_SHA256,
            "actual_sha256": actual_sha256,
            "sha256_match": actual_sha256 == EXPECTED_SHA256,
        },
        "environment": {
            "os": platform.platform(),
            "system": platform.system(),
            "release": platform.release(),
            "machine": platform.machine(),
            "python_version": sys.version,
            "dependencies": {
                "numpy": _probe_pkg("numpy"),
                "soundfile": _probe_pkg("soundfile"),
                "cffi": _probe_pkg("cffi"),
                "scipy": _probe_pkg("scipy"),
                "pytest": _probe_pkg("pytest"),
            },
        },
        "summary": {
            "tests_run": result.testsRun,
            "failures": len(result.failures),
            "errors": len(result.errors),
            "skipped": len(result.skipped),
            "was_successful": result.wasSuccessful(),
        },
        "cases": cases,
        "not_run_paths": [
            {
                "id": "native_libsndfile_cffi_and_numpy",
                "status": "NOT_RUN",
                "reason": "numpy, soundfile y cffi nativo no estan instalados en el contenedor; los dobles sustituyen unicamente np_mod y sf_mod.",
            },
            {
                "id": "phase0_probe_main_and_termux",
                "status": "NOT_RUN",
                "reason": "Excluido explicitamente por las instrucciones AT-01 (no ejecutar sonda Fase 0 ni Termux).",
            },
        ],
        "empirical_findings": [
            {
                "id": "H2-F1",
                "component": "B2ReopenVerifiedReader.close (lineas 809-819)",
                "finding": "Cuando sf_obj.close() lanza Exception, close() asigna ST_CLOSE_ATTEMPTED_UNCONFIRMED y ejecuta return antes de os.close(fd_r). Con closefd=False, fd_r queda abierto en kernel (verificado en test_04 subcaso 4b). El evaluador B2 aun reporta FAIL/close correctamente.",
            },
            {
                "id": "H2-F2",
                "component": "_PreadVirtualState.record_exc (lineas 495-500)",
                "finding": "SystemExit lanzado fuera del callback CFFI (sf_readf_double / SoundFile.read) se propaga tras cerrar recursos (test_07 7b/7d). SystemExit lanzado dentro de _cb_read (os.pread) se captura en sticky_error y se convierte en LecturaVirtualFallida6G1 (FAIL/read) cerrando igualmente todos los recursos (test_07 7e).",
            },
        ],
        "unittest_output": stream.getvalue(),
    }

    os.makedirs(os.path.dirname(REPORT_PATH), exist_ok=True)
    with open(REPORT_PATH, "w", encoding="utf-8") as fh:
        json.dump(report, fh, indent=2, ensure_ascii=False)
        fh.write("\n")

    print(stream.getvalue(), end="")
    print(f"Report written to {REPORT_PATH} (was_successful={result.wasSuccessful()})")
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    raise SystemExit(main())
