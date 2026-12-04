const PACK_ID=/^[a-z0-9_]{1,80}$/;
const FORMATS={
  hd:"TOP-DOWN HD. Reproduce el acabado pictórico de Luma y su cámara cenital de tres cuartos.",
  pixel:"TOP-DOWN pixel. Traduce los materiales y valores de Luma a píxeles limpios, con su cámara cenital de tres cuartos. Conserva las dimensiones finales y amplía por vecino más cercano.",
  profile:"Sprites 2D de perfil. Usa cámara lateral, conserva la luz, materiales y proporciones de la guía. Adapta las ocho direcciones lógicas al perfil y conserva el lado anatómico del equipo."
};
const BRIEF=[
  "Usa la ilustración original para la identidad. Conserva rostro, pelo, anatomía, proporciones, colores locales, silueta, pose de brazos, materiales, accesorios, mano dominante y sujeciones en todos los cuadros.",
  "Usa luma-estilo.webp como referencia visual de tratamiento. Iguala trazo pictórico de fantasía, volúmenes modelados, contraste legible a una casilla, perspectiva, escala y luz suave desde arriba. Dibuja únicamente el vestuario y equipo del personaje de entrada.",
  "Interpreta las coordenadas como fracciones de la imagen original con origen arriba a la izquierda. Los lados son anatómicos. Conserva las oclusiones. Sigue cada cadena hombro–codo–muñeca–mano y cadera–rodilla–tobillo–pie. Comprueba dedos, agarre y peso sobre la planta. Una articulación oculta admite solo una inferencia conservadora a partir de la figura.",
  "Empieza con una maestra PNG de cuerpo completo con alfa y margen para accesorios. Valida frente, perfil y espalda antes de producir el resto. Pose completa dibujada en cada clave, apoyos estables y paso alternado. Mantén mismo encuadre entre hojas. En la maestra 512 × 512, altura visible aproximada del 92 % y pies cerca de Y=492, ajustando para mantener alas y equipo completos. Sin sombra de suelo horneada, fondo, cuadrícula, etiquetas ni recortes.",
  "Movimiento en N, NE, E, SE, S, SO, O y NO. Norte y diagonales norte muestran la espalda; E y O avanzan de lado. Cada hoja direccional usa 7 columnas, celdas de 256. Índices desde cero en orden de lectura: 0–7 marcha/carrera continua; 8–15 sigilo agachado; 16 reposo direccional; 20 reposo agachado. Deja transparentes las celdas sin uso. Conserva las cadencias del manifiesto.",
  "idle-live-s y n: 8 × 8 celdas de 256. Cuatro bloques de 16 niveles de amplitud: respiración, rascarse, impaciencia con el pie y ajuste de hombro. Cada bloque parte de la misma pose neutral hasta su máximo; el reproductor recorre niveles de ida y vuelta. De espaldas permite el giro de cabeza sobre el hombro. Gestos discretos de 1–3 s, espaciados 4–14 s. Plantas apoyadas, sin saludo. El módulo gestiona el giro de reposo frontal o trasero después de cinco segundos.",
  "Estados: cada fila ordinaria usa tres claves (entrada/recuperación, pose sostenida, microvariación). Mantén la postura mientras esté marcada; recuperación desde el último apoyo. Petrificación progresiva en tres claves hasta piedra; parálisis con seis fases de vibración y electricidad fina tras una entrada. Agarre, restricción y miedo legibles a escala de tablero. Reposo fatigado bajo el 50 % de vida. Derribo con ojos cerrados y apoyos de recuperación. Prepara dos reacciones de daño distintas como claves de producción; hurt.webp es la imagen de daño que acepta el contrato actual.",
  "Combate físico: desarmado, barrido, estocada, arco, apuntar y arrojar. Simulación corporal. Tres esquivas de cuatro poses: bloqueo al retroceder en diagonal, salto atrás con aterrizaje y torsión lateral con paso atrás. La posición lógica y el ancla del token permanecen fijas.",
  "Magia: una fila por escuela siguiendo el manifiesto. Abjuración (abj), conjuración (con), adivinación (div), encantamiento (enc), evocación (evo), ilusión (ill), nigromancia (nec), transmutación (trs). Diferencia color y gesto, y da lectura a descarga, protección, enfoque, cono, proyectil, curación e invocación dentro de su escuela. Mantén la cadencia para trucos y espacios de conjuro. Ataques y esquivas se reproducen al resolver la tirada; con Midi-QOL al finalizar el flujo.",
  "Entrega WebP transparentes y sprite-manifest.json según el contrato. En combat.* las claves señalan los índices de las celdas, que se cuentan desde cero. Mantén la cuadrícula, orden, nombres y tiempos exactos. Compara anatomía y continuidad a una casilla. Verifica archivos y anclas; reporta por separado cualquier prueba real de reproducción en Foundry.",
  "Si el presupuesto no alcanza, entrega por lotes conservando la misma maestra: primero reposo y marcha, daño, derribo, condición y conjuro de muestra; después direcciones y sigilo, estados, combate y magia. Enumera exactamente las hojas terminadas y pendientes. Completa el ZIP definitivo al tener todas las hojas."
];
function makeRequest({id,name,format,variation,source,points,grip}) {
  if(!PACK_ID.test(id)||!name.trim()||!FORMATS[format])throw Error("Revisa el nombre, el ID y la presentación.");
  const anatomy=ANATOMY.map(([key,label])=>({key,label,...points[key]}));
  const manifest={...LUMA.manifest,id,label:name.trim()};
  return {schema:"mestari-sprite-request/v1",module:"0.6.0",source,styleGuide:"luma-estilo.webp",presentation:FORMATS[format],variation,grip,
    anatomy,brief:BRIEF,dimensions:LUMA.dimensions,conditionRows:LUMA.statusRows,manifest};
}
function makeCommand(r) {
  const points=r.anatomy.map(p=>p.label+" = "+(p.hidden?"oculta":p.x+", "+p.y)).join(" | ");
  const lines=Object.entries(r.dimensions).map(([file,size])=>file+" "+size.join(" × "));
  return ["Genera el paquete completo de sprites para "+r.manifest.label+" (ID "+r.manifest.id+") en Mestari’s Sprite Studio 0.6.0.",
    "Adjuntos: "+r.source.filename+" (personaje, "+r.source.width+" × "+r.source.height+") y "+r.styleGuide+" (dirección de arte).",
    r.presentation,"Postura: "+r.variation+".",r.grip?"Manos y equipo: "+r.grip:"","Mapa anatómico revisado: "+points,...r.brief,
    "Archivos y dimensiones finales:\n"+lines.join("\n"),"Filas de condiciones (índices desde cero):\n"+JSON.stringify(r.conditionRows),
    "Estructura del ZIP: assets/"+r.manifest.id+"/ contiene las hojas y sprite-manifest.json. Contenido del manifiesto:\n"+JSON.stringify(r.manifest)].filter(Boolean).join("\n\n");
}
