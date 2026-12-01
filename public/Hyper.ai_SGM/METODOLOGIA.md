# HYPER-TRANSFER-01 — Metodología de generación y transferencia

## 1. Generación de los archivos

Los cuatro archivos se escribieron directamente en la carpeta de la misión
dentro del workspace Linux:

    /hyperai/home/HYPER-TRANSFER-01/

No hubo empaquetado: ni ZIP, ni TAR, ni compresión intermedia. Son archivos
planos de texto, UTF-8, legibles por cualquier editor.

Contenido:

- `INFORME.md` — qué se hizo y qué se comprobó.
- `METODOLOGIA.md` — este documento: generación, transferencia y parada.
- `RESULTADOS.json` — identificador de misión, nombres, tamaños y SHA-256.
- `SHA256SUMS.txt` — manifiesto SHA-256 de los tres archivos anteriores.

## 2. Método de transferencia elegido

Servidor HTTP mínimo dentro del contenedor, servido al exterior por el
endpoint público del propio workspace.

Detalles técnicos:

- Servidor: `python3 -m http.server`, incluido en la imagen del workspace.
- Puerto: **8080**, que es el que el endpoint público del workspace enruta.
- Alcance: `--directory /hyperai/home/HYPER-TRANSFER-01`. El servidor no puede
  servir nada fuera de esa carpeta: no hay listado de `work/`, ni de otros
  directorios, ni acceso a credenciales.
- Dirección de escucha: `0.0.0.0`, obligatorio para que el proxy del workspace
  alcance el proceso.
- Sin autenticación, por diseño: la misión no requiere confidencialidad y no
  se pidieron credenciales. Cualquiera con la URL puede leer estos cuatro
  archivos mientras el servidor esté activo.

Dirección pública:

    https://flzrrzhggl3t-8as6up6agspg.gear.hyperai.host/

Nota: esta dirección es el endpoint del workspace, no un mapeo de puertos
personal. La plataforma rechaza el mapeo manual del puerto 8080 porque es el
puerto que ya usa ese endpoint (error `该端口不开放` con otros puertos no
aplicables). Por eso el método correcto es servir en 8080 y usar esta URL.

## 3. Cómo mantenerlo disponible durante la transferencia

1. El workspace debe seguir en estado RUNNING. Se detiene automáticamente
   tras **1800 s** de inactividad del proyecto.
2. El proceso del servidor debe seguir vivo. Si el workspace se reinicia,
   hay que relanzarlo:

       cd /hyperai/home/HYPER-TRANSFER-01
       setsid nohup python3 -m http.server 8080 --bind 0.0.0.0 --directory /hyperai/home/HYPER-TRANSFER-01 > /hyperai/home/logs/hxfer01b.log 2>&1 < /dev/null &

3. Comprobación rápida de que sigue activo:

       curl -sS -o /dev/null -w '%{http_code}\n' https://flzrrzhggl3t-8as6up6agspg.gear.hyperai.host/

   Respuesta esperada: `200`.

## 4. Descarga y verificación desde Termux

    DEST="/storage/emulated/0/Download/GitHub Store/lab_sgm/Proyecto SDV-SDI_SGM Diciembre/Hyper.ai_SGM"
    BASE="https://flzrrzhggl3t-8as6up6agspg.gear.hyperai.host"
    mkdir -p "$DEST" && cd "$DEST"
    for f in INFORME.md METODOLOGIA.md RESULTADOS.json SHA256SUMS.txt; do
      curl -fsSL -o "$f" "$BASE/$f" || echo "FALLO: $f"
    done
    sha256sum -c SHA256SUMS.txt
    ls -l INFORME.md METODOLOGIA.md RESULTADOS.json SHA256SUMS.txt

`sha256sum -c` debe imprimir `OK` en las tres líneas del manifiesto. Si algo
no coincide, el archivo llegó incompleto o se modificó en tránsito.

## 5. Cómo detener el servidor

    pkill -f "http.server 8080"

Y, si se quiere cortar también el acceso externo, detener el workspace desde
la consola. El servidor no sobrevive al apagado del contenedor.

## 6. Limitaciones

- El puerto 8080 no admite mapeo personal en esta plataforma; el acceso es
  por el endpoint del workspace.
- No hay TLS propio del servidor: el TLS lo termina el proxy del workspace.
- El listado de directorio está activo en esa ruta (comportamiento por
  defecto de `http.server`); expone solo los cuatro nombres de esta misión.
- La disponibilidad termina con el workspace o con el proceso.
