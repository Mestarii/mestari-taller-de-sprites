# Taller de referencias de Mestari’s Sprite Studio

Abre `index.html` o publica el contenido de esta carpeta en la raíz de un repositorio de GitHub Pages. En **Settings → Pages**, elige **Deploy from a branch**, la rama del sitio y **/(root)**.

## Preparar un personaje

1. Carga una ilustración de una sola figura completa, desde la coronilla hasta las suelas. En **Probar con Luma** hay un ejemplo con puntos revisados específicamente para ese dibujo.
2. Revisa la postura sobre la imagen. El detector de MediaPipe se descarga desde jsDelivr y Google y trabaja en el navegador. Propone puntos visibles en figuras humanoides. La coronilla se sitúa a mano. Puedes corregir cualquier punto o marcar una articulación oculta. Si el modelo no carga o la silueta es difícil de reconocer, puedes completar el mapa manualmente. Si faltan la cabeza o los pies, cambia de referencia.
3. Revisa el ID, elige una presentación y confirma el encuadre. El estilo predeterminado es TOP-DOWN HD de Luma.
4. Copia el comando y adjunta en tu sesión de IA la ilustración original y `luma-estilo.webp`. También puedes descargar la ficha JSON y el manifiesto. El comando especifica el esquema, las hojas, las poses e índices, la anatomía y las dimensiones.
5. Cuando recibas el paquete, abre **Comprobar el ZIP**. El comprobador lee las imágenes y el manifiesto en el navegador. La comprobación visual de tiempos, postura y ancla se realiza en el tablero.

El sitio no guarda ni envía tu imagen a GitHub. El módulo 0.6.0 tiene un selector que enumera a Luma. Los paquetes nuevos requieren registro en el módulo para aparecer en el selector.

El contrato y la guía proceden del paquete original de Luma Vale 0.6.0. El mapa corporal usa [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js).
