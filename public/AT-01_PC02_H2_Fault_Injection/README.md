# AT-01 — PC-02 H2 Fault-Injection

Batería independiente de pruebas dinámicas por inyección de fallos para validar el ciclo de vida de recursos H2 en los evaluadores B1 (`_evaluate_b1_independent`, `B1PreadVirtualReader`) y B2 (`_evaluate_b2_independent`, `B2ReopenVerifiedReader`) de `sonda_pc02_soundfile_io.py`.

## 1. Fuente congelada de referencia

- Repositorio de origen (solo lectura, no modificado): `https://github.com/arielwilliam1986-source/SDV-SDI_SGM`
- Commit fijado: `cc120f96d25663864a938cf848d0596d1ab797c5`
- Archivo original: `herramientas/fase0_termux_6g1/sonda_pc02_soundfile_io.py`
- Copia local congelada (`0444`): `AT-01_PC02_H2_Fault_Injection/frozen/sonda_pc02_soundfile_io.py`
- SHA-256 esperado y verificado: `428f43e669471504a7e53d2ca57869c300f23659e113fc3f5f49479c7105081f`

## 2. Estructura

- `frozen/sonda_pc02_soundfile_io.py`: copia exacta congelada de solo lectura.
- `frozen/PROVENANCE.json`: metadatos de procedencia y hash SHA-256.
- `tests/fakes_at01.py`: dobles únicamente para dependencias externas (`np_mod`, `sf_mod` / `_ffi` / `_snd`) y constructor de fixture sintético WAV `float32`. No reemplaza `InputAnchorProbe`, `B1PreadVirtualReader`, `B2ReopenVerifiedReader`, `_evaluate_b1_independent`, `_evaluate_b2_independent` ni sus bloques `try/finally`.
- `tests/test_at01_pc02_h2_fault_injection.py`: 11 métodos `unittest` que cubren línea base + casos 1 a 8 (incluyendo subcasos).
- `tests/run_at01_report.py`: ejecutor que valida el SHA-256, corre la batería completa y genera `results/at01_execution_report.json`.
- `results/at01_execution_report.json`: reporte estructurado de la ejecución.

## 3. Cobertura de casos (1–8)

- `test_00_baseline_b1_and_b2_pass_and_close_all_fds`: línea base sin fallos; B1 y B2 devuelven `PASS`, todos los `fd` retornan `EBADF` tras `os.fstat`.
- `test_01_*` / `test_01b_*` (Caso 1): fallo tras construir `r1` (`r2.__init__` falla) y fallo tras abrir `r1` (`r2.open()` falla); `r1` y `anchor` se cierran.
- `test_02_*` / `test_02b_*` (Caso 2): fallo tras construir `q1` (`q2.__init__` falla) y fallo tras abrir `q1` (`q2.open()` falla); todos los `fd` abiertos y `anchor` retornan `EBADF`.
- `test_03_*` (Caso 3): fallo de `open()` tras construir lectores en B1 y B2; recursos previos liberados y `fd` cerrados (`EBADF`).
- `test_04_*` (Caso 4): fallo en rutinas de cierre (`sf_close` -> `-1`, `sf_obj.close()` -> `RuntimeError`, `os.close(fd_r)` -> `OSError`); el evaluador nunca retorna `PASS` (`status == "FAIL"`, `failure_category == "close"`).
- `test_05_*` (Caso 5): mutación externa del archivo antes de `InputAnchorProbe.verify_final()` en B1 y B2; detectada como `FAIL` / `final_verification`, sin `PASS` y con limpieza de descriptores.
- `test_06_*` (Caso 6): excepción ordinaria dentro de B1 (y escape en límite `_run_isolated_alternative_boundary`); B2 sigue ejecutándose de forma independiente y cierra sus recursos.
- `test_07_*` (Caso 7): `KeyboardInterrupt` y `SystemExit` desde `sf_readf_double` / `SoundFile.read` se propagan tras cerrar recursos; además `7e` comprueba `SystemExit` dentro de `_cb_read` (`os.pread`).
- `test_08_*` (Caso 8): mutación de `ref_pcm` y `ref_diag` en B1 no contamina la copia de B2; cada fase usa anclas independientes (`EBADF` antes de la siguiente fase) y B2 mantiene 3 `fd` concurrentes distintos todos cerrados al finalizar.

## 4. Hallazgos empíricos y limitaciones

- **Hallazgo H2-F1 (`B2ReopenVerifiedReader.close()`, líneas 809–819)**: cuando `sf_obj.close()` lanza `Exception`, la función asigna `ST_CLOSE_ATTEMPTED_UNCONFIRMED` y ejecuta `return` en la línea 813 **antes** de `os.close(fd_r)` (línea 815). Dado que `SoundFile(fd_r, closefd=False)` no posee `fd_r`, `fd_r` permanece abierto en el kernel (constatado en `test_04`, subcaso `4b`). El evaluador B2 sí evita devolver `PASS` (`status == "FAIL"`).
- **Hallazgo H2-F2 (`_PreadVirtualState.record_exc()`, líneas 495–500)**: `SystemExit` fuera del callback CFFI (`sf_readf_double` / `SoundFile.read`) se propaga limpiamente tras el `finally`; en cambio, `SystemExit` lanzado dentro del callback `_cb_read` (`os.pread`) solo activa `sticky_error` (no `interrupted`) y se traduce en `LecturaVirtualFallida6G1` (`FAIL`/`read`), liberando igualmente todos los descriptores.
- **Ruta `NOT_RUN`**: la ejecución nativa con `numpy`, `soundfile` y `libsndfile` reales no se ejecutó (`NOT_RUN`) porque dichas librerías no están instaladas en el contenedor.

## 5. Reproducción local

```bash
sha256sum AT-01_PC02_H2_Fault_Injection/frozen/sonda_pc02_soundfile_io.py
python3 -B AT-01_PC02_H2_Fault_Injection/tests/test_at01_pc02_h2_fault_injection.py
python3 -B AT-01_PC02_H2_Fault_Injection/tests/run_at01_report.py
```
