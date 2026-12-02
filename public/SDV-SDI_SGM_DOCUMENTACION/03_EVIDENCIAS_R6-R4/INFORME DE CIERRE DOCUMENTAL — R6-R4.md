SDV-SDI_SGM

INFORME DE CIERRE DOCUMENTAL — R6-R4

Fecha: 25 de noviembre de 2026
Proyecto: SDV-SDI_SGM
Repositorio oficial: https://github.com/arielwilliam1986-source/SDV_SDI_SGM
Rama oficial: "main"
Rama de validación R6-R4: "android-r6r4-validation"
Estado del documento: Cierre documental de la fase de validación y adjudicación
Estado global D18-R2: UNKNOWN

---

1. Objetivo del informe

Este documento consolida los resultados de la validación R6-R4 en Android/Termux, las tres repeticiones completas posteriores, el probe independiente T1/T2 y las decisiones técnicas adoptadas.

Su finalidad es:

- Preservar la evidencia obtenida.
- Evitar repetir pruebas ya ejecutadas.
- Distinguir defectos demostrados de resultados UNKNOWN.
- Mantener la trazabilidad de los cambios.
- Facilitar la continuidad del proyecto en futuras sesiones.
- Evitar modificaciones prematuras sobre una referencia de trabajo validada.

Este informe no autoriza la integración de cambios ni el paso a producción.

2. Identificación de la referencia R6-R4

Cadena de commits:

c80f7f11651e08267a4929527b3035ae40c39e13
    |
    v
bbc1aab50ab1487f81c03697a7f10390088302e5
    |
    v
0ae2c10c472e2e9941320fa1dd2727f1a044701c

HEAD documental R6-R4:

0ae2c10c472e2e9941320fa1dd2727f1a044701c

Rama local de validación:

android-r6r4-validation

Archivos autorizados de R6-R4: dos archivos.

Hashes registrados:

Elemento| SHA256
Arnés| "0cbba1ba7facc990ace21cc631fec55066b308857737d883bf25665f90dcaf18"
Informe| "31201d369c6a3a568f5e39ee77603411fb19c2144416103d3f489bc1ff0811db"

Estos hashes corresponden a la referencia R6-R4 registrada anteriormente. No deben confundirse con los hashes de los JSON de evidencia de cada repetición.

3. Entorno de validación

Entorno real Android/Termux:

Parámetro| Resultado
Sistema| Android 16
API| 36
Arquitectura| ARM64 / aarch64
Kernel| "6.1.138-android14-11-g44bda9e8f6e9-ab13792638"
Python| 3.14.6
NumPy| 2.5.4
UID efectivo| 10070
Plataforma| "Android-16-aarch64-64bit-ELF"
Directorio temporal| "$PREFIX/tmp"

La plataforma Android/Termux constituye el entorno principal de validación del proyecto.

Linux permanece como entorno auxiliar. Windows está fuera del alcance actual.

4. Resultado de las tres repeticiones completas

Se ejecutaron tres baterías independientes de R6-R4 en Android/Termux.

Directorios de evidencia:

$HOME/feas_d18_r2_r4_repeat_1/evidence_d18_r2.json

$HOME/feas_d18_r2_r4_repeat_2/evidence_d18_r2.json

$HOME/feas_d18_r2_r4_repeat_3/evidence_d18_r2.json

Resultado idéntico en las tres ejecuciones:

Clasificación| Resultado
PASS| 30
FAIL| 0
UNKNOWN| 9
Total| 39

Las tres ejecuciones presentaron:

- El mismo conjunto de nueve UNKNOWN.
- Ningún FAIL final.
- Las mismas clasificaciones semánticas.
- Las pruebas críticas C9, C10, C13 y C14 en PASS.

Los hashes de los JSON fueron diferentes:

Repetición| SHA256
1| "e438b19c1ffd15945538132392e5b62f274d8aee4a58074d8ed0129e6a32f653"
2| "7bef8eb2d474b920ef558128ed8efcccd32af81ad7a07aa659ed8c147226407e"
3| "e5c9cab23ec32d7125405a2863d8ab9ebe6b6e0feb278ccd990b75518123fd23"

Las diferencias de hash son compatibles con la generación de evidencias que contienen rutas temporales, identificadores de inode y otros valores variables del entorno. No constituyen por sí mismas divergencias de código o de comportamiento.

Adjudicación: reproducibilidad demostrada para las tres ejecuciones observadas.

5. Pruebas críticas

R2-C9 — Identidad del descriptor después de eliminar el directorio

Resultado: PASS en las tres repeticiones.

Secuencia verificada:

1. Apertura del directorio.
2. Captura de identidad inicial mediante "fstat".
3. Eliminación del directorio.
4. Comprobación de desaparición de la ruta.
5. Segundo "fstat".
6. Confirmación de identidad mediante "st_dev" y "st_ino".
7. Cierre explícito del descriptor.

La corrección evita depender de "os.listdir(dirfd)" después de eliminar el directorio, operación que no es portable en el entorno Android/Bionic.

R2-C10 — Propagación de resultados incompletos

Resultado: PASS en las tres repeticiones.

Se verificó la propagación correcta de UNKNOWN cuando el inventario es incompleto y la clasificación correspondiente cuando el inventario es completo.

El caso B5 que produce FAIL con inventario completo constituye el resultado esperado del contraste del clasificador. No representa un FAIL de la batería.

R2-C13 — Fallos inyectados durante el cierre

Resultado: PASS en las tres repeticiones.

Evidencia:

- 13 llamadas.
- 13 identificadores únicos.
- 13 inyecciones de cierre.
- Siete escenarios clasificados como UNKNOWN ante errores reales de cierre final.
- Contraste con inventario completo: siete de siete PASS.
- Excepción general: "None".

Los errores forzados de cierre se registraron con errno 9 y fase "cierre".

La clasificación UNKNOWN evita afirmar que el descriptor quedó cerrado cuando la evidencia no permite demostrarlo.

R2-C14 — Precedencia de resultados

Resultado: PASS en las tres repeticiones.

Los ocho casos de precedencia fueron correctos:

FAIL > UNKNOWN > PASS

6. Probe independiente T1/T2

Objetivo

Comprobar si los UNKNOWN de B6, D1 y D2 responden al comportamiento esperado del ciclo de vida de referencias de NumPy.

El probe se ejecutó de forma independiente, sin modificar el arnés R6-R4.

Entorno:

Python 3.14.6
NumPy 2.5.4
Android-16-aarch64-64bit-ELF

Escenarios ejecutados

Caso| Referencia conservada| Mapa mientras vive| Mapa tras liberar última referencia
B6| Referencia externa| 1| 0
D1| Vista NumPy| 1| 0
D2| Referencia retenida| 1| 0

Resultado:

B6_external_reference: PASS
D1_retained_view: PASS
D2_retained_reference: PASS

TOTAL_PASS: 3 / 3

Líneas de "/proc/self/maps" sin interpretar:

0

Interpretación

Los tres escenarios demostraron que:

1. El mapeo permanece mientras existe una referencia que lo mantiene vivo.
2. Al liberar la última referencia y ejecutar "gc.collect()", el mapeo desaparece naturalmente.
3. No es necesario forzar el cierre del objeto "_mmap".

Adjudicación

- R2-B6: comportamiento esperado respaldado por evidencia independiente.
- R2-D1: comportamiento esperado respaldado por evidencia independiente.
- R2-D2: comportamiento esperado respaldado por evidencia independiente.

El probe aporta una explicación técnica sólida para estos tres UNKNOWN.

Importante: no modifica retroactivamente el resultado del arnés ni convierte automáticamente sus registros UNKNOWN en PASS.

7. Adjudicación de los nueve UNKNOWN

Los nueve UNKNOWN permanecen identificados y documentados.

R2-B6 — Referencia externa

Resultado original: UNKNOWN.

La referencia externa mantiene vivo el mapa después de liberar la variable original.

El probe T1/T2 confirmó que el mapeo desaparece al liberar la última referencia.

Adjudicación: comportamiento esperado; no hay defecto de liberación demostrado.

R2-D1 — Vista retenida

Resultado original: UNKNOWN.

La vista NumPy conserva la referencia al mapeo aunque se elimine la raíz.

El probe T1/T2 confirmó que el mapeo desaparece al liberar la vista.

Adjudicación: comportamiento esperado; no hay defecto de liberación demostrado.

R2-D2 — Referencia retenida

Resultado original: UNKNOWN.

El alias retenido mantiene vivo el mapeo.

El probe T1/T2 confirmó que el mapeo desaparece al liberar ese alias.

Adjudicación: comportamiento esperado; no hay defecto de liberación demostrado.

R2-C2 — Unlink y cierre concurrente

Evidencia:

- B1: unlink real clasificado como "DESCRIPTOR_DESAPARECIDO".
- B2: cierre concurrente real observado mediante "/proc/self/fd".
- Resultado B2: "ENOENT", clasificado como "UNKNOWN_CAUSE".
- "complete=False".

Adjudicación: UNKNOWN justificado.

No repetir la prueba destructiva. No afirmar que el fenómeno quedó resuelto ni atribuir una causa que la evidencia no demuestra.

R2-C3 — Acceso denegado

Evidencia:

errno = 13
EACCES
DESCRIPTOR_INACCESIBLE
complete = False

Adjudicación: UNKNOWN justificado.

Se conserva la evidencia del error de acceso. No debe interpretarse como limitación universal de la plataforma.

R2-C5 — Clasificación de errores procfs

Evidencia:

- Clasificador: cuatro de cuatro casos sintéticos correctos.
- Inventario real: "complete=True".
- Errores observados: cero.
- No ocurrió un error real ERROR_PROCFS compatible.

Adjudicación: UNKNOWN por ausencia del fenómeno real que permitiría confirmar esa condición.

La validación sintética no sustituye la observación ambiental real.

R1-A3 — Parser de maps con entradas no interpretables

Evidencia:

- Una línea coincidente.
- Tres líneas no interpretables.
- Estado de lectura: "incomplete".

Adjudicación: UNKNOWN justificado.

El parser conserva la información de las líneas no interpretables y no debe presentar el recuento como completo.

R1-A4 — Ruta de maps inexistente

Evidencia:

FileNotFoundError
status = unreadable

Adjudicación: UNKNOWN justificado.

La prueba negativa demuestra que la lectura no está disponible; no demuestra un recuento válido.

R1-B2 — Enlace simbólico roto

Evidencia:

ENOENT
DESCRIPTOR_DESAPARECIDO
complete = False

Adjudicación: UNKNOWN justificado.

No debe confundirse la ausencia del destino con un inventario completo.

8. Estado consolidado

Elemento| Adjudicación
R6-R4 Android/Termux| Validación reproducible
Tres baterías completas| 30 PASS / 0 FAIL / 9 UNKNOWN cada una
R2-C9| PASS
R2-C10| PASS
R2-C13| PASS
R2-C14| PASS
Probe T1/T2| PASS, 3/3
B6, D1, D2| Comportamiento esperado respaldado
C2, C3, C5, A3, A4, B2| UNKNOWN justificados
D18-R2 global| UNKNOWN

Conclusión: R6-R4 presenta resultados estables y reproducibles en Android/Termux. No hay FAIL finales en las tres repeticiones documentadas. Sin embargo, el estado global D18-R2 sigue siendo UNKNOWN porque existen seis condiciones restantes que no permiten una adjudicación PASS completa.

9. Preservación de antecedentes históricos

Debe conservarse expresamente el siguiente antecedente:

D18-R1 C5, commit histórico:

b4eee7d5...

La prueba cerró "_mmap" mientras existían arrays NumPy vivos y produjo SIGSEGV en tres de tres ejecuciones.

Este resultado permanece como FAIL histórico.

No debe volver a ejecutarse.

Tampoco debe forzarse "_mmap.close()" en ningún escenario con referencias vivas.

La prueba histórica D18-R1 C5 no debe confundirse con R2-C5, que es una prueba diferente de clasificación de errores.

10. Estado de Pull Requests

PR #3

https://github.com/arielwilliam1986-source/SDV_SDI_SGM/pull/3

- Estado registrado: OPEN.
- No fusionar.
- No autorizar integración.

PR #4

https://github.com/arielwilliam1986-source/SDV_SDI_SGM/pull/4

- Estado registrado: OPEN.
- Rama de referencia R6-R3 como base.
- Contiene los dos archivos autorizados de R6-R4.
- No fusionar sin autorización expresa.

Los estados anteriores son el último estado registrado en la auditoría del proyecto y deberán verificarse nuevamente antes de cualquier operación futura en GitHub.

11. Restricciones técnicas permanentes

Hasta nueva autorización expresa:

1. No fusionar PR #3 ni PR #4.
2. No modificar R6-R4, referencia de trabajo validada.
3. No realizar integración Hardened.
4. No iniciar producción.
5. No ejecutar pruebas con audio real.
6. No repetir pruebas destructivas ya ejecutadas.
7. No forzar "_mmap.close()" con arrays o vistas vivos.
8. No convertir UNKNOWN a PASS artificialmente.
9. No alterar archivos versionados durante diagnósticos independientes.
10. Mantener Android/Termux como plataforma principal.

Ruta confirmada del repositorio en Termux:

cd "$HOME/SDV_SDI_SGM" || exit 1

Para diagnósticos Python que no deban generar bytecode:

python -B -

12. Próximas actividades autorizables

La siguiente fase debe centrarse en cerrar documentalmente los seis UNKNOWN restantes.

Orden recomendado:

1. Revisar la evidencia original de C2 y C3, sin repetir sus pruebas destructivas.
2. Confirmar que la clasificación de C5 distingue claramente pruebas sintéticas de fenómenos ambientales reales.
3. Revisar la evidencia de A3 y A4 para mantener la distinción entre lectura incompleta e ilegible.
4. Revisar B2 y conservar la clasificación ENOENT.
5. Preparar una matriz final de evidencias, limitaciones y decisiones.
6. Ejecutar una auditoría final de integridad de archivos y commits, de solo lectura.

Cualquier modificación del arnés deberá justificarse mediante evidencia nueva y una autorización independiente.

13. Decisión de cierre

Se considera cerrada documentalmente la fase de validación reproducible de R6-R4 en Android/Termux.

No se declara cerrado el estado global D18-R2.

No se declara PASS global.

La referencia R6-R4 queda preservada como base técnica de trabajo, con sus resultados, hashes y evidencias asociados.

La siguiente fase será la adjudicación documental de los seis UNKNOWN restantes, sin poner en riesgo los resultados ya obtenidos.

---

Fin del informe.

Responsable de la dirección técnica: Cris
Criterio de preservación: conservar resultados reales, distinguir evidencia de hipótesis y no sacrificar reproducibilidad por obtener una clasificación PASS.