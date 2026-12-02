# SDV-SDI_SGM --- DOCUMENTO MAESTRO DE CONTINUIDAD TÉCNICA

## Respaldo para migración a un nuevo proyecto de ChatGPT

**Fecha de corte:** 24 de noviembre de 2026\
**Proyecto:** `SDV-SDI_SGM`\
**Repositorio oficial:**
https://github.com/arielwilliam1986-source/SDV-SDI_SGM\
**Rama oficial:** `main`\
**Responsable de continuidad y adjudicación técnica:** Cris (ChatGPT)\
**Agente ejecutor externo:** Arena\
**Estado general:** investigación y diseño de seguridad avanzados;
integración en producción NO autorizada.

------------------------------------------------------------------------

# 0. INSTRUCCIONES PARA EL NUEVO PROYECTO

Este documento es la fuente de continuidad de la conversación anterior.
Al comenzar un nuevo proyecto, adjuntar este Markdown y pedir a Cris que
lo lea completo antes de proponer acciones.

Cris debe continuar como auditor y coordinador técnico independiente.
Arena ejecuta las tareas autorizadas y publica evidencia en GitHub. El
usuario actúa como intermediario entre Cris y Arena.

## Reglas de trabajo obligatorias

1.  No dar por completada una tarea porque Arena lo afirme: contrastar
    commits, padres, ramas, archivos, informes y código cuando sea
    posible.
2.  Separar siempre:
    -   hechos observados;
    -   afirmaciones del informe de Arena;
    -   deducciones técnicas;
    -   hipótesis;
    -   UNKNOWN;
    -   adjudicaciones de Cris.
3.  No inventar pruebas, resultados, hashes, identidades ni relaciones
    Git.
4.  Una prueba sintética no demuestra automáticamente comportamiento de
    un motor real.
5.  Una auditoría estática no equivale a una validación empírica.
6.  No interpretar `FAIL=0` como seguridad demostrada si existen UNKNOWN
    o fallos históricos.
7.  No elevar UNKNOWN a PASS por conveniencia.
8.  Toda autorización debe delimitar rama, padre directo, archivos
    permitidos, alcance, prohibiciones y condición de parada.
9.  No asumir que Arena recibió o ejecutó una instrucción hasta que el
    usuario comparta su respuesta.
10. Cris no tiene comunicación directa con Arena: las instrucciones se
    entregan al usuario en un WritingBlock listo para copiar.
11. No hacer merge, cherry-pick, rebase, reset, force push ni
    integración a `main` sin autorización explícita y específica.
12. Mantener las fuentes originales, respaldos y archivos locales del
    usuario intactos salvo autorización expresa.

El usuario delegó las decisiones técnicas en Cris y pidió que Cris tome
las decisiones necesarias, deteniéndose si el usuario detecta algo que
no le convence. Esto no elimina la necesidad de autorización específica
para cambios de producción, integración, audio real o acciones
irreversibles.

------------------------------------------------------------------------

# 1. ROLES Y RESPONSABILIDADES

## Cris

-   Continuidad técnica y memoria de decisiones.
-   Auditoría independiente de informes, código y GitHub.
-   Diseño de pruebas y criterios de aceptación.
-   Adjudicación PASS / FAIL / UNKNOWN.
-   Determinar el siguiente paso y redactar autorizaciones precisas para
    Arena.
-   No afirmar verificaciones que no haya realizado.

## Arena

-   Inspección, diagnóstico, diseño o implementación únicamente dentro
    del alcance autorizado.
-   Publicación de informes y cambios en la rama autorizada.
-   Debe detenerse al completar la tarea solicitada.
-   Sus informes son evidencia declarada por Arena, no verificación
    independiente automática.

## Usuario

-   Intermediario entre Cris y Arena.
-   Comparte instrucciones y devuelve informes/salidas.
-   Puede detener el proceso si algo no le convence.

## Z.ai

-   Colaborador de investigación y auditoría estática en etapas
    anteriores.
-   Su cuota diaria estaba agotada; no contar con su disponibilidad
    salvo confirmación posterior.

------------------------------------------------------------------------

# 2. REPOSITORIO OFICIAL Y ESTADO LOCAL RECUPERADO

## Repositorio

-   Nombre exacto: `arielwilliam1986-source/SDV-SDI_SGM`
-   URL: https://github.com/arielwilliam1986-source/SDV-SDI_SGM
-   Rama fuente oficial: `main`
-   Commit `main` observado durante recuperación local:
    `b64f15ae8b28e46eef3c024dc62c85fe27c69494`
-   PR #2 permanece abierto y no fusionado.
-   PR #2 contiene `AGENTS.md`, reglamento general de agentes v1.1,
    pendiente de revisión/integración. No fusionar sin autorización.

## Recuperación en Termux completada

Se detectó que el error:
`fatal: not a git repository (or any of the parent directories): .git`
se debía a que el usuario estaba fuera de un worktree Git. No indicaba
una caída de GitHub.

Se creó una clonación limpia e independiente:

`$HOME/SDV-SDI_SGM`

Verificaciones realizadas: - raíz:
`/data/data/com.termux/files/home/SDV-SDI_SGM` - `origin`:
`https://github.com/arielwilliam1986-source/SDV-SDI_SGM.git` - rama
inicial: `main` - HEAD inicial: `b64f15a` - `main...origin/main`, árbol
limpio. - `git fetch origin --prune` correcto. - Se descubrieron las
ramas remotas de Arena.

Se creó rama local de seguimiento:

-   Rama local activa: `arena-d18-local`
-   Rama remota seguida: `origin/arena/9a32cda8-sdv-sdi-sgm`
-   HEAD local/remoto observado:
    `ac82b6c3cc46f6f5202c1a14c4aa70c7a67c87e2`
-   Estado limpio: `arena-d18-local...origin/arena/9a32cda8-sdv-sdi-sgm`

`main` quedó intacta en `b64f15a`.

Ramas remotas vistas en Termux tras `fetch`: -
`origin/arena/20d905c7-sdv-sdi-sgm` -
`origin/arena/441a4bf8-sdv-sdi-sgm` -
`origin/arena/532e54a0-sdv-sdi-sgm` -
`origin/arena/89d5c189-sdv-sdi-sgm` -
`origin/arena/91ec2615-sdv-sdi-sgm` -
`origin/arena/9a32cda8-sdv-sdi-sgm` -
`origin/arena/9ce94b15-sdv-sdi-sgm` -
`origin/arena/audioinput-diag-etapa2` -
`origin/arena/ba75a3d5-sdv-sdi-sgm` -
`origin/arena/c7719286-sdv-sdi-sgm` -
`origin/arena/f1c5739f-sdv-sdi-sgm` -
`origin/audioinput-diag-publication` - `origin/main`

La rama `arena/9a32cda8-sdv-sdi-sgm` tiene HEAD `ac82b6c3...`; su padre
directo es `e412d561...`. Termux confirmó que el commit R5 es ancestro
de esa rama.

## Copias locales antiguas preservadas

No son worktrees Git y no deben convertirse en repositorios con
`git init` ni sobrescribirse sin análisis:

-   `~/motor_sdv`
-   `~/SGM_Tools`
-   `~/SGM_Tools_v2_backup`
-   `~/SGM_Tools_backup`
-   `~/sgm_project_v6` (contenido no equivalente al repositorio de
    motores)

Comparaciones Git blob realizadas: -
`~/SGM_Tools/MOTOR_SEP_SDV-SDI_v3.py` coincide exactamente con blob
oficial `72a75f33fc391ae4d9093e2a21b9debfcebdde13`. -
`~/SGM_Tools/mix_delta.py` coincide exactamente con
`cb6e4b75d48781656ad032c8c86e7a3c38d88f8f`. -
`~/SGM_Tools/orquestador_maestro.py` coincide exactamente con
`0cb3c13b4b179ebb265de4466a60dc10d1253baa`. -
`~/motor_sdv/sdv_sdi_mqr_engine.py.bak` difiere de la versión oficial
examinada; no implica por sí mismo corrupción. -
`~/motor_sdv/sdv_sdi_mqr_engine.py` local:
`21ded35df45ef47d83123afec2d8e02cb71788ed`, diferente de blob oficial
conocido `a223b51e380756dc7e41751ed9b3bf01810bdb7c`. -
`~/motor_sdv/mqr_sdi_substem_engine.py`:
`d7577463cb6aafe9a4eaf2d559fc0147069eac89`; no se identificó equivalente
en `main`. - `~/SGM_Tools/preflight_audit.py`:
`cfcb7b7a42c295d8602df5a9b1fc8d7e0c474e29`, diferente de blob oficial
identificado en `main` (`1110e5529ae20fc30568e80ac69b2a807499d58a`) en
una ruta de proyecto; comprobar ruta exacta antes de concluir que se
trata de divergencia del mismo archivo. - `null_test.py` y
`custom_reverb_math.py` locales tienen hashes, pero no se estableció
contraparte oficial exacta en `main`. - No reemplazar los archivos
locales divergentes con los del repositorio. Preservar variantes y
comparar con contexto antes de decidir.

------------------------------------------------------------------------

# 3. REGLAS DSP, AUDIO Y SEGURIDAD

Protección estricta: no modificar sin autorización explícita: - STFT /
ISTFT; - FFT; - hop; - chunking; - máscaras; - fórmulas SDV / SDI; -
consensus; - power / epsilon; - smoothing; - reconstrucción; -
ganancias; - polaridad; - separación o alineación; - parámetros DSP.

No añadir sin autorización: - normalización; - resampling; -
truncamiento; - downmix; - conversión de canales; - autoalineación; -
corrección automática de ganancia/polaridad; - limitación; - EQ; -
dither.

Requisitos y filosofía: - Estéreo completo obligatorio; métricas mono
solo auxiliares. - El Mix original es la referencia fundamental. - Stems
MVSEP pueden orientar, no reemplazar indiscriminadamente el Mix. -
Prioridad: naturalidad, fidelidad al Mix, dinámica, transitorios,
estéreo, timbre y mínima intervención. - Métricas son diagnósticas; la
decisión final perceptual corresponde al usuario. - Arquitecturas A/B/C
son líneas de investigación, sin ganadora adjudicada.

------------------------------------------------------------------------

# 4. ESTADO DE 6G.1 --- CORRECCIÓN DE LECTURA SEGURA DEL MIX

**6G.1 continúa OPEN.** No se ha autorizado integración, implementación
de producción, ejecución con audio real ni Android/Termux.

Referencia histórica de motores: -
`9fedc5b223444e73955d2b899b6a434b0f5c670e`

Riesgos históricos reproducidos: - sustitución de directorios; -
redirección de escrituras; - artefactos incompletos; - symlinks; -
aborto reabriendo ruta nominal; - carreras de archivos; - cierre de
recursos; - otros casos de TOCTOU.

Diseños PDA-1, EA, C/D, E1, F1 y G1 aceptados solo en alcances expresos,
como prototipos o arquitectura de referencia, no como integración de
producción.

G1 limitado a `analysis.json` y `mix SDV.wav` para Hardened/EVO. No
ampliado a MQR.

Distinciones fundamentales: - Identidad de directorio: `fstat(fd_pub)`
comparado con identidad acreditada `(dev, ino)`. - Identidad de archivo
abierto: regular/no symlink/euid; no demuestra integridad de
contenido. - Integridad: hash independiente. - Un proceso del mismo UID
puede modificar contenido incluso si el descriptor y el inode permanecen
iguales. Sin hash independiente, clasificar como lectura anclada, no
como contenido inmutable. - Registry/hash bajo el mismo UID también
puede ser manipulable. - Escrituras simultáneas generalmente no
detectables con los mecanismos descritos.

MQR tiene relectura de `analysis.json` post-publicación (T7), que
requiere lectura anclada y attestation `(dev, ino)`. G1 no cubre
automáticamente archivos MQR `SDV.wav`/`SDI.wav`.

------------------------------------------------------------------------

# 5. RG-FLOW Y BASELINE HARDENED

Commits relevantes: - Auditoría estática por motor:
`28b91187dda1bd79b701970fdede87641044acae` - Rectificaciones A/B/C:
`504e2b9c6d35c1fb24b979c75aab0bec1ccb52a3` - Última adjudicación RG-FLOW
diseño: `92b7c0829978945a90fc082c8b0db43f8a8e534f`

Matriz: - FLOW-1..4: Hardened sin adaptación, inicialmente. - EVO:
verificación empírica de receta pendiente. - MQR: todo bloqueado por
R-14-MQR. - FLOW-5..8: bloqueados por falta de
autorización/dependencias. - FLOW-6-MQR/T7: bloqueado sin attestation
desde `run_experiment`. - R-12 PNG opcional no bloquea flujos
obligatorios. - Integración de motores, ejecución RG-FLOW e integración
a `main` no autorizadas.

Ejecución autorizada RG-FLOW-1..4 Hardened, fixtures sintéticos: -
Commit: `292274b28dd4bef4b68055d5f0d1869c0aa0a02f` - Padre directo:
`92b7c0829978945a90fc082c8b0db43f8a8e534f` - FLOW-1 PASS. - FLOW-2
PASS. - FLOW-3 PASS. - FLOW-4 UNKNOWN como seguridad; D1 y C
reproducidos. - FLOW-4 a1: swap durante procesamiento, rc=2, excepción
LibsndfileError en ruta nominal, no ABORT en ambos árboles; fail-closed
pero D1. - a2 post-publicación rc=0 y `_partial` recreado en árbol
atacante. - b inyección entry final: rc=0, symlink `analysis.json` a
impostor, conjunto mixto; C demostrado. - F1/F2/F3 baselines aceptadas;
F4 solo caracterización insegura.

------------------------------------------------------------------------

# 6. PLAN HARDENED FLOW-1..4 --- CONSOLIDACIÓN DOCUMENTAL

Secuencia de commits: - `cea6652893b3f790b3c47aaab430ef99554c9d00`: plan
inicial P-01..P-09, solo documentos. -
`d7ed220c2c6a1680ece978afaaf242e0a132b965`: rectificación A-D. -
`fc399ece21d59bfe598c3c4058f59ced999f31bd`: consolidación v2.1. -
`84fa356d8261c9be7c4d57783f389898f522bc1b`: v2.2. -
`372a1ce96c6c0933831ace4ecd425d1587c3d6fe`: correcciones. -
`22748622830d1579d7814c51b1f048c58b121110`: plan v2.3.

Plan v2.3 aceptado como diseño consolidado, sin autorización de
implementación.

Hallazgos corregidos: A. Cerrar writers/memmaps/readers ANTES del gate,
conservando anchors. B. Evitar crear archivo, cerrar y reabrir por ruta;
usar FD-passthrough o alternativa documentada por biblioteca. C.
Subdirectorios mediante descriptors anclados. D. `renameat2` con `dirfd`
no garantiza identidad del origen; `RENAME_NOREPLACE` + `fstat`
post-rename de `fd_pub` comparado con `I_run`; fail closed. Límites
same-UID explícitos.

Matriz de obligatoriedad: - `full_processing` solamente. -
`analysis.json`, `analysis.txt`, `engine_log.txt`,
`input_integrity_6g.json`, WAVs SDV/SDI con nombre dinámico:
obligatorios. - `masks/` provisional, prohibido publicado; limpieza
post-rename obligatoria para EXIT_OK. - `masks/*.npy` condicionales con
`--png` o `--keep-masks`. - `png/` y dos PNG condicionales con `--png` y
Matplotlib disponible. - `candidates/` exacto dos niveles solo con
`--write-all-candidates`. - Extras no previstos prohibidos. - R-13
(subdirectorios a dos niveles) seguía pendiente de validación real. -
R-35 incluido en v2.3.

P-08 ciclo: 1. terminar escrituras; 2. cerrar/acreditar writers WAV,
memmaps, readers, Tee y FDs; 3. retener `fd_run`, `fd_padre`,
`fd_masks`, `fd_candidates` y descriptores de grupos; 4. gate 1; 5.
publicar; 6. limpiar `masks/` mediante descriptors; 7. gate 2; 8. cerrar
descriptors en orden inverso; 9. EXIT_OK.

Plan v2.3 aceptado documentalmente. No se implementó.

------------------------------------------------------------------------

# 7. FEASIBILITY-1 --- VALIDACIÓN AISLADA DE MECANISMOS

Autorizada como experimentación aislada con fixtures sintéticos, no
producción.

Padre obligatorio: `22748622830d1579d7814c51b1f048c58b121110`. Rama
original de Arena: `arena/f1c5739f-sdv-sdi-sgm`.

Alcance: - F1: R-13 recorrido de candidatos a dos niveles por dirfd. -
F2: procfs `/proc/self/fd/`, comportamiento y alternativa. - F3:
soundfile 0.13.1 `sf_open_fd`/`closefd=False`; NumPy 1.26.4 memmap. -
F4: limpieza masks mediante FD relativo. - F5: Linux `renameat2`,
`RENAME_NOREPLACE`, colisiones y sustitución. - F6: ciclo de vida y
cierre de recursos.

Primera ejecución: - Commit `a94f50793dfa97bb7074bb3e20fe2d42c3306596`,
padre directo `227486...`. - Dos archivos nuevos: arnés e informe. -
Arena reportó F1-F6 PASS, pero Cris detectó defectos metodológicos en
agregación, ledger, ausencia real de procfs, cleanup nominal y
comparación de muestras.

R1: - Commit `71d928bbf3a7ee9ebed92a94da005d120ed42de7`, padre
`a94f507...`. - Corregía agregación, ledger, alternativa procfs,
muestras y cleanup. - Cris detectó precedencia UNKNOWN antes de FAIL,
aperturas negativas no registradas y rama renameat2 no disponible mal
gestionada.

R2: - Commit `ef90a45ceeeaa02be0c1d1a9f647a9490219e0cf`, padre
`71d928bb...`. - Cris auditó y aceptó FEASIBILITY-1-R2 como validación
empírica aislada F1-F6 en el entorno Linux documentado. - Reportó 48/48
obligatorias, sin fugas observadas, dos corridas equivalentes. -
Evidencia aceptada solo para el entorno aislado descrito. -
Limitaciones: R-13 real motor, R-15 performance, hash G1,
Android/Termux, procfs realmente ausente y renameat2 realmente ausente.

No implica integración ni autorización de motores.

------------------------------------------------------------------------

# 8. AUDITORÍA ESTÁTICA DEL MOTOR HARDENED Y DISEÑO COMPLEMENTARIO

Auditoría estática: - Commit de informe:
`2438559092c1970b99c069987cc30dad9ab0d689`, padre `ef90a45...`. -
Complemento de adjudicación: `1b9f5be554860d36ab274bf23514bfe8de380d93`,
padre `243855...`. - Diseño técnico complementario:
`981c29c29367b2f4ec3928f9d3fadd930edb5eb0`, padre `1b9f5be...`. -
Rectificación v2: `30b2b0aebdd46480aee30a3f5e6e86cac1447052`. - v3:
`f7450b9d0220a947692154507d02e6ccc986cb9d`. - v4:
`4feccd86806202eb723461287fa60da3a71f3654`. - v5:
`e4eec2e9283b6b9551ca09ead03af99d185803f8`. - Adjudicación final v1:
`739877abdadb4e523ba8b9762d5e9dcb48a2dae7`. - Adjudicación final v2:
`15b0b82f8a066a74f514df3d505fe70748b8d744`.

Correspondencia estática encontró P-01..P-09 no integrados en el motor
real: - `create_run_dir()` devuelve rutas y cierra descriptors de
acreditación; diseño requiere conservar `fd_run`/`fd_padre`. -
`CandidateRunner` entrega paths a `sf.SoundFile`; diseño requiere FD
passthrough. - `_open_memmap()` abre por paths; diseño requiere anchors
y estrategia validada. - `post_wav_identity()` reabre WAVs por paths. -
Informes JSON/TXT escritos por paths. - `publicar_dir_6g1()` usa paths
absolutos, `_AT_FDCWD`, sin acreditación `fd_pub`. - `shutil.rmtree()`
limpia masks por path y advierte si falla. - Memmaps liberados por
referencias (`del mm`) sin cierre explícito inequívoco. - Inputs guía
reabiertos por path tras `probe_file`, sin continuidad de identidad.

Adjudicaciones: - P-01..P-09 y FLOW-1..4 aplican solo a
`full_processing`; `single_pair` excluido de los gates P-01..P-09. -
SR-EI-1 (identidad de entradas guía) aplica tanto a `full_processing`
como a `single_pair`: reapertura controlada, `fstat`, comparar
`(dev,ino)` con FileInfo, fail-closed, entregar mismo descriptor a
soundfile. - SR-EI-1 propuesto, no integrado. - Mecanismo técnico
propuesto: `sf.SoundFile(fd, mode="r", closefd=False)` con soundfile
0.13.1; no confundir con prueba del motor. - `GuiaHandle` propuesto;
cerrar reader y FD independientemente incluso si el cierre reader falla;
conservar primer error. - Identidad del inode no garantiza contenido
inmutable frente a mismo UID. - FLAC vía FD UNKNOWN. - D-16: regresión
comparativa de `single_pair` pendiente de autorización. - D-18:
acreditación de identidad de mapping real pendiente. - D-19: traversal
de componentes de path y symlink purity propuesta, no adjudicada como
obligatoria. - Alternativas memmap A/B/C propuestas, no validadas en
motor. - `/proc/self/maps` debe parsear `dev` comparable con `st_dev`. -
No-leak single_pair UNKNOWN. - Android/Termux no validado.

Diseño de preintegración cerrado documentalmente. No es permiso para
implementar.

------------------------------------------------------------------------

# 9. FEASIBILITY-D18 --- INVESTIGACIÓN DE NUMPY.MEMMAP Y /proc/self/maps

## 9.1 D18 inicial

Autorización: solo arnés aislado y fixtures sintéticos. No tocar motores
ni ejecutar audio real/Android.

Commit: - `91ebfd0358db1796373320bf4818b377ea9eddf0` - Padre directo:
`15b0b82...` - Dos archivos nuevos: arnés D18 y reporte.

Resultado reportado por Arena: - 22 PASS, 1 FAIL, 2 UNKNOWN (25
pruebas). - C5 FAIL: `_mmap.close()` con array NumPy vivo causó SIGSEGV
(`rc=-11`) reproducido según el informe. - E1/E2 UNKNOWN: procfs
ausente/ilegible simulado. - E5 PermissionError al leer
`/proc/1/maps`. - Cris encontró que el informe afirmaba tres
reproducciones C5, pero el arnés inicial solo ejecutaba un subproceso;
también encontró problemas en comprobación de offset, OpenRecorder y
parser de maps.

## 9.2 D18-R1

Commit: - `b4eee7d5bd6620d58643e6a6627943a24687c037` - Padre:
`91ebfd...` - Dos archivos modificados.

Correcciones: - C8 verifica offset compartido con `lseek`. -
OpenRecorder corregido para `builtins.open`. - C5 ejecutado en tres
subprocesos independientes; SIGSEGV 3/3 según informe. - Parser verifica
líneas no interpretables y no acredita sweep incompleto.

Resultado: - 24 PASS, 1 FAIL, 2 UNKNOWN, 27 pruebas. - Cris aceptó las
correcciones, pero C5 permanece FAIL histórico.

## 9.3 D18-R2 --- ciclo de vida seguro de numpy.memmap

Commit: - `f206980f9279e5793756496b2ceb563d92859b30` - Padre directo:
`b4eee7d...` - Dos archivos nuevos.

Resultados reportados: - 16 PASS, 0 FAIL, 3 UNKNOWN, 19 pruebas; global
UNKNOWN. - A1-A6 PASS: liberar referencias raíz, slices, views,
contenedores y referencias exportadas. - B1-B5 PASS, B6 UNKNOWN:
referencia externa retenida. - A/B/C: alternativas de ownership; A y C
conservan FD motor, B no ofrece las mismas garantías. - D1/D2 UNKNOWN
con referencias retenidas. - `gc.collect()` observación de CPython
3.11.2 / NumPy 1.26.4, no garantía universal. - El cierre del mmap
ocurre al finalizar referencias y finalizador; no llamar `_mmap.close()`
con arrays vivos. - C5 histórico FAIL preservado.

Cris encontró que `count_maps()` descartaba líneas no parseadas y
`fds_with_identity()` ignoraba errores de inspección de `/proc/self/fd`.

## 9.4 D18-R2-R1

Commit: - `709991589255239208340d0db6907d1cbb91609e` - Padre:
`f206980...` - Dos archivos modificados. - Se corrigió parsing de maps y
registro de errores de descriptores. - Resultado reportado: 12 PASS, 13
UNKNOWN (25 subpruebas), global UNKNOWN. - Los `fd3`/ghosts generaron
UNKNOWN en vez de ignorarse. - Cris encontró que `os.listdir(fd_dir)`
podía escapar de la captura y faltaba clasificación detallada de
errores.

## 9.5 D18-R2-R2

Commit: - `66978202fb6f9211d71b6114614ae38254adac6a` - Padre:
`7099915...` - Dos archivos modificados. - Resultado reportado: 18 PASS,
0 FAIL, 16 UNKNOWN, 34 subpruebas, global UNKNOWN. - Cris detectó
errores de clasificación de ENOENT/fdinfo, tests que no validaban el
resultado que afirmaban y uso de path en vez de descriptor relativo.

## 9.6 D18-R2-R3

Commit: - `03422d6b69b83b590cead24e6aaba9c9c46c1e23` - Padre:
`6697820...` - Dos archivos modificados. - Resultado reportado: 18 PASS,
0 FAIL, 17 UNKNOWN, 35 subpruebas. - Se corrigió propagación UNKNOWN,
clasificación conservadora de ENOENT+fdinfo ausente como UNKNOWN_CAUSE y
se ejecutaron escenarios A/B/C reales para propagación con inventario
incompleto/completo. - Cris encontró que el cierre final de dirfd podía
fallar silenciosamente y que la inspección no estaba anclada realmente.

## 9.7 D18-R2-R4

Commit: - `e412d561b50cf358d21609d76646fc4a361cd0fb` - Padre:
`03422d6...` - Dos archivos modificados. - Resultado reportado: 20 PASS,
0 FAIL, 17 UNKNOWN, 37 subpruebas. - R4-B aceptado:
`os.stat(name, dir_fd=dirfd)` para inspección anclada; modo path
explícitamente no anclado. - R4-A parcialmente aceptado: cierre tras
error de listdir; pero el cierre final normal todavía podía descartar
silenciosamente un error. - Cris pidió R5.

## 9.8 D18-R2-R5 --- estado actual

Commit: - **`ac82b6c3cc46f6f5202c1a14c4aa70c7a67c87e2`** - Padre
directo: `e412d561b50cf358d21609d76646fc4a361cd0fb` - Rama:
`arena/9a32cda8-sdv-sdi-sgm` - Exactamente dos archivos modificados: -
`ETAPA_6G1_CORRECCION_LECTURA_SEGURA/scripts/arnes_feasibility_d18_r2_numpy_6g1.py` -
`INFORME_FEASIBILITY_D18_R2_NUMPY_6G1.md` - GitHub compare verificado:
un commit ahead, dos archivos, sin motores. - Termux confirmó HEAD
exacto y que R5 es ancestro de la rama. - SHA-256 reportados por
Arena: - arnés:
`c4c4c5307e80505935b6ae3506eb69045c8583e97ac85013050362f95e3275d7` -
informe:
`f3f0bb9d8f800b8e1e26e4dd6b39f943246211f29324963c61001eafc8cb2786` Cris
no recalculó esos hashes de forma independiente.

### R5-A: implementación inspeccionada

En `fds_with_identity()`: - El inventario se construye como
`FdInventory(matched, errors, complete, dirfd, enum_mode)`. - En
`finally`, se intenta `os.close(dirfd)`. - Si `close()` falla, se agrega
registro con fase `cierre`, descriptor, tipo, errno, contexto y nota. -
`complete=False`. - Se modifica `inv.complete=False`. - No se reintenta
`close()` a ciegas. - No se afirma que descriptor quedó cerrado.

La implementación inspeccionada parece coherente para el manejo del
fallo final de cierre. R5-A aceptado técnicamente, sujeto a completar la
adjudicación de extremo a extremo.

### R5-B: prueba R2-C13

Arena reporta que fuerza `OSError(EBADF)` en el `os.close(dirfd)` del
`finally` después de enumeración e inspección correctas.

Verifica: 1. modo `dirfd`; 2. cierre intentado; 3. error registrado con
contexto; 4. `complete=False`; 5. controlador dependiente UNKNOWN; 6. no
se afirma PASS ni cierre efectivo; 7. diferencia respecto de R2-C11.

**Hallazgo metodológico de Cris:** en el código R2-C13, P5 no ejecuta el
controlador real. Calcula el resultado directamente:
`v_contr = "UNKNOWN" if not inv.complete else "PASS"`. Por tanto P5 no
prueba propagación de extremo a extremo; solo reproduce la regla
esperada dentro de la propia prueba.

R2-C10 sí ejecuta escenarios A/B/C reales (`test_a1`, `test_b1`,
`test_b5`, `test_c_b`) con inventario simulado completo/incompleto y
comprueba que producen UNKNOWN cuando `complete=False`. Pero R2-C10 no
inyecta un fallo real de `close()` dentro de esos escenarios. No
sustituye la prueba específica R5 de cierre final.

### R5-C: regresión y conteos

Informe Arena: - PASS=21 - FAIL=0 - UNKNOWN=17 - Total=38 subpruebas -
Veredicto global: UNKNOWN (precedencia FAIL \> UNKNOWN \> PASS).

PASS:
`A2,A3,A4,A5,A6,B3,B4,D3,D4,R2-C1,R2-C4,R2-C6,R2-C7,R2-C9,R2-C10,R2-C11,R2-C12,R2-C13,R1-A1,R1-A2,R1-B1`

UNKNOWN:
`A1,B1,B2,B5,B6,C-A,C-B,C-C,D1,D2,R2-C2,R2-C3,R2-C5,R2-C8,R1-A3,R1-A4,R1-B2`

Los 37 escenarios anteriores conservan sus veredictos; R5 agrega R2-C13
PASS.

C5 histórico SIGSEGV 3/3 se conserva como FAIL y no se reejecuta. No se
fuerza `_mmap.close()` con referencias vivas. No se promete garantía
universal de `gc.collect()`.

### Adjudicación actual de Cris

-   R5-A: **aceptada técnicamente** según código inspeccionado.
-   R5-B: **parcialmente aceptada**; P1-P4/P6-P7 son evidencia útil,
    pero P5 no ejecuta controlador real.
-   R5-C: regresión aceptada según informe y trazabilidad, con las
    limitaciones declaradas; Cris no reprodujo localmente la ejecución
    completa.
-   R5: **parcialmente aceptado; no cerrado**.
-   FEASIBILITY-D18: **global UNKNOWN** en D18-R2. C5 permanece como
    FAIL histórico de D18-R1.
-   No hay autorización de integración.

------------------------------------------------------------------------

# 10. PRÓXIMA ACCIÓN EXACTA --- RECTIFICACIÓN R5-B / D18-R2-R6

La próxima acción recomendada por Cris es una corrección metodológica
focalizada, no una nueva investigación amplia.

## Objetivo

Demostrar que un fallo real inyectado de `os.close(dirfd)` dentro de
`fds_with_identity()` produce: - inventario `complete=False`; - error de
cierre registrado; - propagación a escenarios reales A/B/C; - veredicto
UNKNOWN; - nunca PASS a partir del inventario incompleto; - sin
convertir automáticamente el caso en FAIL artificial.

## Qué debe corregirse

1.  No calcular manualmente
    `v_contr = "UNKNOWN" if not inv.complete else "PASS"` y presentarlo
    como prueba del controlador.
2.  Inyectar el fallo de cierre final en el punto real de adquisición
    del inventario.
3.  Ejecutar el flujo real de los escenarios A/B/C que consumen el
    inventario y producen veredicto.
4.  Comprobar que el mismo inventario afectado por el fallo de cierre
    llega al escenario/controlador, sin sustituir posteriormente el
    resultado por un inventario fabricado.
5.  Comprobar UNKNOWN en cada escenario que dependa de esa acreditación.
6.  Incluir contraste completo cuando sea válido, para demostrar que el
    UNKNOWN depende de la incompletitud y no está hardcodeado.
7.  Si la arquitectura del arnés no permite inyectar el fallo en esos
    escenarios sin alterar su semántica, documentarlo como UNKNOWN y no
    afirmar que se ha demostrado.
8.  Preservar todos los veredictos históricos, incluido C5 FAIL.
9.  Reejecutar el conjunto completo solo si puede hacerse sin tocar el
    comportamiento prohibido; no volver a forzar `_mmap.close()` con
    referencias vivas.
10. Mantener precedencia FAIL \> UNKNOWN \> PASS.

## Alcance sugerido de autorización para Arena

-   Rama: `arena/9a32cda8-sdv-sdi-sgm`.
-   Padre directo obligatorio:
    `ac82b6c3cc46f6f5202c1a14c4aa70c7a67c87e2`.
-   Solo modificar:
    -   `ETAPA_6G1_CORRECCION_LECTURA_SEGURA/scripts/arnes_feasibility_d18_r2_numpy_6g1.py`
    -   `INFORME_FEASIBILITY_D18_R2_NUMPY_6G1.md`
-   Un único commit hijo directo.
-   Exactamente dos archivos modificados.
-   No tocar motores, `lectura_segura_6g1.py`, plan v2.3, diseño v5 ni
    adjudicación final.
-   No ejecutar audio real, Android/Termux, DSP ni pruebas de
    producción.
-   No tocar EVO/MQR, D-16, FLOW-5..8, `main` ni PR #2.
-   No merge, cherry-pick, rebase, reset, force push.
-   No cambiar la rama por conveniencia ni reescribir historia.
-   Detenerse después de publicar e informar commit, padre, diff,
    archivos, evidencia y limitaciones.

**Cris debe redactar la autorización final en un WritingBlock para que
el usuario la entregue a Arena.** No afirmar que Arena la recibió hasta
ver su respuesta.

------------------------------------------------------------------------

# 11. PENDIENTES MAYORES DE 6G.1

-   D-16: regresión comparativa `single_pair`, pendiente de
    autorización.
-   D-18: identidad de mappings `/proc/self/maps` y ciclo de vida mmap
    en el motor real, UNKNOWN/no integrado.
-   D-19: recorrido completo de componentes de path y pureza symlink,
    propuesto.
-   FLAC por descriptor: UNKNOWN.
-   Alternativas memmap A/B/C: diseño propuesto, no validado en motor.
-   Acreditación real de mappings `(dev,ino)` en motor: no integrada.
-   Retención/liberación de referencias single_pair: no-leak UNKNOWN.
-   Anchors transitorios single_pair: propuestos, no validados.
-   Android/Termux: no hay validación del motor.
-   R-15 rendimiento: no medido.
-   R-13 recorrido real de candidates a dos niveles: no validado en
    motor.
-   R-05 MQR bifásico: pendiente.
-   R-06 Hardened/EVO gestión de recursos: pendiente.
-   R-11 SIGTERM/SIGKILL: pendiente.
-   R-12 PNG opcional: pendiente, no bloquea flujos obligatorios.
-   R-14-MQR recipe: pendiente.
-   R-18 compatibilidad `fileobj-dup` harness: pendiente.
-   R-28/R-35: requisitos documentales del plan, no asumir
    implementación.
-   MQR T7 lectura anclada: no resuelta.

------------------------------------------------------------------------

# 12. REGLAS DE AUTORIZACIÓN Y SEGURIDAD GIT

-   `main` está protegida por ruleset `Proteger main`: prohíbe delete y
    force push, exige PR, 0 approvals, sin bypass observado.
-   PR #2 abierto, no fusionado.
-   El conector GitHub de Cris es de lectura para las operaciones
    probadas; no asumir que puede escribir.
-   No pedir ni compartir PAT, contraseñas o secretos.
-   Termux debe trabajar desde `~/SDV-SDI_SGM` o usando `git -C`.
-   La rama local `arena-d18-local` sigue a
    `origin/arena/9a32cda8-sdv-sdi-sgm`.
-   No hacer push desde esa rama hasta que exista autorización expresa.
-   Mantener `main` limpia.
-   Nunca asumir que un commit publicado en rama Arena está listo para
    producción.

------------------------------------------------------------------------

# 13. FORMATO RECOMENDADO PARA INFORMES DE ARENA

Cada informe debe incluir: 1. Objetivo y alcance autorizado. 2. Rama,
HEAD inicial y árbol limpio. 3. Padre directo obligatorio y verificado.
4. Commit resultante y padre directo. 5. `git diff --stat` y lista
exacta de archivos. 6. Evidencia de que no se tocaron archivos
prohibidos. 7. Procedimientos reproducibles, comandos, versiones y
entorno. 8. Fixtures y condiciones exactas. 9. Resultados PASS / FAIL /
UNKNOWN por subprueba. 10. Evidencia cruda y errores, sin ocultar
excepciones. 11. Hashes SHA-256 y procedimiento de cálculo. 12.
Limitaciones y afirmaciones no demostradas. 13. Confirmación de que se
detuvo tras publicar. 14. No atribuir a Cris una adjudicación que Cris
no haya emitido.

------------------------------------------------------------------------

# 14. GLOSARIO DE ADJUDICACIÓN

-   **PASS:** evidencia suficiente de que la condición especificada se
    cumple dentro del alcance y entorno probados.
-   **FAIL:** evidencia reproducible de incumplimiento de una condición
    obligatoria.
-   **UNKNOWN:** no se pudo acreditar ni refutar la condición; no
    equivale a PASS.
-   **FAIL \> UNKNOWN \> PASS:** precedencia para veredictos agregados.
-   **Lectura anclada:** operaciones relativas a descriptor acreditado;
    no garantiza por sí sola contenido inmutable.
-   **Identidad `(dev,ino)`:** identifica un objeto filesystem dentro de
    los límites del mecanismo; no acredita integridad del contenido.
-   **Same-UID adversary:** proceso con el mismo UID que puede modificar
    contenido/artefactos bajo ciertos límites; no sobreprometer
    resistencia.
-   **Fixture sintético:** entorno controlado que prueba un mecanismo,
    no la integración del motor.
-   **Adjudicación:** decisión explícita de Cris sobre qué evidencia
    acepta y con qué límites.

------------------------------------------------------------------------

# 15. MENSAJE DE ARRANQUE PARA EL NUEVO PROYECTO

Al adjuntar este archivo en el nuevo proyecto, el usuario puede
escribir:

> Cris, este es el documento maestro de continuidad del proyecto
> SDV-SDI_SGM. Léelo completo y adopta su estado, reglas, decisiones y
> restricciones como contexto operativo. No reinicies la investigación
> ni des por cerradas fases que aquí figuran abiertas. Nuestra base
> local en Termux está recuperada: rama `arena-d18-local`, HEAD
> `ac82b6c3...`, siguiendo `origin/arena/9a32cda8-sdv-sdi-sgm`; `main`
> permanece intacta. La última adjudicación de D18-R2-R5 es parcial:
> R5-A aceptada, R5-B parcial por P5 no ejecutar el controlador real,
> R5-C aceptada según informe; global D18 sigue UNKNOWN y C5 permanece
> FAIL histórico. Tu siguiente tarea es preparar la autorización
> estrictamente acotada para Arena que corrija la demostración de
> propagación del fallo de cierre final a escenarios A/B/C reales, sin
> tocar motores ni producción. Antes de ordenar nada, confirma que has
> comprendido el documento y resume el estado y el siguiente paso.

------------------------------------------------------------------------

**FIN DEL DOCUMENTO MAESTRO DE CONTINUIDAD**

Este archivo es un respaldo del estado conocido al 24-11-2026. Los
commits, ramas y resultados deben volver a verificarse en GitHub antes
de ejecutar nuevas acciones.

---

# 16. ADDENDA — EQUIPO DE COLABORADORES Y ROTACIÓN OPERATIVA

**Fecha:** 24 de noviembre de 2026.
**Estado:** principio organizativo adoptado para la continuidad del proyecto.

Esta sección establece la estructura de colaboradores, sus responsabilidades y el procedimiento de sustitución cuando una plataforma no esté disponible.

## 16.1. Estructura del equipo

### Cris — ChatGPT
**Coordinación y autoridad técnica principal.**

- Mantiene la continuidad técnica del proyecto.
- Audita informes, código, commits y evidencias de GitHub.
- Define criterios de aceptación y adjudica PASS / FAIL / UNKNOWN.
- Determina el siguiente paso técnico.
- Prepara instrucciones y autorizaciones delimitadas.
- Decide si los resultados de los colaboradores son aceptables.
- No debe afirmar que verificó una acción que no pudo inspeccionar.

### Arena.ai — ejecutor principal

Responsabilidades habituales:

- Inspección y diagnóstico.
- Diseño y ejecución de pruebas autorizadas.
- Implementación únicamente cuando exista autorización expresa.
- Publicación de resultados e informes dirigidos a:

**ChatGPT (Cris), auditor técnico y coordinador del proyecto SDV-SDI_SGM.**

Arena debe detenerse al completar la tarea autorizada. No puede ampliar el alcance ni interpretar una autorización de pruebas como permiso de integración en producción.

### Z.ai — suplente operativo de Arena

Cuando Arena no esté disponible, Z.ai podrá asumir tareas de ejecución, siempre que sus capacidades y herramientas permitan realizar la tarea concreta.

- Recibirá el mismo alcance y restricciones que Arena.
- No tendrá autorizaciones adicionales.
- Deberá identificar rama, commit padre y archivos permitidos.
- Sus informes estarán dirigidos a Cris.
- No se presume equivalencia completa entre las capacidades de ambas plataformas.

### Google AI Studio — Gemini

Colaborador habitual para:

- Investigación.
- Análisis técnico.
- Asistencia especializada.
- Evaluación de documentación y problemas compatibles con sus herramientas.

### Qwen.ai — suplente de Gemini y auditora estática

Qwen superó favorablemente una primera evaluación de admisión basada en inspección del repositorio y análisis metodológico de FEASIBILITY-D18-R2-R5.

Capacidades observadas:

- Acceso declarado y referencias verificables al repositorio, rama y commit evaluados.
- Identificación correcta de la insuficiencia metodológica de P5 en R2-C13.
- Distinción entre comprobar una regla de clasificación y demostrar su propagación por el flujo real.
- Reconocimiento de que su análisis era estático y no una ejecución dinámica.

Límites de la evaluación:

- Su propuesta de pasar directamente el inventario al controlador necesitaba respetar la arquitectura real del arnés.
- No se demostró que pueda ejecutar todas las tareas de Gemini o Arena.
- Su incorporación inicial es como colaboradora de auditoría estática e investigación.

Cuando Gemini no esté disponible, Qwen podrá asumir tareas compatibles con sus capacidades verificadas. No se presume equivalencia universal.

## 16.2. Principio de redundancia operativa

El proyecto adopta un esquema de redundancia y sustitución controlada:

| Función | Principal | Suplente |
|---|---|---|
| Ejecución de pruebas y tareas técnicas | Arena.ai | Z.ai |
| Investigación y análisis complementario | Gemini | Qwen.ai |
| Coordinación y auditoría principal | Cris — ChatGPT | No delegada automáticamente |

La existencia de un suplente reduce la dependencia de una sola plataforma, pero no garantiza que pueda reproducir todas las herramientas o capacidades del colaborador principal.

Si ningún colaborador disponible puede cumplir una tarea con el rigor necesario, la tarea se detiene y permanece pendiente o UNKNOWN.

## 16.3. Protocolo obligatorio de sustitución

1. **Detectar indisponibilidad:** documentar si se debe a cuota, fallo de sesión, error de plataforma o limitación técnica.
2. **Evaluar al suplente:** comprobar que dispone de las herramientas necesarias para la tarea concreta.
3. **Transferir el contexto:** entregar el documento maestro, objetivo, estado, rama, commit padre, archivos permitidos y restricciones.
4. **Conservar la autorización:** el suplente recibe exactamente el mismo alcance autorizado.
5. **Un solo ejecutor principal:** no permitir modificaciones simultáneas de los mismos archivos o del mismo estado de una rama.
6. **Exigir documentación:** el suplente debe producir un informe técnico dirigido a Cris.
7. **Auditar el resultado:** Cris contrasta el informe con el código, GitHub y las evidencias disponibles.
8. **Registrar la sustitución:** documentar quién ejecutó la tarea, quién lo sustituyó, motivo y resultado.

## 16.4. Requisitos mínimos de los informes

Todos los informes técnicos deben incluir:

- Destinatario: ChatGPT (Cris), auditor técnico y coordinador del proyecto SDV-SDI_SGM.
- Objetivo y alcance autorizado.
- Plataforma que realizó el trabajo.
- Rama, HEAD inicial y commit padre obligatorio.
- Commit resultante y padre directo, si hubo publicación autorizada.
- Lista exacta de archivos modificados.
- Evidencia de que no se modificaron archivos prohibidos.
- Comandos, procedimientos y versiones del entorno.
- Pruebas ejecutadas y resultados PASS / FAIL / UNKNOWN.
- Errores, excepciones y evidencia relevante.
- Limitaciones y cuestiones no demostradas.
- Confirmación de que se detuvo al completar la tarea.

Los colaboradores deben distinguir entre inspección estática, ejecución real, deducciones e información recibida de terceros.

## 16.5. Límites de autoridad

La sustitución de un colaborador nunca amplía las autorizaciones.

Permanecen vigentes todas las restricciones del proyecto:

- No modificar motores ni DSP sin autorización específica.
- No alterar parámetros ni fórmulas de audio.
- No ejecutar audio real ni Android/Termux si la autorización no lo contempla.
- No integrar cambios en producción sin autorización.
- No hacer merge, cherry-pick, rebase, reset o force push sin permiso específico.
- No modificar main sin autorización expresa.
- No tocar archivos fuera de la lista autorizada.
- No borrar respaldos ni sobrescribir fuentes originales.
- No solicitar ni compartir contraseñas, tokens o secretos.
- No convertir resultados sintéticos en afirmaciones sobre motores reales.
- Mantener la precedencia FAIL > UNKNOWN > PASS.
- No elevar UNKNOWN a PASS por conveniencia.
- No declarar fases cerradas sin adjudicación expresa de Cris.

Cada autorización debe identificar rama, padre directo, archivos permitidos, objetivo, pruebas, prohibiciones y condición de parada.

## 16.6. Mensaje de continuidad para nuevos proyectos

Al iniciar un nuevo proyecto de ChatGPT, el usuario puede añadir:

> Cris, incorpora la sección 16 de este documento como regla operativa vigente.
>
> El equipo trabaja con redundancia y sustitución controlada:
>
> - Arena.ai es el ejecutor habitual y Z.ai puede suplirlo si sus capacidades se verifican.
> - Gemini es colaborador de investigación y Qwen puede suplirlo en tareas compatibles con sus capacidades verificadas.
> - Qwen fue evaluada favorablemente como auditora estática, pero no ha demostrado capacidad para sustituir completamente a Arena o Gemini.
>
> Si un colaborador está indispuesto, transfiere al suplente el contexto, commit, alcance y restricciones exactas.
>
> Mantén un solo ejecutor por tarea. Exige informes dirigidos a ti y audita cada resultado antes de continuar.
>
> La sustitución nunca amplía autorizaciones.
>
> Si ningún colaborador puede cumplir el estándar requerido, detén la tarea y conserva su estado como pendiente o UNKNOWN.
>
> Tú mantienes la coordinación, auditoría principal y adjudicación técnica.

---

**FIN DE LA ADDENDA — EQUIPO Y ROTACIÓN OPERATIVA**

