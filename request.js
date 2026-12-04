const PACK_ID=/^[a-z0-9_]{1,80}$/;
const FORMATS_ES={
  hd:"TOP-DOWN HD. Reproduce el acabado pictórico de Luma y su cámara cenital de tres cuartos.",
  pixel:"TOP-DOWN pixel. Traduce los materiales y valores de Luma a píxeles limpios, con su cámara cenital de tres cuartos. Conserva las dimensiones finales y amplía por vecino más cercano.",
  profile:"Sprites 2D de perfil. Usa cámara lateral, conserva la luz, materiales y proporciones de la guía. Adapta las ocho direcciones lógicas al perfil y conserva el lado anatómico del equipo."
};
const BRIEF_ES=[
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

const FORMATS_EN={
  hd:"Top-down HD. Match Luma’s painted finish and overhead three-quarter camera.",
  pixel:"Top-down pixel art. Translate Luma’s materials and values into clean pixel clusters using the overhead three-quarter camera. Preserve the final dimensions and upscale with nearest-neighbor sampling.",
  profile:"2D side view. Use a side camera and keep the guide’s lighting, materials and proportions. Adapt all eight logical directions to the side view and keep equipment on the correct anatomical side."
};
const BRIEF_EN=[
  "Use the uploaded character illustration for identity. Keep facial features, hair, proportions, silhouette, local colors, materials, accessories, resting arm pose, handedness and grip consistent across frames.",
  "Use luma-style.webp for art direction. Match the painted fantasy finish, modeled volumes, camera angle, scale, soft overhead light and contrast at one grid square. Draw the clothing and equipment shown on the uploaded character.",
  "Read the reviewed coordinates as fractions of the original image, measured from the top left. Left and right belong to the character. Respect occlusion. Trace each shoulder–elbow–wrist–hand and hip–knee–ankle–foot chain. Check finger placement, grip and the weight on each sole. Infer an obscured joint conservatively from the visible anatomy.",
  "Begin with a full-body transparent PNG master with room for equipment. Check front, side and rear views before making the remaining art. Draw a complete pose for each keyframe with stable foot contacts and alternating support. Keep framing consistent. On a 512 × 512 master, aim for about 92% visible height and resting feet near Y=492. Allow room for wings and gear. Keep the background transparent and clear of baked ground shadows, grids and labels.",
  "Build movement for N, NE, E, SE, S, SW, W and NW. Show the back when moving north and on both northern diagonals. Show pure sideways travel east and west. Each directional sheet has seven columns of 256 px cells. In zero-based reading order, use 0–7 for the walking/running cycle, 8–15 for crouched movement, 16 for directional idle and 20 for crouched idle. Leave unused cells transparent. Preserve the manifest timings.",
  "Use an 8 × 8 grid of 256 px cells for both idle-live-s and idle-live-n. Each sheet has four blocks of 16 movement levels: breathing, scratching, an impatient foot shift and a shoulder adjustment. Each block begins at the same neutral pose and progresses to full amplitude. Playback moves up and down those levels. Allow an occasional over-the-shoulder glance in rear view. Keep gestures neutral, with feet grounded. Gestures last 1–3 s, spaced 4–14 s apart. The module handles the return to a front or back idle after five seconds.",
  "For ordinary conditions use three keys per row: entry/recovery, held pose and subtle variation. Sustain the pose while the condition is active and recover from the last support point. Petrification goes fully to stone in three keys. Paralysis starts with an entry and uses six phases of vibration and fine lightning. Make grappling, restraint and fear readable on the board. Show fatigued idle below 50% HP while alive. Draw the knockdown with closed eyes and supported recovery. Prepare two distinct damage reactions as production keys; hurt.webp is the damage image consumed by this contract.",
  "Draw the physical attacks: unarmed strike, swing, thrust, bow draw, aimed shot and throw. Convey the action through the body. Draw three four-pose dodges: block while stepping diagonally back, jump backward and land, and twist aside with a short retreating step. Keep the logical token position and anchor fixed.",
  "For magic, draw one row per school as specified by the manifest: abjuration (abj), conjuration (con), divination (div), enchantment (enc), evocation (evo), illusion (ill), necromancy (nec) and transmutation (trs). Use color and gesture to distinguish them. Express discharge, protection, focus, cones, projectiles, healing and summons within their school. Preserve timing for cantrips and spell slots. Attacks and dodges play once the roll resolves, or when Midi-QOL finishes its workflow.",
  "Deliver transparent WebP sheets and sprite-manifest.json matching the contract. The combat clip indices are zero-based. Match the exact grid, order, file names and timings. Inspect anatomy and continuity at one grid square. Verify files and anchors and separately report any actual Foundry playback test.",
  "If the generation budget is limited, work in batches from the same master. Begin with idle, movement, damage, knockdown, a condition and one spell. Follow with the remaining directions, stealth, conditions, combat and magic. List completed and pending sheets. Assemble the final ZIP once all sheets are complete."
];
function makeRequest({id,name,format,variation,source,points,grip}) {
  const formats=choose(FORMATS_EN,FORMATS_ES);
  if(!PACK_ID.test(id)||!name.trim()||!formats[format])throw problem("invalid");
  const anatomy=ANATOMY.map(([key])=>({key,label:jointName(key),...points[key]}));
  const manifest={...LUMA.manifest,id,label:name.trim()};
  return {schema:"mestari-sprite-request/v1",module:"0.6.0",language,source,styleGuide:choose("luma-style.webp","luma-estilo.webp"),
    presentation:formats[format],variation,grip,anatomy,brief:choose(BRIEF_EN,BRIEF_ES),dimensions:LUMA.dimensions,conditionRows:LUMA.statusRows,manifest};
}
function makeCommand(r) {
  const t=(en,es)=>r.language==="en"?en:es;
  const points=r.anatomy.map(p=>p.label+" = "+(p.hidden?t("hidden","oculta"):p.x+", "+p.y)).join(" | ");
  const lines=Object.entries(r.dimensions).map(([file,size])=>file+" "+size.join(" × "));
  return [t("Generate the complete sprite package for ","Genera el paquete completo de sprites para ")+r.manifest.label+" (ID "+r.manifest.id+t(") in ",") en ")+"Mestari’s Sprite Studio 0.6.0.",
    t("Attachments: ","Adjuntos: ")+r.source.filename+t(" (character, "," (personaje, ")+r.source.width+" × "+r.source.height+t(") and ",") y ")+r.styleGuide+t(" (art direction)."," (dirección de arte)."),
    r.presentation,t("Resting pose: ","Postura: ")+r.variation+".",r.grip?t("Hands and equipment: ","Manos y equipo: ")+r.grip:"",
    t("Reviewed anatomy map: ","Mapa anatómico revisado: ")+points,...r.brief,
    t("Files and final dimensions:\n","Archivos y dimensiones finales:\n")+lines.join("\n"),
    t("Condition rows (zero-based indices):\n","Filas de condiciones (índices desde cero):\n")+JSON.stringify(r.conditionRows),
    t("ZIP layout: assets/","Estructura del ZIP: assets/")+r.manifest.id+t("/ contains the sheets and sprite-manifest.json. Manifest contents:\n","/ contiene las hojas y sprite-manifest.json. Contenido del manifiesto:\n")+JSON.stringify(r.manifest)].filter(Boolean).join("\n\n");
}
