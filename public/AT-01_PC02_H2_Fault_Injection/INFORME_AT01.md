# Informe Técnico — AT-01: PC-02 H2 Fault-Injection

- **Repositorio destino previsto:** `https://github.com/arielwilliam1986-source/G-mini`
- **Rama experimental local origen:** `antigravity/AT-01-PC02-H2-fault-injection` (`04361f05b6e0ca9093af662c463304de570f009d`)
- **Base `G-mini/main` inicial:** `6b6d5623745a56d6c10d01033dba964c26aa63b4`
- **Fuente congelada (`SDV-SDI_SGM` sin modificar):** `herramientas/fase0_termux_6g1/sonda_pc02_soundfile_io.py` @ `cc120f96d25663864a938cf848d0596d1ab797c5`
- **SHA-256 verificado:** `428f43e669471504a7e53d2ca57869c300f23659e113fc3f5f49479c7105081f`
- **Resultado de ejecución (`unittest`):** **11 / 11 PASS** (`failures=0`, `errors=0`, `skipped=0`) en `Linux-4.19.0-gvisor-x86_64` / `Python 3.11.2`.
- **Estado de validación:** Pendiente de revisión independiente por el usuario y ChatGPT (Cris).

## Cobertura (Casos 1 a 8 + Línea base)
- `test_00_baseline_b1_and_b2_pass_and_close_all_fds`: PASS
- `test_01_b1_r2_constructor_failure_closes_r1_and_anchor`: PASS
- `test_01b_b1_r2_open_failure_after_r1_open_closes_r1_and_anchor`: PASS
- `test_02_b2_q2_constructor_failure_closes_q1_and_anchor`: PASS
- `test_02b_b2_q2_open_failure_after_q1_open_closes_both_fds_and_anchor`: PASS
- `test_03_open_failure_after_reader_construction_releases_resources`: PASS
- `test_04_close_failure_never_returns_pass`: PASS
- `test_05_final_anchor_verification_failure_never_returns_pass`: PASS
- `test_06_ordinary_exception_in_b1_still_executes_b2`: PASS
- `test_07_keyboard_interrupt_and_system_exit_propagate_with_cleanup`: PASS
- `test_08_independence_of_reference_copies_and_mutable_state`: PASS

## Hallazgos empíricos en la versión congelada
1. **H2-F1 (`B2ReopenVerifiedReader.close()`, líneas 809–819):** cuando `sf_obj.close()` lanza `Exception`, `close()` asigna `ST_CLOSE_ATTEMPTED_UNCONFIRMED` y retorna en la línea 813 antes de `os.close(fd_r)` (línea 815). Con `closefd=False`, `fd_r` queda abierto en kernel (`q1_fd_leaked_on_sf_close_exc == True` en `test_04` subcaso `4b`). El evaluador B2 sí evita devolver `PASS` (`status="FAIL"`, `failure_category="close"`).
2. **H2-F2 (`_PreadVirtualState.record_exc()`, líneas 495–500):** `SystemExit` fuera del callback CFFI (`sf_readf_double` / `SoundFile.read`) se propaga tras cerrar recursos (`7b`/`7d`); dentro de `_cb_read` (`os.pread`, `7e`), activa `sticky_error` y se convierte en `LecturaVirtualFallida6G1` (`FAIL`/`read`), liberando igualmente los recursos.

## Rutas NOT_RUN
- `native_libsndfile_cffi_and_numpy`: `NOT_RUN` (`numpy`, `soundfile` y `cffi` no instalados en el contenedor).
- `phase0_probe_main_and_termux`: `NOT_RUN` (excluido por reglas de `AT-01`).

## Reproducción local
```bash
sha256sum AT-01_PC02_H2_Fault_Injection/frozen/sonda_pc02_soundfile_io.py
python3 -B AT-01_PC02_H2_Fault_Injection/tests/test_at01_pc02_h2_fault_injection.py
python3 -B AT-01_PC02_H2_Fault_Injection/tests/run_at01_report.py
```
