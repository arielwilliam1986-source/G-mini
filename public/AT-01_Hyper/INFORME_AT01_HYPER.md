# AT-01 — Inyección de fallos H2 sobre la sonda PC-02 congelada

Informe de ejecución. Ejecutor: HyperAI Agent. Director del proyecto: ChatGPT.
Fecha: 2026-12-01 (America/La_Paz).

## 1. Fuente bajo prueba (solo lectura)

| Campo | Valor |
| --- | --- |
| Repositorio | arielwilliam1986-source/SDV-SDI_SGM |
| Commit | cc120f96d25663864a938cf848d0596d1ab797c5 |
| Ruta | herramientas/fase0_termux_6g1/sonda_pc02_soundfile_io.py |
| SHA-256 | 428f43e669471504a7e53d2ca57869c300f23659e113fc3f5f49479c7105081f |
| PROBE_VERSION | 1.2.1 |
| 2030 líneas / 75329 bytes | verificado |

La batería verifica ese hash al importar y **aborta** si no coincide (caso AT01-01).
No se modificó SDV-SDI_SGM: sin rama, sin commit, sin PR, sin clon de escritura.
No se ejecutó main() ni ninguna sonda de Fase 0. Sin audio musical real.

## 2. Dos ejecuciones independientes

| | Corrida A | Corrida B |
| --- | --- | --- |
| Plataforma | Linux 6.8.0-138, x86_64, glibc 2.39 | Android 16, aarch64, Termux |
| Python | 3.12.13 | 3.14.6 |
| numpy | 2.3.5 | 2.5.4 |
| soundfile | 0.12.1 | 0.14.0 |
| libsndfile | 1.2.0 | 1.2.2 |
| cffi | 2.0.0 | 2.1.0 |
| Resultado | **26 tests, OK** (0.050 / 0.054 / 0.054 s) | **26 tests, OK** (0.426 s) |
| Evidencia | logs run_01 … run_06 (paquete de la corrida A) | run_20261201T050903.log |

Corrida A: tres ejecuciones consecutivas del mismo archivo, todas `OK`, código de salida 0.
Run_01 a run_03 documentan fallos del propio arnés, corregidos antes del resultado final;
se conservan sin borrar ni reetiquetar.

## 3. Casos y resultado exigido

| Caso | Comprueba | Veredicto | Resultado exigido al evaluador |
| --- | --- | --- | --- |
| AT01-01 | sha256 de la copia congelada == exigido | PASS | — |
| AT01-02 | evaluadores y clases reales presentes | PASS | — |
| AT01-03 | importar no ejecuta la sonda | PASS | — |
| AT01-04 | control: B1 alcanza PASS | PASS | PASS |
| AT01-05 | control: B2 alcanza PASS | PASS | PASS |
| AT01-06 | B1: fallo al construir r2 tras crear r1 | PASS | FAIL(open), ancla cerrada |
| AT01-07 | B1: fallo al abrir r2 con r1 abierto de verdad | PASS | FAIL(open), r1 cerrado |
| AT01-08 | B1: cierre de lector no confirmado | PASS | FAIL(close), nunca PASS |
| AT01-09 | B1: OSError real al cerrar el ancla | PASS | FAIL(close), nunca PASS |
| AT01-10 | B2: fallo al construir q2 tras crear q1 | PASS | FAIL(open), ancla cerrada |
| AT01-11 | B2: fallo al abrir q2 con q1 abierto de verdad | PASS | FAIL(open), q1 cerrado |
| AT01-12 | B2: fallo de .open() libera el fd_r | PASS | excepción propagada, fd EBADF |
| AT01-13 | B2: fallo de SoundFile.close() | PASS | FAIL(close), nunca PASS |
| AT01-14 | ancla real: mutación post-sellado invalida verify_final | PASS | False |
| AT01-15 | B1: fallo de verificación final | PASS | FAIL(final_verification) |
| AT01-16 | B2: fallo de verificación final | PASS | FAIL(final_verification) |
| AT01-17 | excepción ordinaria en B1 → B2 se ejecuta igual | PASS | B1 UNKNOWN, B2 PASS |
| AT01-18 | KeyboardInterrupt en callback: propaga y limpia | PASS | propaga, ancla cerrada |
| AT01-19 | SystemExit dentro de callback | PASS | FAIL, no propaga (hallazgo) |
| AT01-20 | SystemExit fuera de callbacks | PASS | propaga tras limpiar |
| AT01-21 | copias de referencia y estados mutables independientes | PASS | B1 FAIL, B2 PASS |
| AT01-22 | anclas y descriptores no compartidos | PASS | ambos PASS |
| AT01-23 | fallo de B1 no altera B2 | PASS | B1 FAIL, B2 PASS, global FAIL |
| AT01-24 | _safe_close_handle: estados y registro | PASS | — |
| AT01-25 | _safe_verify_final_anchor: nunca OK al fallar | PASS | — |
| AT01-26 | defecto cffi con soundfile real | PASS | FAIL(open) |

Ningún caso quedó en NOT_RUN. El cierre de descriptores se comprueba con
os.fstat → EBADF sobre cada fd abierto por el código, no con banderas booleanas.

## 4. Hallazgos

### 4.1 B1 no puede abrir con soundfile real (confirmado en ambas plataformas)

ffi.callback("sf_count_t(const void *, sf_count_t, void *)") — el tipo que la sonda usa
para _cb_write — es rechazado con `expected ')'` en cffi 2.0.0 (soundfile 0.12.1) y
también con soundfile 0.14.0 en Termux. Consecuencia: B1PreadVirtualReader.open() lanza
siempre y B1 nunca lee, compara ni cierra; devuelve FAIL/open con
detail = "error: expected ')'". ffi.callback con "void *" sí parsea.

Impacto: la vista B1 es inoperante en el objetivo (Android 16 / Termux) y en Linux.
H2 se sostiene igual (ancla cerrada, jamás PASS), pero un PASS de B1 con libsndfile real
NO está demostrado en ninguna plataforma. Para poder medir el resto de H2, la batería usa
SF_B1: un doble que solo reescribe `const void *` → `void *` (mismo ABI) en _ffi.callback,
conservando libsndfile real, callbacks reales del código, ancla real y descriptores reales.

### 4.2 SystemExit dentro de un callback SF_VIRTUAL_IO no se propaga

_PreadVirtualState.record_exc solo trata KeyboardInterrupt como señal; SystemExit cae en
sticky_error y _check_post_c_call lo convierte en LecturaVirtualFallida6G1 → FAIL sin
propagación. KeyboardInterrupt sí se propaga y limpia (AT01-18). Trato asimétrico medido.

### 4.3 B2ReopenVerifiedReader.close() puede filtrar fd_r

Si sf_obj.close() levanta, el método retorna CLOSE_ATTEMPTED_UNCONFIRMED antes de
os.close(fd_r); el descriptor queda abierto (verificado: fstat no da EBADF). El evaluador
lo degrada correctamente a FAIL/close, pero el fd se filtra (AT01-13).

## 5. Limitaciones declaradas

1. B1 con libsndfile real: NO medido en ninguna plataforma, por 4.1. Su ciclo de vida se
   midió con el doble declarado.
2. FLAC: no ejercitado (fixture WAV). La ruta sf.SoundFile(io.BytesIO) +
   _verify_flac_streaminfo_pure_python queda NOT_RUN.
3. Validación H3 de rutas y dominio android_compartido: NOT_RUN.
4. Los fixtures se crean con tempfile ($TMPDIR), no en el almacenamiento FUSE de Android:
   el comportamiento de pread/dir_fd/O_NOFOLLOW sobre /storage/emulated/0 no se midió.
5. fstat/EBADF: un fd cerrado y reutilizado por otro componente podría enmascarar una fuga;
   se mitiga comprobando de inmediato tras cada evaluación.
6. El archivo de pruebas de la corrida B es una reconstrucción en texto del original de la
   corrida A (el original viajó en un contenedor que fue cancelado por timeout). Ambos dan
   26/26 OK, pero su sha256 no tiene por qué coincidir con el de la corrida A.
7. Sin push a GitHub: el contenedor donde vivía el commit quedó CANCELLED (TIMEOUT) y el
   clúster free-cpu no tenía slot para reiniciarlo.
8. Esta batería no declara ganador entre B1 y B2.

## 6. Reproducción

    cd AT-01_Hyper
    sha256sum frozen/sonda_pc02_soundfile_io.py    # debe dar 428f43e6...
    PYTHONDONTWRITEBYTECODE=1 python3 test_pc02_h2_fault_injection.py

Esperado: "Ran 26 tests ... OK", código de salida 0.

## 7. Versiones exactas de la corrida B

    python3 -c "import sys,platform,cffi,soundfile;print(sys.version.split()[0], platform.machine(), platform.release());print('cffi',cffi.__version__,'soundfile',soundfile.__version__,'libsndfile',soundfile.__libsndfile_version__)"

## 8. Manifiesto verificable de esta carpeta (corrida B)

    258d0cdfe4ed5b6c990e89a755c2e4bc267a96d932f036f554f75e0148aa3a88  test_pc02_h2_fault_injection.py
    428f43e669471504a7e53d2ca57869c300f23659e113fc3f5f49479c7105081f  frozen/sonda_pc02_soundfile_io.py
    33cdc49cd0b181badbb16f5cbf41a459b0bea716a24cce055cbd353f62e0ff35  run_20261201T050903.log

Entorno exacto de la corrida B: Python 3.14.6, aarch64, Android 16 (kernel 16),
cffi 2.1.0, soundfile 0.14.0, libsndfile 1.2.2. Resultado: 26 tests, OK, 0.426 s.

Nota para el auditor: el defecto de 4.1 se reproduce con cffi 2.0.0 (corrida A,
soundfile 0.12.1, x86_64) y con cffi 2.1.0 (corrida B, soundfile 0.14.0, aarch64 /
Android 16). No es una regresión de una sola version ni de una arquitectura.
