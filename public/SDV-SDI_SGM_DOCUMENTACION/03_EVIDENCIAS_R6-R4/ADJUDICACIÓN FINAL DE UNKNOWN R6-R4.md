INFORME DE ADJUDICACIÓN FINAL DE UNKNOWN — R6-R4

Proyecto: SDV-SDI_SGM
Fecha: 25 de noviembre de 2026
Plataforma principal: Android 16 / Termux / ARM64
Python: 3.14.6
NumPy: 2.5.4
Revisión evaluada: R6-R4
Estado global: UNKNOWN — adjudicado y documentado; no equivale a PASS.

---

1. Objetivo

Este documento consolida la investigación y adjudicación de los nueve resultados "UNKNOWN" obtenidos durante las ejecuciones de R6-R4 en Android/Termux.

El propósito es determinar si esos resultados corresponden a:

- Comportamientos conservadores correctos del arnés.
- Condiciones del entorno que impiden una conclusión definitiva.
- Errores de clasificación o defectos demostrados.
- Evidencia insuficiente para emitir PASS o FAIL.

La investigación se realizó sobre las evidencias ya generadas. No se repitieron pruebas destructivas ni se modificó el arnés para forzar resultados favorables.

2. Base de evidencia

La adjudicación se apoya en:

1. Una ejecución completa de R6-R4 con el lanzador corregido.
2. Tres repeticiones completas e independientes de R6-R4.
3. Los tres JSON originales de evidencia.
4. La extracción comparativa de los seis casos restantes.
5. El probe independiente T1/T2 para los comportamientos de retención de memoria.

Resultados de las tres repeticiones

Indicador| Repetición 1| Repetición 2| Repetición 3
PASS| 30| 30| 30
FAIL| 0| 0| 0
UNKNOWN| 9| 9| 9
Resultado global| UNKNOWN| UNKNOWN| UNKNOWN

Los nueve UNKNOWN fueron semánticamente idénticos en las tres repeticiones. Los paths temporales y determinados valores dependientes del entorno variaron como era esperable.

Evidencias JSON

Archivo| SHA256
"R6R4_repeat_1.json"| "e438b19c1ffd15945538132392e5b62f274d8aee4a58074d8ed0129e6a32f653"
"R6R4_repeat_2.json"| "7bef8eb2d474b920ef558128ed8efcccd32af81ad7a07aa659ed8c147226407e"
"R6R4_repeat_3.json"| "e5c9cab23ec32d7125405a2863d8ab9ebe6b6e0feb278ccd990b75518123fd23"

Copias de respaldo confirmadas en:

"/storage/emulated/0/Download/GitHub Store/lab_sgm/Proyecto SDV-SDI_SGM Diciembre/"

Archivos:

- "R6R4_repeat_1.json"
- "R6R4_repeat_2.json"
- "R6R4_repeat_3.json"

3. Adjudicación de los tres UNKNOWN relacionados con referencias de memoria

R2-B6 — Referencia externa viva

Resultado original: UNKNOWN.

El escenario conserva una referencia externa al objeto memmap después de liberar la variable original.

Probe independiente T1/T2:

- Mapa vivo mientras la referencia externa permanece viva: 1.
- Mapa después de liberar la última referencia: 0.
- Líneas maps no interpretables: 0.
- Resultado del escenario: PASS.

Adjudicación: comportamiento esperado respaldado por evidencia independiente. La referencia externa mantiene vivo el recurso. Esto no convierte retrospectivamente el resultado original en PASS.

R2-D1 — Vista retenida

Resultado original: UNKNOWN.

El escenario conserva una vista derivada del memmap después de liberar la raíz.

Probe independiente T1/T2:

- Mapa vivo mientras la vista permanece viva: 1.
- Mapa después de liberar la última referencia: 0.
- Líneas maps no interpretables: 0.
- Resultado del escenario: PASS.

Adjudicación: comportamiento esperado respaldado por evidencia independiente. La vista mantiene la referencia necesaria para conservar el mapa.

R2-D2 — Referencia retenida durante secuencia segura

Resultado original: UNKNOWN.

El escenario mantiene una referencia retenida mientras libera la variable original.

Probe independiente T1/T2:

- Mapa vivo mientras la referencia retenida permanece viva: 1.
- Mapa después de liberar la última referencia: 0.
- Líneas maps no interpretables: 0.
- Resultado del escenario: PASS.

Adjudicación: comportamiento esperado respaldado por evidencia independiente.

Límite común de T1/T2: el probe confirma el comportamiento de retención y liberación natural. No modifica los veredictos originales ni autoriza el uso de "_mmap.close()" con referencias vivas.

4. Adjudicación de los seis UNKNOWN restantes

R2-C2 — Entrada que desaparece durante el recorrido

Resultado original: UNKNOWN.

Evidencia observada en las tres repeticiones:

- Caso B1: eliminación real de una entrada durante el recorrido de un directorio sintético.
- El error ENOENT se conserva.
- Clasificación B1: "DESCRIPTOR_DESAPARECIDO".
- Caso B2: cierre concurrente de un descriptor real en "/proc/self/fd".
- El error ENOENT se conserva.
- Clasificación B2: "UNKNOWN_CAUSE".
- En ambos casos: "complete=False".

Adjudicación: UNKNOWN correcto y conservador. El arnés diferencia el caso de desaparición ordinaria del caso concurrente cuyo origen no puede determinarse con suficiente certeza.

No repetir la prueba destructiva.

R2-C3 — Entrada inaccesible por permisos

Resultado original: UNKNOWN.

Evidencia observada:

- "PermissionError".
- "errno=13".
- Clasificación: "DESCRIPTOR_INACCESIBLE".
- Inventario incompleto: "complete=False".
- Excepción no propagada fuera del registro de evidencia.

Adjudicación: UNKNOWN correcto. El error de permisos se conserva y el inventario incompleto impide emitir PASS.

No se extrapola este resultado a una limitación universal de Android.

R2-C5 — Error de procfs durante inspección

Resultado original: UNKNOWN.

La mecánica unitaria del clasificador obtuvo 4/4:

- ENOENT en procfs sin fdinfo: "UNKNOWN_CAUSE".
- ENOENT fuera de procfs: "DESCRIPTOR_DESAPARECIDO".
- EACCES: "DESCRIPTOR_INACCESIBLE".
- EIO en procfs: "ERROR_PROCFS".

Sin embargo, el inventario real de "/proc/self/fd" fue completo, sin errores y sin un error real compatible con "ERROR_PROCFS".

Adjudicación: UNKNOWN correcto. La clasificación sintética está respaldada, pero no ocurrió el fenómeno real necesario para validar el escenario completo. No corresponde convertir ausencia de error en PASS.

R1-A3 — Coincidencia con líneas no interpretables en maps

Resultado original: UNKNOWN.

Evidencia observada:

- Una línea coincidente.
- Tres líneas no interpretables.
- Estado: "incomplete".
- Recuento sin garantía: 1.

Adjudicación: UNKNOWN correcto. El recuento parcial no permite acreditar un resultado completo. Las líneas no interpretables no deben descartarse para obtener un PASS artificial.

R1-A4 — "/proc/self/maps" no disponible o ilegible

Resultado original: UNKNOWN.

Evidencia observada:

- Estado: "unreadable".
- "FileNotFoundError", errno 2.
- Cero entradas válidas.

Adjudicación: UNKNOWN correcto. La fuente no pudo leerse; no existe un inventario válido que permita concluir PASS o FAIL.

R1-B2 — Inventario incompleto por symlink roto

Resultado original: UNKNOWN.

Evidencia observada:

- Una entrada válida.
- Un symlink roto.
- Error ENOENT durante "stat".
- Clasificación: "DESCRIPTOR_DESAPARECIDO".
- "complete=False".

Adjudicación: UNKNOWN correcto. El error no se ignora y el inventario incompleto impide una conclusión positiva.

5. Comparación de reproducibilidad

Los seis registros auditados aparecen exactamente una vez en cada JSON.

La comparación confirma:

- Mismas precondiciones y procedimientos.
- Mismas clasificaciones semánticas.
- Mismos estados de completitud.
- Mismos veredictos UNKNOWN.
- Ningún FAIL nuevo.
- Variaciones únicamente en datos temporales esperables, como rutas temporales.

La evidencia respalda que las condiciones negativas fueron reproducidas de manera consistente en las tres ejecuciones.

6. Integridad de los escenarios críticos

Los siguientes escenarios permanecieron en PASS en las tres repeticiones:

R2-C9 — Descriptor de directorio después de eliminar la ruta

La secuencia comprobada fue:

1. Apertura correcta.
2. Captura de identidad inicial mediante "fstat".
3. Eliminación de la ruta.
4. Confirmación de que la ruta desapareció.
5. "fstat" posterior.
6. Confirmación de identidad mediante "st_dev" y "st_ino".
7. Cierre explícito del descriptor.

No se exigió enumerar el directorio después de "rmdir".

R2-C10 — Clasificación y propagación

Se mantuvieron las distinciones esperadas entre inventarios completos e incompletos y entre escenarios PASS, FAIL y UNKNOWN.

R2-C13 — Fallos de cierre inyectados

En cada repetición:

- 13 llamadas.
- 13 identificadores únicos.
- 13 inyecciones de cierre.
- Siete escenarios UNKNOWN bajo fallo real de cierre final.
- Contraste con inventario completo: 7/7 PASS.
- Sin excepción inesperada del arnés.

La evidencia registra fallos forzados de cierre con errno 9 y fase "cierre". No se afirma que el descriptor haya quedado cerrado cuando la operación de cierre falló.

R2-C14 — Precedencia de veredictos

Los ocho casos de precedencia se mantuvieron en PASS en las tres repeticiones.

La regla "FAIL > UNKNOWN > PASS" permanece respaldada.

7. Decisión técnica

Los nueve UNKNOWN quedan adjudicados documentalmente:

Test| Causa o condición| Adjudicación
R2-B6| Referencia externa viva| UNKNOWN justificado
R2-D1| Vista retenida| UNKNOWN justificado
R2-D2| Referencia retenida| UNKNOWN justificado
R2-C2| Desaparición y cierre concurrente| UNKNOWN justificado
R2-C3| EACCES / permisos| UNKNOWN justificado
R2-C5| No ocurrió error real de procfs| UNKNOWN justificado
R1-A3| Maps parcialmente no interpretable| UNKNOWN justificado
R1-A4| Maps ilegible o inexistente| UNKNOWN justificado
R1-B2| Inventario incompleto por symlink roto| UNKNOWN justificado

Decisión: no se ha demostrado un defecto del arnés en estos nueve casos. Sus resultados conservadores son coherentes con la evidencia disponible.

Esta adjudicación no cambia los resultados almacenados ni transforma UNKNOWN en PASS.

8. Límites y restricciones preservadas

Se mantienen las siguientes reglas:

- No forzar "_mmap.close()" mientras existan referencias vivas.
- No convertir UNKNOWN a PASS artificialmente.
- No repetir pruebas destructivas ya ejecutadas.
- No modificar R6-R4, que permanece como referencia de trabajo validada.
- No fusionar PR #3 ni PR #4 sin autorización expresa.
- No iniciar integración Hardened, producción ni pruebas de audio real.
- Preservar D18-R1 C5 histórico como FAIL; no volver a ejecutarlo.
- No reinterpretar la evidencia sintética como prueba de ocurrencia real del fenómeno.

9. Estado final de R6-R4

Adjudicación documental: COMPLETADA.

Reproducibilidad: respaldada por tres ejecuciones completas.

FAIL finales: 0 en las tres repeticiones.

UNKNOWN: 9, todos explicados y respaldados por evidencia.

Resultado global: UNKNOWN.

R6-R4 queda aceptada como referencia técnica validada para esta etapa de investigación, con sus límites y resultados conservadores explícitamente documentados.

La siguiente fase deberá comenzar con una auditoría de integridad documental y Git: confirmar archivos, hashes, commits, ramas y estado de PR #3 y PR #4. Esa auditoría será independiente de la adjudicación aquí cerrada y no autoriza fusiones ni cambios de código.

---

FIN DEL INFORME — ADJUDICACIÓN FINAL DE UNKNOWN R6-R4