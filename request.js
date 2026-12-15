const beats={melee:[110,70,120,110],ranged:[130,75,95,110],magic:[140,120,190,150],dodge:[85,75,125,125,110]};
const MODULE_VERSION = "0.9.14";
const PACK_ID=/^[a-z0-9_]{1,80}$/;
const BRIEF_ES=[
  "Estados: cada fila ordinaria usa tres claves (entrada/recuperación, pose sostenida, microvariación). Mantén la postura mientras esté marcada; recuperación desde el último apoyo. Petrificación progresiva en tres claves hasta piedra; parálisis con seis fases de vibración y electricidad fina tras una entrada. Agarre, restricción y miedo legibles a escala de tablero. Conserva las filas de condiciones. Dibuja health.webp en 6 × 6 celdas de 256 px, numeradas desde cero en orden de lectura. 0–2 son impactos distintos (hombro, abdomen y cabeza); 3 es la postura herida en reposo. 4–7 son sujetarse el brazo, limpiarse la cara, protegerse las costillas y apoyarse en el muslo. 8–11 van de las rodillas que ceden hasta caer boca arriba, ojos cerrados y rasguños leves en la cara. 12–13 muestran una inhalación y un temblor en esa misma postura. 14–15 se incorpora sobre un codo y luego sobre una rodilla. 16–18 son intermedios de impacto; 19, una inhalación herida; 20–23 preparan los gestos 4–7. En 24, 33 y 34 dibuja tres niveles intermedios de respiración entre 3 y 19; alinea cara, manos, botas y bastón con la misma pose de reposo. En 25–32 coloca la secuencia 8–15 espejada. Deja vacías las demás celdas. Conserva apoyos y ancla. Adapta las poses a la anatomía y al equipo de la imagen subida. Con vida por debajo del 50 %, el token quieto respira con dolor y varía el gesto cada 4–12 s. A cero PG o con dead activo permanece boca arriba con temblor y respiraciones lentas. La recuperación parte del suelo y termina en el reposo correspondiente a los PG actuales.",
  "Magia: una fila por escuela siguiendo el manifiesto. Abjuración (abj), conjuración (con), adivinación (div), encantamiento (enc), evocación (evo), ilusión (ill), nigromancia (nec), transmutación (trs). Diferencia color y gesto, y da lectura a descarga, protección, enfoque, cono, proyectil, curación e invocación dentro de su escuela. Mantén la cadencia para trucos y espacios de conjuro. Ataques y esquivas se reproducen al resolver la tirada; con Midi-QOL al finalizar el flujo.",
];
const BRIEF_EN=[
  "For ordinary conditions use three keys per row: entry/recovery, held pose and subtle variation. Sustain the pose while the condition is active and recover from the last support point. Petrification goes fully to stone in three keys. Paralysis starts with an entry and uses six phases of vibration and fine lightning. Make grappling, restraint and fear readable on the board. Keep the existing condition rows. Draw health.webp as a 6 × 6 atlas of 256 px cells, numbered left to right from zero. 0–2 are distinct hit reactions (shoulder recoil, abdominal flinch, head recoil); 3 is the wounded resting pose. 4–7 are guarding the upper arm, wiping the cheek, holding the ribs and bracing one hand against a thigh. 8–11 progress from buckling knees through a backward fall to lying face up, eyes closed, with subtle scratches on the face. 12–13 show inhalation and a slight tremor in that same grounded pose. 14–15 rise via elbow support and a supported kneel. 16–18 are intermediate hit poses, 19 is a wounded inhalation, and 20–23 lead into gestures 4–7. Cells 24, 33 and 34 are three intermediate breath levels between 3 and 19; keep face, hands, boots and staff registered to the same resting body. Place the mirrored ground sequence from 8–15 in cells 25–32. Leave the remaining cells clear. Keep the feet and floor anchor stable. Draw these poses around the uploaded character’s anatomy and equipment. While alive below half HP the resting token breathes through pain and varies its gesture every 4–12 seconds. At zero HP or with dead active the supine pose loops with slow breaths and trembling. Recovery starts there and ends in the appropriate living pose.",
  "For magic, draw one row per school as specified by the manifest: abjuration (abj), conjuration (con), divination (div), enchantment (enc), evocation (evo), illusion (ill), necromancy (nec) and transmutation (trs). Use color and gesture to distinguish them. Express discharge, protection, focus, cones, projectiles, healing and summons within their school. Preserve timing for cantrips and spell slots. Attacks and dodges play once the roll resolves, or when Midi-QOL finishes its workflow.",
];
const sheetOrder="s se e ne n nw w sw idle-live-s idle-live-n wound-s wound-n health status-senses status-control status-ground status-vital status-mind status-tactics stone shock combat-melee combat-ranged combat-dodge combat-magic1 combat-magic2 standing run tired hurt down recover condition spell".split(" ").map(key=>key+".webp");

function torsoHint(points,source){
  if(!source?.width || !source?.height)return "inspect";
  const joints=["shoulderL","shoulderR","hipL","hipR"].map(k=>points[k]);
  if(joints.some(p=>!p || p.hidden || !Number.isFinite(p.x) || !Number.isFinite(p.y)))return "inspect";
  const [ls,rs,lh,rh]=joints;
  const height=((lh.y+rh.y)-(ls.y+rs.y))*source.height/2;
  const shoulders=(ls.x-rs.x)*source.width, hips=(lh.x-rh.x)*source.width;
  if(height<=0 || Math.sign(shoulders)!==Math.sign(hips) ||
     Math.abs(shoulders)<height*.40 || Math.abs(hips)<height*.24)return "inspect";
  return shoulders>0?"front":"back";
}

function baseRequest({bodyType="humanoid",id,name,format,variation,source,points,grip,reviewed,sourceView="inspect",nearShoulder="",attachments={},noMagic=false}) {
  const hint=bodyType==="humanoid"?torsoHint(points,source):"inspect";
  const automatic=sourceView==="inspect";
  if(automatic)sourceView=hint;

  if(["npc","players","jhonny_depp"].includes(id)||!PACK_ID.test(id)||!name.trim()||!["oblique","vtt"].includes(format))throw problem("invalid");
  const anatomy=ANATOMY.map(([key])=>({key,label:jointName(key),...(points[key]??{source:"unplaced"})}));
  const manifest=structuredClone(LUMA.manifest);
  manifest.id=id;manifest.label=name.trim();
  const dimensions={...LUMA.dimensions};
  delete dimensions["wound-n.webp"];
  delete manifest.motion.health.sheets["wound-n"];
  delete manifest.motion.special.layouts["wound-n"];
  delete manifest.motion.health.wounds.orientations.n;
  manifest.motion.health.wounds.frontOnly=true;
  const motion=manifest.motion;
  motion.gait={strideCells:format==="vtt"?1.05:1.15,stealthCells:(format==="vtt"?1.05:1.15)*825/720};
  motion.special.crouchCycleMs=825;
  motion.rageMode="pingpong";
  Object.assign(motion.neutralIdle,{
    profile:"gentle-v2",levels:32,breathMaxLevel:31,outfitType:"inspect-reference",
    extraGestures:[
      {id:"warmup",directions:["s","n"],start:128,count:16,frameMs:130},
      {id:"check-outfit",directions:["s"],start:144,count:16,frameMs:145,outfitTypes:["skirt-tabard","armor","clothing"]},
      {id:"scratch",directions:["s"],start:160,count:16,frameMs:130},
      {id:"impatient",directions:["s"],start:176,count:16,frameMs:145}
    ]
  });
  for(const dir of ["s","n"]){
    motion.special.layouts["live-"+dir]={columns:dir==="s"?12:10,cell:256};
    dimensions["idle-live-"+dir+".webp"]=[dir==="s"?3072:2560,dir==="s"?4096:3840];
  }
  motion.postures.sheets.rage="rage.webp";
  motion.special.layouts.rage={columns:4,cell:256};
  dimensions["rage.webp"]=[1024,768];
  for(const [key,clip] of Object.entries(motion.combat.clips)){
    if(format==="oblique") clip.frameDurationsMs=[...(beats[clip.sheet.startsWith("magic")?"magic":clip.sheet] ?? clip.frames.map(()=>clip.frameMs))];
    else if(format==="vtt" && key!=="focus")
      clip.frameDurationsMs=key.startsWith("dodge")?[130,110,130,160,160]:
        clip.sheet.startsWith("magic")?[150,140,160,200]:[140,115,120,190];
  }
  if(format==="vtt"){
    manifest.anchor={x:0.5,y:0.5};
    motion.actionFacing="overhead-south";
    motion.neutralIdle={orientations:{},directionalBreathing:true};
    for(const key of ["live-s","live-n","wound-s"]){
      const sheets=key==="wound-s"?motion.health.sheets:motion.postures.sheets;
      delete dimensions[sheets[key]];delete sheets[key];delete motion.special.layouts[key];
    }
    delete motion.health.wounds;
    for(const key of ["melee","ranged"]){
      delete dimensions[motion.combat.sheets[key]];
      delete motion.combat.sheets[key];delete motion.special.layouts[key];
    }
    motion.combat.sheets.strike="combat-strike.webp";
    motion.special.layouts.strike={columns:4,cell:256};dimensions["combat-strike.webp"]=[1024,512];
    for(const key of ["unarmed","swing","thrust","draw","aim","throw"]){
      const clip=motion.combat.clips[key];
      clip.sheet="strike";clip.frames=["draw","aim","throw"].includes(key)?[4,5,6,7]:[0,1,2,3];
    }
  }
  if(noMagic){
    delete dimensions["combat-magic1.webp"];delete dimensions["combat-magic2.webp"];
    delete manifest.motion.combat.sheets.magic1;delete manifest.motion.combat.sheets.magic2;
    delete manifest.motion.special.layouts.magic1;delete manifest.motion.special.layouts.magic2;
    for(const key of ["abj","con","div","enc","evo","ill","nec","trs"])
      manifest.motion.combat.clips[key]=structuredClone(manifest.motion.combat.clips.focus);
  }
  const brief=choose(BRIEF_EN,BRIEF_ES);
  if(format==="oblique")motion.walkCycleMs=720;
  return {schema:"mestari-sprite-request/v4",module:MODULE_VERSION,language,source,
    poseMap:{
      sourceTorsoView:sourceView, nearShoulder:["side","front-quarter","rear-quarter"].includes(sourceView)?nearShoulder:"", attachments, orientationBasis:automatic?(hint==="inspect"?"inspect-image":"landmark-suggestion"):"user",
      coordinates:"normalized-original-image", origin:"top-left", sides:"anatomical",
      chains:[["crown","head","torso","pelvis"],...["L","R"].flatMap(side=>[
        ["shoulder","elbow","wrist","hand"].map(k=>k+side),["hip","knee","ankle","foot"].map(k=>k+side)])],
      instructions:choose("Source torso view: "+sourceView+(automatic && hint!=="inspect"?" (tentative landmark estimate; verify on the illustration)":"")+". Inspect the chest or shoulder blades independently of gaze. For N, NE and NW draw the pelvis and rib cage facing away, with the nape, shoulder blades and rear of the clothing visible. Project shoulders and hips before drawing limbs. For straight north with an untwisted torso the anatomical right shoulder is on screen right; for south it is on screen left. On diagonals foreshorten the far arm. Only expose the part of a hand visible from the camera. For a glance over the shoulder, rotate the neck moderately and let the shoulders and upper torso follow gently, while the hips and planted feet remain facing away. Check each rear pose against its neighbors and redraw any reversed torso or disconnected hand. Read each chain using the matching keys in anatomy. Project the joints for each new facing; original coordinates describe the source view. In every frame trace visible hands through wrists and elbows to shoulders, and feet through ankles and knees to hips. Preserve the source limb count, hidden joints, grip and foot contacts. Draw one continuous outline per visible limb. When a hand crosses the torso, remove its previous outline from the intermediate poses. Check neighboring frames, the loop seam and the transition into and out of wounded rest at one grid square, facing south and north. Redraw duplicate hands or limbs before delivery.",
        "Vista del torso original: "+({front:"frontal","front-quarter":"tres cuartos frontal","rear-quarter":"tres cuartos trasero",back:"trasera",side:"perfil",inspect:"determinar en la imagen"}[sourceView])+(automatic && hint!=="inspect"?" (estimación por nodos; confirmar en la ilustración)":"")+". Examina el pecho o los omóplatos independientemente de la mirada. Para N, NE y NO dibuja pelvis y caja torácica alejándose, con nuca, omóplatos y reverso de la ropa visibles. Proyecta hombros y caderas antes de los brazos. Al norte puro y sin torsión, el hombro derecho anatómico queda a la derecha de pantalla; al sur, a la izquierda. Acorta en perspectiva el brazo lejano en diagonales y muestra solo la parte visible de cada mano. Al mirar por encima del hombro, gira moderadamente el cuello y acompaña con una torsión suave de hombros y parte alta del torso, manteniendo la cadera y los pies apoyados hacia atrás. Compara cada pose trasera con sus vecinas y redibuja torsos invertidos o manos desconectadas. Lee cada cadena con las claves de anatomy. Proyecta las articulaciones al girar; las coordenadas originales describen la vista de referencia. En cada cuadro sigue cada mano visible por muñeca y codo hasta el hombro, y cada pie por tobillo y rodilla hasta la cadera. Conserva el número de extremidades, las oclusiones, el agarre y los apoyos. Dibuja un contorno continuo por extremidad visible. Cuando una mano cruce el torso, elimina su contorno anterior de los cuadros intermedios. Revisa cuadros vecinos, cierre del ciclo y entrada y salida del reposo herido a una casilla, de frente y de espaldas. Redibuja las manos o extremidades duplicadas antes de entregar.")
    },
    style:format,noMagic,reviewed,variation,grip,anatomy,brief,dimensions,conditionRows:LUMA.statusRows,manifest};
}
function depthNotes(r){
  const map=r.poseMap;
  const covered=Object.fromEntries(r.anatomy.filter(p=>p.hidden && p.coveredBy).map(p=>[p.key,p.coveredBy]));
  if(!map.nearShoulder && !Object.keys(map.attachments??{}).length && !Object.keys(covered).length)return "";
  const notes={};
  if(map.nearShoulder)notes.nearerShoulder=map.nearShoulder;
  if(Object.keys(covered).length)notes.jointsHiddenBy=covered;
  if(Object.keys(map.attachments??{}).length)notes.attachments=map.attachments;
  return {instructions:(r.language==="en"?"Source-view depth notes. L/R denote anatomical sides. Coordinates are normalized to the source image. Grip and item tip on the same side belong to that hand. A hidden anchor has no observed position. Reproject attachment points and reassess overlap at each new facing; retain the side and identity of every item. ":"Profundidad en la vista de origen. L/R son izquierda/derecha anatómicas. Las coordenadas están normalizadas a la imagen. El agarre y la punta del mismo lado pertenecen a esa mano. Un anclaje oculto carece de posición observada. Vuelve a proyectar los anclajes y determina qué queda delante en cada dirección; conserva el lado y la identidad de cada objeto. "),...notes};
}
function makeCommand(r,provider="chatgpt") {
  const english=r.language==="en";
  const gemini=provider==="gemini";
  const t=(en,es)=>english?en:es;
  const {npc,oblique,tier,levels,extras,rage,compactWounds}=r.plan;
  const instructions=t(
    "Execute in "+(gemini?"this Gemini Task":"ChatGPT")+" using the available image-generation and file tools. In EVERY image-generation request explicitly specify: completely transparent background (true alpha transparency, no white or solid background, no checkerboard). Request native RGBA PNG. Never use color-keying or flood-fill background removal. Start with the first listed sheet. Before drawing further sheets, open the original returned file in Python/Pillow, before any conversion: require im.format == 'PNG', im.mode == 'RGBA', and actual alpha 0 in empty margins and visible hair/clothing openings. An opaque RGBA file also fails. Regenerate failed artwork with native transparency. Keep all handoffs and retries internal.",
    "Ejecuta en "+(gemini?"esta Tarea de Gemini":"ChatGPT")+" con las herramientas de imagen y archivos. En CADA petición de imagen especifica: fondo completamente transparente (alfa real, sin fondo blanco, sólido ni damero). Solicita PNG RGBA nativo. Evita la clave de color y el relleno por inundación. Empieza con la primera hoja indicada. Antes de dibujar las demás, abre el archivo original en Python/Pillow, antes de convertirlo: exige im.format == 'PNG', im.mode == 'RGBA' y alfa 0 real en los márgenes vacíos y huecos visibles del pelo o la ropa. Un RGBA completamente opaco también falla. Regenera el arte incorrecto con transparencia nativa. Mantén internos los pasos y reintentos.");
  const alphaRule=t(
    "Create every master, batch, effect and intermediate sheet directly as native straight RGBA PNG with a genuinely transparent background (alpha 0). Never generate on a white, gray, colored or checkerboard backdrop or remove backgrounds by color-keying or flood-fill. Preserve partial alpha in soft magic, smoke, pale strands and antialiasing; preserve white fabric, sclera and highlights. Empty margins, enclosed openings between hair locks or clothing folds, and unused cells must decode to exact alpha 0. Inspect decoded final WebPs on saturated teal (#00D8C8) and dark charcoal (#1E1E22).",
    "Genera cada maestra, lote, efecto y hoja intermedia directamente en PNG RGBA nativo con alfa recto y fondo transparente (alfa 0). Nunca dibujes sobre blanco, gris, color sólido o damero ni elimines el fondo con clave de color o relleno por inundación. Conserva el alfa parcial en magia suave, humo, hebras claras y suavizado; respeta prendas blancas, esclerótica y reflejos. Márgenes vacíos, huecos entre mechones o pliegues y casillas sin usar deben decodificar a alfa 0 exacto. Inspecciona los WebP finales decodificados sobre turquesa (#00D8C8) y carbón (#1E1E22).");
  const animal=r.bodyType!=="humanoid";
  const referenceCell=npc?"breath[0]":oblique?"s[16] / n[16]":t("each heading’s cell 16","la celda 16 de cada rumbo");
  const registration=(gemini&&oblique&&!animal)?t(
    "Before inserting identical neutral anchors, calibrate EVERY source batch separately against "+referenceCell+". Clean isolated faint alpha dust (alpha <= 12 far outside the silhouette) before tight-cropping so stray specks never trigger downscaling. Measure upright core body height (crown of head to planted sole) strictly inside the narrow central body column around pelvic cx (±5% width), excluding wings, wing tails, raised weapons, hair ornaments and VFX, and measure footY strictly on the planted soles inside that central column so drooping wing tails never lift boots off the baseline. Pick one conservative locked core height (~70% of cell size, e.g. ~180 px at 256 px and ~225 px at 320 px, pinned at footY ≈ 250 / 313 px) so the widest wingspan, attack or rage silhouette fits inside cellSize - 4 px without ever triggering per-cell shrink. Match each directional neutral (s..sw), each directional walk batch, each extraGestures row and each combat row to that exact core height (clamping magic rows within ±12% of sheet median). Preserve real foreshortening, crouches and falls.",
    "Antes de copiar anclas idénticas, calibra CADA lote fuente por separado contra "+referenceCell+". Limpia motas aisladas de alfa débil (alfa <= 12 lejos de la silueta) antes de recortar para que ningún píxel suelto reduzca la escala. Mide la altura corporal central erguida (coronilla a suela apoyada) estrictamente dentro de la franja vertical central alrededor del centro pélvico cx (±5 % de ancho), excluyendo alas, colas de alas, armas elevadas, adornos y efectos, y mide footY únicamente en las suelas apoyadas de esa columna central para que las colas de alas nunca levanten las botas de la línea base. Fija una altura corporal central conservadora (~70 % de la celda, p. ej. ~180 px en 256 px y ~225 px en 320 px, con botas en footY ≈ 250 / 313 px) para que incluso la envergadura más ancha, ataque o furia quepa en ladoCelda - 4 px sin activar nunca reducciones por celda. Iguala cada neutro direccional (s..sw), cada lote direccional de caminata, cada fila de extraGestures y cada fila de combate a esa misma altura central (limitando filas mágicas a ±12 % de la mediana de la hoja). Respeta escorzos, flexiones y caídas."):t(
    "Before inserting identical neutral anchors, calibrate EVERY source batch separately against "+referenceCell+". Reuse the corresponding neutral as a scale witness per batch, outside the final inventory. Measure "+(oblique&&!animal?"upright crown-to-planted-sole height":"the projected torso length and width in the fixed view")+" excluding accessories. Match that neutral in target pixels, multiplied by target cell size / 256. Use one uniform scale per source batch across its poses. Never apply one blind factor across different source grids or fit each frame by silhouette. Preserve real foreshortening, crouches and falls.",
    "Antes de copiar anclas idénticas, calibra CADA lote fuente por separado contra "+referenceCell+". Reutiliza el neutro correspondiente como patrón de escala por lote sin añadir archivos finales. Mide "+(oblique&&!animal?"la altura erguida de coronilla a suela apoyada":"el largo y ancho proyectados del torso en la vista fija")+" sin accesorios. Iguala el neutro en píxeles multiplicando por el lado de celda de destino / 256. Usa una sola escala uniforme dentro de cada lote. Nunca apliques un factor común a rejillas fuente distintas ni ajustes cada pose por silueta. Respeta escorzos, flexiones y caídas.")
    +" "+t(
      "For stationary breathing lock "+(oblique?"the planted soles or paws and stable lower-body core":"the projected pelvic pivot and stable torso core")+" to the matching neutral by masked correlation and translation only. Exclude wings, tails, loose hems, hair, props, smoke and effects. Never center on the outer bounding box. Build stationary levels as local edits of the exact matching neutral. Preserve unchanged pixels of curls, seams, wing veins and planted contacts. Redraw only moving regions and newly revealed areas. Never repaint the whole character independently per level. Move only breathing anatomy and intentional secondary details. In steps or weight shifts track only the actual support through its contact phase.",
      "En respiración fija "+(oblique?"las suelas o patas apoyadas y el núcleo estable de la parte inferior":"el pivote pélvico proyectado y el núcleo estable del torso")+" al neutro correspondiente mediante correlación con máscara y solo traslación. Excluye alas, cola, bajos sueltos, pelo, objetos, humo y efectos. Nunca centres por el rectángulo exterior. Crea los niveles de reposo con cambios locales sobre el neutro exacto correspondiente. Preserva los píxeles inmóviles de rizos, costuras, nervaduras de alas y apoyos. Redibuja solo zonas móviles y recién expuestas. Nunca repintes todo el personaje por separado en cada nivel. Mueve solo lo que respira y los detalles secundarios intencionales. En pasos y cambios de peso sigue solo el apoyo real durante el contacto.");
  const master=(gemini&&oblique&&!animal)?t(
    "Always reconstruct "+referenceCell.split(" / ")[0]+" and all 8 directional neutrals into the locked 50–55 degree high-angle oblique tabletop camera (do not paste a flat eye-level portrait directly), while faithfully preserving the original face, proportions, hair, costume layers, wings, palette, resting pose and garment lengths. Pass both the original reference image and the approved high-angle directional neutral to every subsequent batch.",
    "Reconstruye siempre "+referenceCell.split(" / ")[0]+" y los 8 neutros direccionales en la cámara oblicua picada fija a 50–55 grados (no pegues directamente un retrato plano a nivel de los ojos), preservando fielmente rostro, proporciones, pelo, capas de ropa, alas, paleta, postura de reposo y largos de prendas. Adjunta tanto la imagen original como el neutro direccional picado aprobado en cada lote posterior."):oblique&&!animal?t(
    "If Keep the reference pose is selected and the original is a complete frontal PNG already matching this camera, reuse the original scaled and registered as "+referenceCell.split(" / ")[0]+" without repainting. Otherwise reconstruct the required camera view while matching the original face, proportions, palette, pose and garment lengths. Use the original plus the matching neutral for all batches.",
    "Si se elige conservar la postura y el PNG frontal de cuerpo entero ya coincide con la cámara, reutiliza el original escalado y registrado como "+referenceCell.split(" / ")[0]+" sin repintarlo. Si no coincide, reconstruye la vista respetando rostro, proporciones, paleta, postura y largo de prendas. Usa original y neutro correspondiente en cada lote."):"";
  const calibration=oblique?t(
    "Measure height_master and footY_master on the registered 256 px neutral for each heading. For every comparable upright planted pose in all requested sheets including damage and magic, check footY within 1 px of round(footY_master × cellSize / 256) and body height within 3% of height_master × cellSize / 256. Ignore VFX. For crouches, steps, falling and stretched poses check skeletal scale and real contact points, never force upright height or snap a lifted foot to the baseline.",
    "Mide height_master y footY_master en el neutro registrado de 256 px por rumbo. En toda pose erguida comparable con apoyo, de todas las hojas pedidas incluidos daño y magia, verifica footY a ±1 px de redondear(footY_master × ladoCelda / 256) y altura corporal a ±3 % de height_master × ladoCelda / 256. Excluye efectos. En sigilo, pasos, caídas y estiramientos comprueba escala ósea y apoyos reales, sin imponer la altura erguida ni bajar un pie levantado."):t(
    "For overhead views measure the neutral projected pelvis pivot and torso scale per heading. Verify the stationary pivot within 1 px and equivalent torso lengths within 3% after proportional cell scaling.",
    "En cenital mide pivote pélvico y escala del torso proyectados por rumbo. Comprueba el pivote inmóvil a ±1 px y longitudes equivalentes del torso a ±3 % tras escalar proporcionalmente.");
  const assembly=t(
    "Treat sheet dimensions as final packing targets. Pass the uploaded character reference to EVERY generation batch, plus the finished directional neutral when useful. Lock identity, costume, lighting, scale and selected camera. Draw manageable native transparent RGBA strips or grids. When resizing use Pillow convert('RGBa'), resize with LANCZOS, then convert('RGBA'). Register all cells on a common canvas with fixed scale, never trim or fit each cell independently. Keep a 2 px alpha-0 safety margin on all four edges of every cell. Paste RGBA bytes with sheet.paste(cell, (x, y)) without a mask. Derive each specified 512 px fallback from its approved source cell using the same resampler. Encode WebP with lossless=True, exact=True, method=6, quality=100. Keep all validated sheets for the single final ZIP.",
    "Las dimensiones son las medidas finales de montaje. Adjunta la ilustración original a CADA lote y, cuando ayude, el reposo direccional terminado. Fija identidad, ropa, luz, escala y cámara. Dibuja tiras o cuadrículas manejables en RGBA transparente nativo. Al escalar con Pillow usa convert('RGBa'), resize con LANCZOS y después convert('RGBA'). Registra todas las celdas en un lienzo común a escala fija, sin recortar ni ajustar cada pose por separado. Conserva un margen de seguridad de 2 px con alfa 0 en los cuatro bordes de cada celda. Copia los bytes RGBA con sheet.paste(cell, (x, y)) sin máscara. Deriva cada respaldo de 512 px de la celda aprobada con el mismo remuestreo. Codifica WebP con lossless=True, exact=True, method=6, quality=100 y conserva las hojas validadas hasta montar el ZIP único.")
    +" "+(npc?t("Use breath[0] as neutral.","Usa breath[0] como pose neutra."):r.style==="vtt"
      ?t("Register the projected footprint around the cell center for every overhead direction.","Registra la huella proyectada alrededor del centro de la celda en cada rumbo cenital.")
      :t("Maintain a fixed foot-contact baseline. Copy the same neutral bytes into both matching slots: idle-live-s[0] == s[16] and idle-live-n[0] == n[16].","Mantén fija la línea de apoyo de los pies. Copia los mismos bytes neutros en los pares idle-live-s[0] == s[16] e idle-live-n[0] == n[16]."));
  const equipment=!r.grip?.trim() && r.bodyType!=="humanoid"?t("Preserve only visible markings and gear.","Conserva solo marcas y equipo visibles."):!r.grip?.trim()?t("Match only the items visibly held or worn in the reference image; do not invent weapons or accessories.","Conserva solo los objetos visibles en las manos o sobre el personaje de referencia; no inventes armas ni accesorios."):r.grip;
  const files=npc?Object.keys(r.dimensions):[...new Set([...sheetOrder,...Object.keys(r.dimensions)])].filter(file=>r.dimensions[file]);

  const depth=animal?(r.poseMap.nearShoulder?{nearerShoulder:r.poseMap.nearShoulder}:null):depthNotes(r);
  const request={
    task:english?"Generate the complete playable Foundry VTT sprite package now from the attached character image and this JSON.":"Genera ahora el paquete completo de sprites jugables para Foundry VTT a partir de la imagen adjunta y este JSON.",
    delivery:{
      archive:r.manifest.id+"-foundry-package.zip",folder:"assets/"+r.plan.actorType+"/"+r.manifest.id+"/",
      completion:english?"Create one WebP per entry in sheets at its listed width and height in pixels. Write the manifest object to sprite-manifest.json. Execute this as one job with the attached artwork; do not ask for a separate command for each stage. Keep tool calls, drawing batches, corrections and validation internal. Continue from one sheet to the next automatically. Deliver one downloadable ZIP after every required WebP and sprite-manifest.json are inside and verified. If a hard tool or quota limit prevents completion, identify the blocker and missing files accurately.":"Crea un WebP por entrada de sheets con el ancho y alto indicados en píxeles. Guarda el objeto manifest en sprite-manifest.json. Ejecuta un único encargo con la ilustración adjunta, sin pedir otro comando para cada etapa. Mantén internas las llamadas a herramientas, tandas de dibujo, correcciones y verificaciones. Pasa automáticamente de una hoja a la siguiente. Entrega un único ZIP descargable cuando contenga cada WebP requerido y sprite-manifest.json, ya verificados. Si un límite real de herramientas o cuota impide terminar, identifica el bloqueo y los archivos pendientes."
    },
    provider,module:r.module,style:r.style,language:r.language,actorType:r.plan.actorType,package:tier,...(npc?{}:{noMagic:r.noMagic}),
    reference:{...r.source,bodyType:r.bodyType,...(animal?{hasTail:r.hasTail}:{}),torsoView:r.poseMap.sourceTorsoView,landmarks:r.anatomy,reviewed:r.reviewed,
      restingPose:r.variation,equipment,...(depth?{depth}:{})},
    imageWorkflow:instructions,assembly:[assembly,master,registration,calibration].filter(Boolean).join(" "),
    production:[
      alphaRule,
      animal?animalMotion(r,t):t("Use only the uploaded character. Interpret normalized landmarks from top left, with anatomical L/R. Trace each hand to its wrist, elbow and shoulder, and each foot to the hip. Respect occluded joints and grips. Preserve proportions, face, hair, materials, costume layers, wings, original lighting and colors. No extra limbs, props, weapons, glow or scenery. Use a fine outline darkened locally from each material. Draw real intermediate poses, never morph, scale or blend the body.",
        "Usa solo el personaje subido. Lee los nodos normalizados desde la esquina superior izquierda, con lados anatómicos. Sigue cada mano hasta muñeca, codo y hombro, y cada pie hasta la cadera. Respeta las articulaciones ocultas y los agarres. Conserva proporciones, rostro, pelo, materiales, capas de ropa, alas, luz y colores. Sin miembros, accesorios, armas, brillos ni escenarios añadidos. Contorno fino del tono de cada material oscurecido. Dibuja poses intermedias reales sin deformar, escalar ni fundir el cuerpo."),
      oblique?(gemini?t("Painted fantasy miniature in steep high-angle oblique tabletop perspective (50–55 degrees downward above the ground plane, classic Tibia-style tile depth) on a square, axis-aligned map in every pose. Clearly show the top crown of the head, upper shoulder tops, upper wing and back surfaces, naturally foreshortened torso and legs/garments, and planted soles standing firmly on the floor square—never a flat 2D eye-level cutout. Center pelvis and foot contacts horizontally on a fixed baseline using one locked core-body scale that fits all poses, wings and equipment without per-cell shrinking.",
        "Miniatura fantástica pictórica en perspectiva oblicua picada pronunciada (cámara a 50–55 grados por encima del plano del suelo, profundidad clásica sobre casilla estilo Tibia) en un mapa cuadriculado sin girar los ejes en cada pose. Muestra con claridad la coronilla, la parte superior de los hombros, las superficies superiores de alas y espalda, torso y piernas/prendas en escorzo natural y las suelas plantadas firmemente sobre el piso de la casilla—nunca un recorte 2D a nivel de los ojos. Centra horizontalmente pelvis y apoyos sobre una línea de suelo fija con una escala corporal central uniforme que admita todas las poses, alas y equipo sin reducir celdas por separado."):t("Painted fantasy miniature. Lock the camera 40 degrees above the ground on a square, axis-aligned map in every pose. Show crown and upper shoulders, readable face and natural foreshortening with full-sized legs. Center pelvis and foot contacts horizontally. Use a fixed baseline and the largest uniform scale fitting all poses, wings and equipment.",
        "Miniatura fantástica pictórica. Fija la cámara a 40 grados sobre el suelo del mapa cuadriculado sin girar los ejes. Muestra coronilla, hombros superiores y rostro legible con escorzo natural y piernas proporcionadas. Centra horizontalmente pelvis y apoyos. Mantén una línea de suelo fija y la mayor escala uniforme que admita todas las poses, alas y equipo.")):
        t("Painted fantasy miniature, fixed orthographic 90-degree view directly above the board, even for attacks and fallen poses. Show crown, shoulder tops, upper surfaces and natural occlusion. Keep the footprint centered. Never tilt toward the face.",
          "Miniatura fantástica pictórica, vista ortográfica cenital fija a 90 grados incluso en ataques y caídas. Muestra coronilla, hombros desde arriba, superficies superiores y oclusión natural. Centra la huella sin inclinar la cámara hacia la cara."),
      t("Read cells from zero, left to right then down. Follow the exact rows in conditionRows. Each row is entry, sustained pose, tiny variation. Recover via entry. For grappled and restrained mime resistance with the original body alone, without ropes, chains, another figure, extra hands or effects. Keep the body visible even when hiding.",
        "Numera desde cero por filas de izquierda a derecha. Usa las filas exactas de conditionRows. En cada fila dibuja entrada, postura sostenida y variación mínima. Recupera pasando por la entrada. En grappled y restrained simula resistencia solo con el cuerpo del personaje, sin cuerdas, cadenas, otras figuras, manos añadidas ni efectos. Mantén el cuerpo visible incluso en sigilo."),
      animal?t("Hold the grounded contacts stable. Use the specified number of progressive breathing levels in a single cycle. Reuse precisely the same support and lighting on return.","Mantén estables los apoyos. Usa los niveles de respiración indicados en un solo ciclo. Conserva los mismos apoyos y luz al regresar."):t("Keep anatomy and material details consistent between neighboring frames. Breathing gently lifts the rib cage and shoulders without widening limbs or armor. Space levels evenly in amplitude for eased forward and reverse playback. Hair and clothing follow with a small delay.",
        "Conserva anatomía y materiales entre cuadros vecinos. La respiración eleva suavemente tórax y hombros sin ensanchar miembros ni armadura. Espacia los niveles uniformemente en amplitud para la reproducción suave de ida y vuelta. Pelo y ropa siguen con leve retraso."),
      ...(npc && tier!=="npc-basic"?[t(
        "South facing only. Use 256 px cells. breath.webp has "+levels+" progressive poses in one row, played forward and back. attack.webp has "+(r.plan.advanced?6:4)+" poses in one row from preparation through contact to recovery, reused for casts. Derive standing.webp from breath[0] at 512 px. Each conditionRows row is ONE shared performance for all its aliases. No additional sheets.",
        "Solo hacia el sur. Celdas de 256 px. breath.webp tiene "+levels+" poses progresivas en una fila de ida y vuelta. attack.webp tiene "+(r.plan.advanced?6:4)+" poses en una fila desde preparación hasta contacto y retorno, también para conjuros. Deriva standing.webp de breath[0] a 512 px. Cada fila en conditionRows es una sola actuación para todos sus alias. Sin hojas adicionales.")]:npc?[t("Only nine WebPs. Keep one readable south-facing design. breath.webp has four progressive 256 px poses in one row (0→1→2→3→2→1). attack.webp has four 256 px poses: prepare, strike, follow through and recover. Use one generic gesture for every attack and cast. Status cells are 256 px square. Derive standing.webp from breath[0] at 512 px. Do not add movement, spell or other atlases.",
        "Solo nueve WebP. Conserva una vista legible hacia el sur. breath.webp contiene cuatro poses progresivas de 256 px en una fila (0→1→2→3→2→1). attack.webp tiene cuatro poses de 256 px: prepara, golpea, acompaña y recupera. Un solo gesto para ataques y conjuros. Celdas de estados de 256 px. Deriva standing.webp de breath[0] a 512 px. No añadas hojas de movimiento, hechizos ni otras.")] : playerInstructions(r,t))
    ],
    batching:t("Group two or three compatible small rows or sheets per generation when resolution allows. Separate them losslessly to the exact inventory. Reuse validated anchors and fallback poses. Use file tools only for registration, packing and checks. Keep all batches internal.",
      "Agrupa dos o tres filas u hojas pequeñas compatibles por generación cuando la resolución lo permita. Sepáralas sin pérdida según el inventario exacto. Reutiliza anclas y poses de respaldo validadas. Usa las herramientas de archivos para registro, montaje y comprobaciones. Mantén los lotes internos."),
    sheets:Object.fromEntries(files.map(file=>[file,r.dimensions[file]])),
    conditionRows:r.conditionRows,manifest:r.manifest,
    finalVerification:t("Check decoded breathing frames in both playback directions, including the first neighbor of each anchor and every batch seam. Target zero drift of fixed supports. Flag more than 1 px at 256 px, abrupt reversals, scale jumps or texture flicker. Compare adjacent premultiplied RGBA frames within fixed detail masks, including 0→1. Investigate outliers versus the clip median AND persistent line flicker. Preserve intentional gestures and blinks. Repair only affected regions. Compare decoded RGBA bytes with each packed original. Check unexplained duplicate frames, registration jumps and limb width changes, preserving intentional copies. Reopen the ZIP. Verify the exact inventory, manifest, paths, dimensions, visible body in every used cell, zero alpha in unused cells and every 2 px border. Inspect enclosed hair and clothing gaps over teal and charcoal. Check pose continuity, limb count, scale and lighting at board size across each loop and transition. Repair failures internally. Report checks actually performed.",
      "Revisa los cuadros decodificados de respiración en ida y vuelta, incluidos el vecino de cada ancla y las uniones entre lotes. Busca deriva cero en apoyos fijos. Marca desplazamientos de más de 1 px a 256 px, inversiones bruscas, saltos de escala o parpadeo de texturas. Compara cuadros RGBA premultiplicados consecutivos dentro de máscaras de detalle fijo, incluido 0→1. Revisa valores atípicos frente a la mediana del ciclo y también el temblor persistente del trazo. Respeta gestos y pestañeos intencionales. Corrige solo las zonas afectadas. Compara los bytes RGBA decodificados con el original montado. Revisa duplicados imprevistos, saltos de posición y cambios de grosor sin alterar las copias intencionales. Vuelve a abrir el ZIP. Comprueba inventario exacto, manifiesto, rutas, dimensiones, cuerpo visible en cada celda usada y alfa cero en las sobrantes y bordes de 2 px. Revisa huecos internos de pelo y ropa sobre turquesa y carbón. Verifica continuidad, miembros, escala y luz a tamaño de tablero en cada ciclo y transición. Corrige errores internamente. Indica comprobaciones realmente realizadas.")
  };
  return JSON.stringify(request);
}

function packageOptions(input,format){
  const npc=input.actorType==="npc",oblique=format==="oblique";
  const optimized=!!input.optimized && (npc||oblique);
  const tier=npc?(optimized?"npc-grouped":input.advanced?"npc-advanced":"npc-basic"):(["light","standard","complete"].includes(input.tier)?input.tier:"complete");
  return {npc,oblique,optimized,advanced:tier==="npc-advanced",symmetric:!npc && !!input.symmetric,actorType:npc?"npc":"players",tier,
    levels:npc?(optimized?6:tier==="npc-advanced"?8:4):!oblique?4:optimized?{light:6,standard:10,complete:16}[tier]:{light:6,standard:12,complete:32}[tier],
    rage:!npc&&(input.rage??tier==="complete"),
    noMagic:npc||(input.noMagic??tier!=="complete"),
    compactWounds:npc||!oblique||(input.compactWounds??tier!=="complete"),
    extras:!npc&&oblique&&(input.extras??tier!=="light")};
}
function sheetCount(p){
  return p.npc?(p.optimized?4:9):27+(p.oblique?2:0)+Number(!p.compactWounds)+Number(p.rage)+(p.noMagic?0:2)+Number(p.oblique);
}
function makeRequest(input){
  const plan=packageOptions(input,input.format);
  const bodyType=plan.npc && ["quadruped","winged-two","winged-four"].includes(input.bodyType)?input.bodyType:"humanoid";
  const r=baseRequest({...input,bodyType,noMagic:plan.noMagic});
  r.bodyType=bodyType;
  r.hasTail=input.hasTail!==false;
  r.plan=plan;
  const {npc,oblique,tier,levels,rage,extras,compactWounds}=plan;
  const {manifest,dimensions}=r;
  const m=manifest.motion,layouts=m.special.layouts;
  if(npc){
    r.manifest={id:manifest.id,label:manifest.label,profile:tier};
    r.dimensions={"breath.webp":[levels*256,256],"attack.webp":[plan.advanced?1536:1024,256],
      ...Object.fromEntries(Object.keys(r.conditionRows).map(k=>[k,[768,768]])),"standing.webp":[512,512]};
    if(plan.optimized){
      const map={ground:[0,1,2],control:[3,3,4],tactics:[5,6,7],mind:[7,7,7],senses:[7,7,8],vital:[9,9,9]},groups={};
      for(const [key,rows] of Object.entries(map)){
        const file="status-"+key+".webp";
        rows.forEach((target,i)=>(groups[target]??=[]).push(...r.conditionRows[file][i]));
        delete r.dimensions[file];
      }
      r.conditionRows={"status-grouped.webp":groups};
      r.dimensions["status-grouped.webp"]=[768,2560];
    }
    return r;
  }
  if(!rage){
    delete m.rageMode;delete m.postures.sheets.rage;delete layouts.rage;delete dimensions["rage.webp"];
  }
  if(compactWounds){
    delete m.health.wounds;delete m.health.sheets["wound-s"];delete layouts["wound-s"];delete dimensions["wound-s.webp"];
  }
  if(tier==="light"){
    dimensions["combat-dodge.webp"]=[1024,256];
    const c=m.combat.clips;
    for(const key of ["dodgeSlip","dodgeJump"])c[key]=structuredClone(c.dodgeGuard);
    m.health.hits=m.health.hits.slice(0,1);
  }
  if(oblique){
    const idle=m.neutralIdle;
    idle.levels=levels;idle.breathMaxLevel=levels-1;
    const options=idle.extraGestures.filter(g=>extras&&(tier==="complete"||g.id==="impatient"));
    options.forEach((g,i)=>g.start=4*levels+i*16);
    idle.extraGestures=options;
    if(!options.some(g=>g.id==="check-outfit"))delete idle.outfitType;
    if(plan.optimized){
      idle.profile="compact-v1";
      idle.tracks={};
      idle.extraGestures=[];
      for(const dir of ["s","n"]){
        let total=levels;
        const tracks=idle.tracks[dir]=[];
        function add(id,count,duration,reverse=false){
          tracks.push({id,start:total,count,duration,reverse});
          total+=count;
        }
        if(dir==="s")add("blink",5,200);
        else add("glance",levels,Math.min(1800,levels*145),true);
        add("shift",Math.ceil(levels*.75),Math.min(1550,levels*115),true);
        add("settle",Math.ceil(levels*.625),Math.min(1350,levels*100),true);
        for(const g of options)if(g.directions.includes(dir)){
          if(g.id==="warmup")add(g.id,9,2080,true);
          else {
            const count=g.id==="impatient"?12:16;
            add(g.id,count,count*g.frameMs);
          }
        }
        const columns=8,rows=Math.ceil(total/columns);
        layouts["live-"+dir]={columns,cell:256,rows};
        dimensions["idle-live-"+dir+".webp"]=[columns*256,rows*256];
      }
    }else if(levels!==32||!extras)for(const dir of ["s","n"]){
      const columns=8;
      const count=4*levels+options.filter(g=>g.directions.includes(dir)).length*16;
      layouts["live-"+dir]={columns,cell:256};
      dimensions["idle-live-"+dir+".webp"]=[columns*256,Math.ceil(count/columns)*256];
    }
  }
  m.atlasRows={};
  for(const group of [m,m.postures,m.combat,m.health]){
    for(const [code,file] of Object.entries(group.sheets)){
      const cell=layouts[code]?.cell ?? (group===m?m.directionalCell:m.cell);
      m.atlasRows[code]=dimensions[file][1]/cell;
    }
  }
  return r;
}
function playerInstructions(r,t){
  const {tier,levels,oblique,compactWounds,rage}=r.plan;
  const m=r.manifest.motion;
  const light=tier==="light";
  const lines=[
    r.poseMap.instructions,
    t("Check 7→0 and 15→8 as consecutive phases of two-step loops. Match hip and head height at the seam within 1 px without duplicating the first pose. Keep crouch depth, forward momentum and alternating grounded contacts across row boundaries. Use the slower stealth cadence.",
      "Revisa 7→0 y 15→8 como fases contiguas de ciclos de dos pasos. Iguala altura de cadera y cabeza en la unión a ±1 px sin duplicar la pose inicial. Conserva la profundidad del sigilo, el impulso y los apoyos alternos al cambiar de fila. Usa la cadencia más pausada del sigilo."),
    t("Match gait stride lengths in grid cells to motion.gait. Contact, loading, passing and knee lead alternate across eight frames. Keep a steady in-place pivot and natural counter-rotation. Use pose-to-pose changes, not stiff right-angle limbs. Check loop seams, flicker and jumps at one square.",
      "Usa motion.gait para la zancada en casillas. Alterna contacto, carga, paso y avance de rodilla en ocho cuadros. Pivote estable y contragiro natural. Evita articulaciones rígidas en ángulo recto. Revisa enlaces, destellos y saltos a una casilla."),
    t("Eight 7-column sheets of 256 px cells. Lock the camera on every turn. Pure E/W move horizontally. SE/SW turn pelvis, shoulders and feet 45 degrees from S. N/NE/NW show the back, nape, rear clothing and wing roots. Reproject anatomical sides and hidden joints. Match phases across headings: walk 0–7, crouch 8–15. Local phases 0 and 4 are left and right contact, 2 and 6 the opposite foot passing. Transfer weight with soft knees, small counter-swings and grounded soles. Use motion.gait distances per cycle. Keep directional idle 16 and crouched idle 20.",
      "Ocho hojas de 7 columnas de 256 px. Cámara fija en cada giro. E/O avanzan horizontalmente. SE/SO giran pelvis, hombros y pies 45 grados respecto al sur. N/NE/NO muestran espalda, nuca, reverso de ropa y raíces de alas. Reproyecta lados anatómicos y articulaciones ocultas. Sincroniza rumbos: marcha 0–7 y sigilo 8–15. Fases locales 0 y 4 de apoyo izquierdo y derecho, 2 y 6 de paso del otro pie. Transfiere peso con rodillas flexibles, balanceo corto y pies apoyados. Usa las distancias por ciclo de motion.gait. Reposo direccional 16 y agachado 20."),
    oblique?t("Leave 17–19 empty. All actions and conditions use the frontal view. Do not rotate the drawing.",
      "Deja 17–19 vacías. Acciones y estados usan vista frontal. No gires el dibujo."):
      t("Use 16–19 as four increasing breath levels on every heading. All combat faces south around the exact center pivot so the module can aim on the board. combat-strike rows: close strike, ranged release. Keep the camera vertical even for ground poses.",
        "Usa 16–19 como cuatro niveles crecientes de respiración por rumbo. Combate hacia el sur con pivote central exacto para apuntar en el tablero. Filas de combat-strike: golpe cercano y ataque a distancia. Cámara vertical incluso en el suelo."),
    healthInstructions(r,light),
    t("Keep exactly the original limbs throughout health[8–15] and [25–32]. Trace each wrist back to one shoulder, erase prior hand positions and preserve the original grip. Keep lighting and garment layers unchanged. Status cells are 320 px. stone uses three petrification stages. shock uses entry plus six fine lightning/vibration phases, leaving slot 7 empty.",
      "Respeta los miembros originales en health[8–15] y [25–32]. Sigue cada muñeca hasta un hombro, borra posiciones previas y conserva el agarre. Mantén luz y capas de ropa. Estados de 320 px. stone usa tres etapas de petrificación. shock usa entrada y seis fases de rayos finos y vibración, con celda 7 vacía."),
    t("Use manifest indices and frameDurationsMs. In four poses show preparation, action, follow-through, recovery to balance. Mime missing equipment. Use the existing body only for physical actions. Only use effects specifically called for. Never rotate the camera or add a facing sheet for combat.",
      "Respeta los índices y frameDurationsMs del manifiesto. En cuatro poses muestra preparación, acción, continuación y recuperación del equilibrio. Simula equipo ausente. Las acciones físicas se representan solo con el cuerpo. Efectos únicamente si se piden. No gires la cámara ni añadas hojas de rumbos al combate."),
    oblique?t("Melee rows: unarmed, swing, thrust. Ranged rows: draw, aim, throw.","Filas cuerpo a cuerpo: desarmado, barrido y estocada. A distancia: tensar, apuntar y lanzar."):"",
    light?t("One dodge row: guard with a backward diagonal step. The three dodge keys share it. For health, reuse 0 in 1–2 and 16 in 17–18 instead of drawing extra reactions.",
      "Una fila de esquiva: bloqueo con paso diagonal atrás. Las tres claves la comparten. En health copia 0 en 1–2 y 16 en 17–18 para ahorrar reacciones."):
      t("Dodge rows: backward diagonal guard, hop back and land, torso twist with a small retreat.","Filas de esquiva: bloqueo en diagonal atrás, salto atrás con aterrizaje y torsión con paso atrás."),
    r.noMagic?t("Draw only spell.webp as one generic casting pose.","Dibuja únicamente spell.webp como pose genérica de conjuro."):
      [t("Also supply spell.webp as a generic cast. Use gather, cast, peak, dissipate for every school.","Entrega también spell.webp como conjuro genérico. Cada escuela reúne, lanza, culmina y disipa."),r.brief.find(l=>/^(For magic,|Magia:)/.test(l))].join(" "),
    t("Derive the 512 px fallbacks from these cells: ","Deriva los respaldos de 512 px de estas celdas: ")+"standing=s[16], run=s[2], tired="+(compactWounds?"health[3]":"wound-s[0]")+", hurt=health[0], down=health[11], recover=health[15], condition=status-control[1]."
  ];
  if(!compactWounds)lines.push(t("wound-s: 8 columns of 256 px. Row 0 eight progressive wounded breathing levels, runtime plays 0→7→0, rows 1–4 escalating pain gestures matching health 4–7, row 5 three two-frame hits then 46–47 transition into injury. Maintain visible pain without a neutral flash.",
    "wound-s: 8 columnas de 256 px. Fila 0 ocho niveles progresivos de respiración herida, reproducción 0→7→0, filas 1–4 niveles de dolor según health 4–7, fila 5 tres impactos de dos cuadros y 46–47 transición a herida. Mantén el dolor visible sin destellos de reposo sano."));
  if(rage)lines.push(t("rage.webp: four columns of 256 px. Brace 0–3, tense breathing levels 4–7, release 8–11. Check 4→5→6→7→6→5 at 180 ms, entry and release at 110 ms. No glow.",
    "rage.webp: cuatro columnas de 256 px. Afianza 0–3, respiración tensa 4–7 y recuperación 8–11. Comprueba 4→5→6→7→6→5 a 180 ms, entrada y salida a 110 ms. Sin brillo."));
  if(r.plan.symmetric)lines.push(t(
    "Only if anatomy, markings, equipment, lighting and clothing are mirror-safe, draw S SE E NE N and derive W SW NW from E SE NE by horizontal reflection within each cell. Exchange local phases i and (i+4)%8 separately in walk and crouch. Keep idle indices. If uncertain draw all eight. Deliver every file.",
    "Solo con simetría de anatomía, marcas, equipo, luz y ropa dibuja S SE E NE N y refleja horizontalmente cada celda de E SE NE para O SO NO. Intercambia fases locales i y (i+4)%8 por separado en marcha y sigilo. Conserva índices de reposo. Ante dudas dibuja los ocho. Entrega todos los archivos."));
  if(oblique && r.plan.extras){
    const idle=m.neutralIdle;
    const gestures=idle.tracks?Object.values(idle.tracks).flat():idle.extraGestures;
    if(gestures.some(g=>g.id==="warmup"))lines.push(r.plan.optimized?t(
      "Warmup only: draw 9 progressive levels of a single small shoulder stretch, from exact directional neutral at local 0 through a very slight lift at 1 to peak at 8. Keep hands, garment length, feet, face and wing roots steady. Runtime reverses the track. Do not draw a second return.",
      "Solo calentamiento: 9 niveles progresivos de un estiramiento leve de hombros, desde el neutro direccional exacto en 0 con elevación mínima en 1 hasta el máximo en 8. Manos, largo de ropa, pies, cara y raíces de alas estables. El módulo invierte la pista. No dibujes otra vuelta."):t(
      "Warmup is ONE small shoulder stretch per indicated direction, never a pose collection. Within its 16 cells: 0 exact neutral, 1–3 ease into lift, 4–7 gently raise shoulders, 8 peak, 9–12 release, 13–14 settle close to neutral, 15 exact neutral. Hands stay in their original grip or rest position, feet planted. Keep hem length, wing roots, face, torso scale and lighting fixed. No head swings, hip grabs or crouching.",
      "Calentamiento: UN estiramiento corto de hombros por rumbo indicado. En sus 16 celdas: 0 neutro exacto, 1–3 inicio gradual, 4–7 elevación leve de hombros, 8 máximo, 9–12 soltar, 13–14 casi en reposo, 15 neutro exacto. Manos en su agarre o descanso original y pies apoyados. Conserva largo de ropa, raíces de alas, rostro, escala del torso y luz. Sin cabeceos, manos a la cadera ni agacharse."));
    if(gestures.length)lines.push(t(
      "Use s[16] or n[16] as the exact idle anchor, never walking cell 0. For each full forward gesture ease through tiny changes at 0→1 and penultimate→last (14→15 for 16 cells). Keep boots, skirt length, cape and tails consistent. Inspect each extra gesture in manifest playback order at its actual timing, including row crossings and both seams to idle. Track both wrists, head, hips and hem. Reject alternating unrelated poses, hand teleports, silhouette pops or sudden changes of clothing. Correct faulty in-betweens locally without retiming, blending or changing approved frames.",
      "Usa s[16] o n[16] de ancla neutra exacta, nunca la celda 0 de caminata. En cada gesto completo haz cambios mínimos en 0→1 y penúltimo→último (14→15 para 16 celdas). Conserva botas, largo de falda, capa y colas. Revisa cada gesto extra en el orden y tiempo del manifiesto, incluidos cambios de fila y ambas uniones con reposo. Sigue muñecas, cabeza, cadera y bajo de la ropa. Rechaza poses inconexas alternadas, manos que saltan, cambios bruscos de silueta o vestuario. Corrige solo los intermedios defectuosos sin alterar tiempos, mezclar cuadros ni cambiar los aprobados."));
  }
  if(r.plan.optimized){
    lines.push(t(
      "idle-live-s/n use 256 px cells. Begin with motion.neutralIdle.levels progressive breaths from neutral to peak. Then follow tracks by direction, start and count. Copy directional cell 16 to each track start. reverse=true goes to peak only, runtime returns. Otherwise draw the full action ending at that same neutral. Blink open, half, closed, half, open (20/35/65/45/35 ms). Glance back with shoulders. Shift weight and settle shoulders subtly. For listed extras stretch gently, tap a foot, scratch naturally or check actual clothes with a free hand. Set outfitType if present to armor, skirt-tabard or clothing. No body warping or blended frames.",
      "idle-live-s/n usan celdas de 256 px. Empieza con motion.neutralIdle.levels respiraciones progresivas hasta el máximo. Sigue tracks por rumbo, start y count. Copia la celda direccional 16 al inicio de cada gesto. reverse=true llega hasta el máximo, el módulo regresa. En los demás termina en el mismo neutro. Pestañeo abierto, medio, cerrado, medio, abierto (20/35/65/45/35 ms). Mirada atrás con hombros. Cambia apoyo y relaja hombros sutilmente. Solo para extras listados estira, golpea con un pie, rasca o revisa ropa real con mano libre. Si existe outfitType usa armor, skirt-tabard o clothing. Sin deformar ni mezclar cuadros."));
  }else if(oblique){
    const starts=[0,levels,2*levels,3*levels].join(", ");
    const idle=m.neutralIdle;
    lines.push(t("idle-live-s/n: use the live-s/n layout column counts, 256 px cells. Four progressive blocks of "+levels+" levels starting at "+starts+". Copy directional cell 16 verbatim to each start. Blocks: breathing, blink near the peak (rear: glance back with a small coordinated shoulder and neck turn), weight shift, shoulder settling. All four play forward and backward. Keep adjacent poses close and both heels registered.",
      "idle-live-s/n: usa las columnas de live-s/n y celdas de 256 px. Cuatro bloques progresivos de "+levels+" niveles desde "+starts+". Copia exactamente la celda direccional 16 al inicio de cada bloque. Respiración, pestañeo cerca del máximo (de espalda mirada atrás coordinando cuello y hombros), cambio de peso y ajuste de hombro. Los cuatro van y vuelven. Mantén poses contiguas próximas y talones alineados."));
    if(idle.extraGestures.length)lines.push(t("For each listed extraGestures entry only, use start/count/directions for a complete forward clip. First and last match neutral exactly. Impatient foot tap with weight on the other leg.",
      "Solo para las entradas de extraGestures usa start/count/directions como secuencia completa de ida. Primera y última idénticas al reposo. Impaciencia con golpeteo de un pie y apoyo en el otro."));
    if(idle.outfitType)lines.push(t("Set motion.neutralIdle.outfitType from the image to skirt-tabard, armor or clothing. Warm up with a slight stretch. Front only: adjust the actual garment and scratch the head naturally, respecting occupied hands.",
      "Resuelve motion.neutralIdle.outfitType según la imagen como skirt-tabard, armor o clothing. Calienta con un leve estiramiento. Solo de frente ajusta la prenda real y ráscate la cabeza respetando manos ocupadas."));
  }
  return lines.filter(Boolean);
}

function healthInstructions(r,light){
  const text=r.brief.find(line=>line.includes("health.webp")).replace("boots and staff","boots and existing gear").replace("botas y bastón","botas y equipo existente");
  if(!light)return text;
  return text.replace(/0–2 [^;]+;/,r.language==="en"?"0–2 repeat one recoil;":"0–2 repiten un retroceso;");
}

function animalMotion(r,t){
  const wings=r.bodyType.startsWith("winged");
  return [
    t("Draw only the uploaded creature. L/R are anatomical sides. Coordinates are normalized from the top left. Reproject marked joints to the chosen camera. Locate unplaced points on the source. Preserve occlusion, limb lengths, markings, materials, lighting and the exact count of limbs. Do not add humanoid anatomy or equipment. A thin outline follows each local color in a darker shade. Maintain one stable silhouette without morphing or ghost outlines.",
      "Dibuja solo la criatura subida. L/R son lados anatómicos. Coordenadas normalizadas desde arriba a la izquierda. Reproyecta los nodos a la cámara elegida. Localiza puntos pendientes en la referencia. Conserva oclusión, longitud y cantidad exacta de miembros, marcas, materiales y luz. No añadas anatomía humana ni equipo. Contorno fino de tono local oscurecido. Silueta estable sin deformación ni rastros."),
    r.bodyType==="winged-two"?t("Two hind legs and two wings as forelimbs. No extra front legs. Keep both hind contacts grounded. Brace, extend neck or beak in a short strike, follow through and settle. Balance through the hips.",
      "Dos patas traseras y dos alas como extremidades anteriores. Sin patas delanteras adicionales. Conserva ambos apoyos traseros. Afianza la cadera, extiende cuello o pico en un ataque corto, acompaña y vuelve al equilibrio."):
      t("Exactly four legs. Track shoulder → elbow → carpus → forefoot and hip → stifle → hock → hind foot on each side. Preserve paws, hooves or claws from the art. For the attack, compress over the hindquarters, push into a short forward head or muzzle strike, transfer weight to the forelegs and settle within the same square.",
        "Exactamente cuatro patas. Sigue hombro → codo → carpo → apoyo delantero y cadera → rodilla → corvejón → apoyo trasero por lado. Conserva patas, pezuñas o garras originales. Para atacar carga los cuartos traseros, impulsa cabeza u hocico al frente, pasa el peso a las patas delanteras y vuelve al equilibrio dentro de la casilla."),
    wings?t("One pair of wings. Track root, bend and tip independently on both sides. Preserve the real attachment and front/back overlap. Fold slightly on recovery. Wing tips trail the body without changing span or clipping.",
      "Un par de alas. Sigue raíz, pliegue y punta por lado. Respeta inserción y solapamiento de frente y espalda. Recoge ligeramente al recuperar. Retrasa las puntas sin cambiar la envergadura ni recortarlas."):t("No wings.","Sin alas."),
    r.hasTail?t("Only if visible or confirmed, keep the original tail attached to the pelvis and let its tip follow with a slight delay.","Solo si es visible o está confirmada, mantén la cola original unida a la pelvis con leve retraso de la punta."):t("No tail.","Sin cola."),
    t("Breathing lifts the rib cage subtly with a tiny neck response. Keep skull and limbs rigid in volume. Show fear by recoiling, restraint by bracing, sleep by folding the legs and incapacitation by settling on the side. Preserve species-specific articulation and visible contacts during recovery.",
      "La respiración eleva levemente el tórax y acompaña con el cuello. Mantén el volumen de cráneo y extremidades. Miedo con retroceso, restricción con resistencia, sueño recogiendo las patas e incapacidad apoyándose de lado. Respeta articulaciones y apoyos propios de la especie durante la recuperación.")
  ].join(" ");
}
// Count actual packed slots including unused cells and the single-frame fallbacks.
const counts=new Map();
function workload(plan){
  if(plan.npc)return 1+plan.levels+(plan.advanced?6:4)+(plan.optimized?30:54);
  const key=JSON.stringify(plan);
  if(!counts.has(key)){
    const r=makeRequest({...plan,id:"preview",name:"Preview",points:{},format:plan.oblique?"oblique":"vtt"});
    const m=r.manifest.motion;
    const sizes=new Map();
    for(const group of [m,m.postures,m.combat,m.health]){
      for(const [code,file] of Object.entries(group.sheets)){
        sizes.set(file,m.special.layouts[code]?.cell ?? (group===m?m.directionalCell:m.cell));
      }
    }
    let cells=0;
    for(const [file,[width,height]] of Object.entries(r.dimensions))cells+=width*height/(sizes.get(file)??512)**2;
    counts.set(key,cells);
  }
  return counts.get(key);
}