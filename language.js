"use strict";
let language = "en";
const messages = {
  manualAnimal:["Manual creature guide. Mark the visible joints and confirm each placement. The guide drawing is never sent.","Guía manual de criatura. Marca los nodos visibles y confirma cada posición. El esquema no se envía."],
  animalCrop:["Keep the entire creature and its visible extremities inside the frame.","Mantén la criatura y todas sus extremidades visibles dentro de la imagen."],
  shoulderPending:["Click the nearer shoulder or select its side in the list.","Pulsa el hombro más cercano o selecciona el lado en la lista."],
  attachmentPending:["Place the selected attachment on the artwork or clear the mark.","Coloca el anclaje en la ilustración o pulsa Quitar marca."],
  guideDone:["All landmarks confirmed.","Confirmaste todos los nodos."],
  guidePending:["Confirm the current landmark, or exit the guide to discard this edit.","Confirma el nodo actual o sal de la guía para descartar este ajuste."],
  missingSheets:["Missing {0} sheets: {1}","Faltan {0} hojas: {1}"],
  emptyFrame:["Empty animation cell in {0}, frame {1}.","Celda de animación vacía en {0}, cuadro {1}."],
  draftReady:["Prompt ready. It asks the image generator to check the full body and any unconfirmed landmarks before drawing.","Comando listo. Pide a la IA revisar el cuerpo entero y los puntos sin confirmar antes de dibujar."],
  buildError:["The prompt could not be built. Check the reference and try again.","No se pudo preparar el comando. Revisa la referencia y vuelve a intentar."],
  "imageLoading": [
    "Opening image…",
    "Abriendo imagen…"
  ],
  "analyzing": [
    "Analyzing the pose… You can start placing landmarks on the figure.",
    "Analizando la postura… Puedes empezar a colocar puntos sobre la figura."
  ],
  "multiple": [
    "Several figures were detected. Choose an image showing just one full-body character.",
    "Se detectaron varias figuras. Elige una imagen que contenga solo el personaje completo."
  ],
  "proposed": [
    "Pose detected. Place the crown and any missing landmarks, then check both hands and feet.",
    "Postura propuesta. Coloca la coronilla y los puntos pendientes; corrige cualquier apoyo o mano desplazados."
  ],
  "noFigure": [
    "The detector did not recognize a figure. You can mark the anatomy directly on the illustration.",
    "El detector no reconoció una figura. Puedes marcar la anatomía directamente sobre la ilustración."
  ],
  "offline": [
    "Automatic detection is unavailable. Place the landmarks manually or try again when connected.",
    "Detección automática no disponible. Puedes situar cada parte sobre la figura o volver a intentar con conexión."
  ],
  "readImage": [
    "The image could not be opened. Try a PNG, JPG or WebP file.",
    "No se pudo leer la imagen. Prueba con un archivo PNG, JPG o WebP."
  ],
  "fileType": [
    "Choose a PNG, JPG or WebP file.",
    "Elige un archivo PNG, JPG o WebP."
  ],
  "oneFigure": [
    "Upload an image of a single full-body character.",
    "Carga una imagen de un solo personaje de cuerpo entero."
  ],
  "missing": [
    "Place or mark these landmarks as hidden: {0}.",
    "Completa estos puntos en la ilustración: {0}."
  ],
  "cropped": [
    "The crown and both soles must be inside the image. Choose a reference with space around the figure.",
    "La coronilla y las dos suelas deben verse dentro de la imagen. Usa una referencia con margen."
  ],
  "confirm": [
    "Confirm the framing and landmark positions after reviewing the pose.",
    "Confirma el encuadre y la posición de los puntos al terminar la revisión."
  ],
  "invalid": [
    "Check the character name, package ID and sprite style.",
    "Revisa el nombre, el ID y la presentación."
  ],
  "ready": [
    "Your prompt includes the artwork brief, sheet dimensions and manifest.",
    "Pedido listo. El comando también incluye las hojas, los tamaños y el manifiesto."
  ],
  "copied": [
    "Prompt copied.",
    "Comando copiado."
  ],
  "copyManually": [
    "Text selected. Use Ctrl+C or Command+C to copy.",
    "Texto seleccionado. Usa Ctrl+C o Comando+C para copiar."
  ],
  "checking": [
    "Checking the package…",
    "Revisando paquete…"
  ],
  "zipLarge": [
    "The ZIP exceeds 128 MB. Reduce the sheet sizes before checking it.",
    "El ZIP supera 128 MB. Reduce el peso de las hojas antes de comprobarlo."
  ],
  "zipStandard": [
    "Use a standard, single-volume ZIP file.",
    "Se necesita un ZIP estándar de un solo volumen."
  ],
  "indexDamaged": [
    "The ZIP index is damaged.",
    "El índice del ZIP está dañado."
  ],
  "duplicate": [
    "Duplicate path in the ZIP: {0}",
    "El ZIP contiene una ruta duplicada: {0}"
  ],
  "fileMissing": [
    "Missing file: {0}",
    "Falta {0}"
  ],
  "compression": [
    "This sheet is too large, encrypted or uses unsupported compression: {0}",
    "Hoja demasiado grande, cifrada o con compresión no admitida: {0}"
  ],
  "damaged": [
    "Damaged ZIP entry: {0}",
    "Entrada ZIP dañada: {0}"
  ],
  "incomplete": [
    "Incomplete ZIP entry: {0}",
    "Entrada incompleta: {0}"
  ],
  "invalidSize": [
    "Invalid size: {0}",
    "Tamaño inválido: {0}"
  ],
  "dataIncomplete": [
    "Incomplete data: {0}",
    "Datos incompletos: {0}"
  ],
  "manifestCount": [
    "The ZIP must contain exactly one sprite-manifest.json.",
    "El ZIP debe contener un único sprite-manifest.json."
  ],
  "wrongId": [
    "Check the ID in both the manifest and Sprite package. ZIP ID: {0}",
    "Revisa el ID en el manifiesto y en Datos del paquete. ID del ZIP: {0}"
  ],
  "contract": [
    "The package path or animation contract differs from the request manifest.",
    "La ruta o el contrato de animaciones difieren del manifiesto de la ficha."
  ],
  "webp": [
    "Expected WebP: {0}",
    "Se esperaba WebP: {0}"
  ],
  "dimensions": [
    "{0} must be {1} × {2} px.",
    "{0} debe medir {1} × {2} px."
  ],
  "zipOK": [
    "Package {0} checked: manifest and {1} WebP files match the expected dimensions. Check playback on a Foundry scene.",
    "Paquete {0} comprobado: manifiesto y {1} WebP con las dimensiones esperadas. La reproducción se comprueba en un tablero de Foundry."
  ],
  "badZip": [
    "Could not read that ZIP, manifest or image.",
    "No se pudo leer el ZIP, el manifiesto o una imagen."
  ],
  "count": [
    "{0} of {1} landmarks placed or marked as hidden.",
    "{0} de {1} referencias situadas o identificadas como ocultas."
  ],
  "selected": [
    "Selected landmark · {0}",
    "Punto seleccionado · {0}"
  ]
};
const notices = new Map();
const choose = (en, es) => language === "en" ? en : es;
function translated(key, ...args) {
  return choose(...messages[key]).replace(/\{(\d+)\}/g, (_, i) => String(args[i]));
}
function notice(target,key,...args) {
  const render = () => translated(key,...args.map(arg => typeof arg === "function" ? arg() : arg));
  notices.set(target,render);
  document.getElementById(target).textContent=render();
}
function problem(key,...args) {
  return Object.assign(new Error(translated(key,...args.map(arg=>typeof arg==="function"?arg():arg))),{key,args});
}
const staticLabels = [];
function bindLanguage(onChange) {
  for (const attribute of ["textContent","placeholder","alt","aria-label"]) {
    const marker = attribute === "textContent" ? "data-es" : "data-es-"+attribute;
    for (const node of document.querySelectorAll("["+marker+"]")) {
      const english = attribute === "textContent" ? node.textContent : node.getAttribute(attribute);
      const spanish = node.getAttribute(marker);
      staticLabels.push(() => {
        const value=choose(english,spanish);
        if(attribute==="textContent") node.textContent=value;
        else node.setAttribute(attribute,value);
      });
    }
  }
  const button=document.getElementById("language");
  button.onclick=()=>{
    language=choose("es","en");
    document.documentElement.lang=language;
    button.textContent=choose("Español","English");
    button.lang=choose("es","en");
    for(const render of staticLabels)render();
    const guide=choose("luma-style.webp","luma-estilo.webp");
    document.getElementById("styleExample").src="assets/"+guide;
    onChange();
    for(const [target,render] of notices)document.getElementById(target).textContent=render();
  };
}
