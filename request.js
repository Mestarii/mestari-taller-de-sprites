const beats={melee:[110,70,120,110],ranged:[130,75,95,110],magic:[140,120,190,150],dodge:[85,75,125,125,110]};
const MODULE_VERSION = "1.0.0";
const PACK_ID=/^[a-z0-9_]{1,80}$/;
const BRIEF_ES=[
  "Estados: cada fila ordinaria usa tres claves (entrada/recuperación, pose sostenida, microvariación). Mantén la postura mientras esté marcada; recuperación desde el último apoyo. Petrificación progresiva en tres claves hasta piedra; parálisis con seis fases de vibración y electricidad fina tras una entrada. Agarre, restricción y miedo legibles a escala de tablero. Conserva las filas de condiciones. Dibuja health.webp en 6 × 6 celdas de 256 px, numeradas desde cero en orden de lectura. 0–2 son impactos distintos (hombro, abdomen y cabeza); 3 es la postura herida en reposo. 4–7 son sujetarse el brazo, limpiarse la cara, protegerse las costillas y apoyarse en el muslo. 8–11 van de las rodillas que ceden hasta caer boca arriba, ojos cerrados y rasguños leves en la cara. 12–13 muestran una inhalación y un temblor en esa misma postura. 14–15 se incorpora sobre un codo y luego sobre una rodilla. 16–18 son intermedios de impacto; 19, una inhalación herida; 20–23 preparan los gestos 4–7. En 24, 33 y 34 dibuja tres niveles intermedios de respiración entre 3 y 19; alinea cara, manos, botas y equipo existente con la misma pose de reposo. En 25–32 coloca la secuencia 8–15 espejada. Deja vacías las demás celdas. Conserva apoyos y ancla. Adapta las poses a la anatomía y al equipo de la imagen subida. Con vida por debajo del 50 %, el token quieto respira con dolor y varía el gesto cada 4–12 s. A cero PG o con dead activo permanece boca arriba con temblor y respiraciones lentas. La recuperación parte del suelo y termina en el reposo correspondiente a los PG actuales.",
  "Magia: una fila por escuela siguiendo el manifiesto. Abjuración (abj), conjuración (con), adivinación (div), encantamiento (enc), evocación (evo), ilusión (ill), nigromancia (nec), transmutación (trs). Diferencia color y gesto, y da lectura a descarga, protección, enfoque, cono, proyectil, curación e invocación dentro de su escuela. Mantén la cadencia para trucos y espacios de conjuro. Ataques y esquivas se reproducen al resolver la tirada; con Midi-QOL al finalizar el flujo.",
];
const BRIEF_EN=[
  "For ordinary conditions use three keys per row: entry/recovery, held pose and subtle variation. Sustain the pose while the condition is active and recover from the last support point. Petrification goes fully to stone in three keys. Paralysis starts with an entry and uses six phases of vibration and fine lightning. Make grappling, restraint and fear readable on the board. Keep the existing condition rows. Draw health.webp as a 6 × 6 atlas of 256 px cells, numbered left to right from zero. 0–2 are distinct hit reactions (shoulder recoil, abdominal flinch, head recoil); 3 is the wounded resting pose. 4–7 are guarding the upper arm, wiping the cheek, holding the ribs and bracing one hand against a thigh. 8–11 progress from buckling knees through a backward fall to lying face up, eyes closed, with subtle scratches on the face. 12–13 show inhalation and a slight tremor in that same grounded pose. 14–15 rise via elbow support and a supported kneel. 16–18 are intermediate hit poses, 19 is a wounded inhalation, and 20–23 lead into gestures 4–7. Cells 24, 33 and 34 are three intermediate breath levels between 3 and 19; keep face, hands, boots and existing gear registered to the same resting body. Place the mirrored ground sequence from 8–15 in cells 25–32. Leave the remaining cells clear. Keep the feet and floor anchor stable. Draw these poses around the uploaded character’s anatomy and equipment. While alive below half HP the resting token breathes through pain and varies its gesture every 4–12 seconds. At zero HP or with dead active the supine pose loops with slow breaths and trembling. Recovery starts there and ends in the appropriate living pose.",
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
  motion.gait={strideCells:format==="vtt"?1.05:1.15,stealthCells:0.85};
  motion.rageMode="pingpong";
  Object.assign(motion.neutralIdle,{
    profile:"gentle-v2",levels:32,breathMaxLevel:31,outfitType:"inspect-reference",
    extraGestures:[
      {id:"tactical-scan",directions:["s","n"],start:128,count:16,frameMs:105},
      {id:"check-outfit",directions:["s"],start:144,count:16,frameMs:120,outfitTypes:["skirt-tabard","armor","clothing"]},
      {id:"scratch",directions:["s"],start:160,count:16,frameMs:105},
      {id:"impatient",directions:["s"],start:176,count:16,frameMs:120}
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
      clip.frameDurationsMs=key.startsWith("dodge")?[75,85,135,125,110]:
        clip.sheet.startsWith("magic")?[150,140,160,200]:[105,70,115,130];
  }
  if(format==="vtt"){
    manifest.anchor={x:0.5,y:0.5};
    motion.actionFacing="overhead-south";
    motion.neutralIdle={orientations:{},directionalBreathing:true};
    motion.gestures=[];
    motion.walkCycleMs=488;
    motion.special.crouchCycleMs=825;
    for(const key of ["live-s","live-n"]){
      const sheets=motion.postures.sheets;
      delete dimensions[sheets[key]];delete sheets[key];delete motion.special.layouts[key];
    }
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
  }else{
    manifest.anchor={x:0.5,y:0.90};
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
      instructions:format==="vtt"
        ? choose("Source torso view: "+sourceView+(automatic && hint!=="inspect"?" (tentative landmark estimate; verify on the illustration)":"")+". Reproject the reference character from its source illustration into a classic Foundry VTT DIRECTLY OVERHEAD (bird's-eye top-down) token camera looking straight down from above the crown of the head. NEVER tilt the camera into an oblique, isometric, or standing 3/4 view on any heading (especially N). Keep the crown of the head and shoulders centered on (0.5, 0.5) at full 1-square token scale (head/shoulders spanning roughly 45–55% of cell width). On S (facing down/6 o'clock), the crown sits in upper-center above the shoulders while arms, held gear and stepping feet project downward toward 6 o'clock—NEVER draw S upside-down with the head at the bottom edge. On N (facing up/12 o'clock), keep the exact same overhead camera height and token diameter showing the crown and upper back facing 12 o'clock—NEVER stand the figure upright. Rotate the same top-down silhouette cleanly in 45-degree headings (S 6 o'clock, SE, E 3 o'clock, NE, N 12 o'clock, NW, W 9 o'clock, SW) around (0.5, 0.5). For winged or cloaked characters, keep wings and capes semi-folded and tucked compactly behind the shoulders so the torso and head keep full standard token scale—NEVER spread huge wings that force the body to shrink. Preserve anatomical L/R sides, source limb count, hidden joints, grip, costume materials and wing attachments in every heading. Draw one continuous outline per visible limb and redraw any duplicate hands or limbs before delivery.",
          "Vista del torso original: "+({front:"frontal","front-quarter":"tres cuartos frontal","rear-quarter":"tres cuartos trasero",back:"trasera",side:"perfil",inspect:"determinar en la imagen"}[sourceView])+(automatic && hint!=="inspect"?" (estimación por nodos; confirmar en la ilustración)":"")+". Reproyecta el personaje de referencia desde su ilustración original a una cámara clásica top-down CENITAL de Foundry VTT (vista de pájaro desde arriba de la coronilla). NUNCA inclines la cámara a un ángulo oblicuo, isométrico ni tres cuartos de pie en ningún rumbo (especialmente en N). Mantén la coronilla y los hombros centrados en (0.5, 0.5) a escala completa de token de 1 casilla (cabeza/hombros ocupando ~45–55% del ancho de celda). En S (mirando abajo/6 en punto), la coronilla queda en el centro superior sobre los hombros mientras brazos, equipo y pies al caminar proyectan hacia abajo (6 en punto)—NUNCA dibujes S boca abajo con la cabeza en el borde inferior. En N (mirando arriba/12 en punto), mantén exactamente la misma altura cenital y diámetro de token mostrando coronilla y espalda alta hacia las 12—NUNCA pongas el personaje de pie. Gira la misma silueta cenital en rumbos de 45 grados (S 6, SE, E 3, NE, N 12, NO, O 9, SO) alrededor de (0.5, 0.5). En personajes con alas o capa, mantén alas y capas semi-plegadas y recogidas de forma compacta detrás de los hombros para que torso y cabeza conserven la escala estándar de token—NUNCA abras alas enormes que encojan el cuerpo. Conserva lados anatómicos L/R, cantidad de extremidades, oclusiones, agarre, materiales y anclajes de alas en cada rumbo. Dibuja un contorno continuo por extremidad visible y redibuja cualquier mano o extremidad duplicada antes de entregar.")
        : choose("Source torso view: "+sourceView+(automatic && hint!=="inspect"?" (tentative landmark estimate; verify on the illustration)":"")+". Inspect the chest or shoulder blades independently of gaze. For N, NE and NW draw the pelvis and rib cage facing away, with the nape, shoulder blades and rear of the clothing visible. Project shoulders and hips before drawing limbs. For straight north with an untwisted torso the anatomical right shoulder is on screen right; for south it is on screen left. On diagonals foreshorten the far arm. Only expose the part of a hand visible from the camera. For a glance over the shoulder, rotate the neck moderately and let the shoulders and upper torso follow gently, while the hips and planted feet remain facing away. Check each rear pose against its neighbors and redraw any reversed torso or disconnected hand. Read each chain using the matching keys in anatomy. Project the joints for each new facing; original coordinates describe the source view. In every frame trace visible hands through wrists and elbows to shoulders, and feet through ankles and knees to hips. Preserve the source limb count, hidden joints, grip and foot contacts. Draw one continuous outline per visible limb. When a hand crosses the torso, remove its previous outline from the intermediate poses. Check neighboring frames, the loop seam and the transition into and out of wounded rest at one grid square, facing south and north. Redraw duplicate hands or limbs before delivery.",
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
  const att=map.attachments??{};
  if(Object.keys(att).length)notes.attachments=att;
  let compNote="";
  if(att.companionAnchor || att.companionHead){
    const mode=att.companionAnchor?.mode||att.companionHead?.mode||"perched";
    const label=att.companionAnchor?.item||att.companionHead?.item||"companion";
    notes.companion={mode,label,...(att.companionAnchor?{anchor:att.companionAnchor}:{}),...(att.companionHead?{head:att.companionHead}:{})};
    if(mode==="hovering"){
      compNote=r.language==="en"
        ? " Companion ("+label+", hovering): keep the exact creature, size and colors from the artwork flying beside the character without turning it into a separate token or drifting past the 8 px cell margin. Animate subtle hover bobbing and wing flutter in idle, slight trail/lag during walk, alert lean on attack/cast, and settle lower/closer when wounded or downed."
        : " Acompañante ("+label+", flotando): conserva exactamente la criatura, tamaño y colores de la imagen flotando junto al personaje sin convertirlo en un segundo token ni salirse del margen de 8 px. Anima un vaivén suave y aleteo leve en reposo, ligero retraso al caminar, reacción de alerta al atacar o lanzar hechizos, y una pose más baja y cercana al estar herido o caído.";
    }else{
      compNote=r.language==="en"
        ? " Companion ("+label+", perched): this is a living creature, NOT a frozen garment or brooch. Keep its exact species, size, colors and perch anchor from the artwork (never duplicate it or float it off). Give it restrained, natural life only: gentle breathing, occasional curious head turn/tilt and tiny feather/tail/ear settle in idle; subtle inertial bobbing matching the character's steps while walking/stealthing; alert crouch or brief partial wing/feather ruffle on attack or cast; tucked protectively closer when wounded or downed (never floating in midair); small head lift or brief wing flare on victory."
        : " Acompañante ("+label+", posado): es una criatura viva, NO una prenda ni un broche fijo. Conserva exactamente su especie, tamaño, colores y punto de apoyo de la imagen (nunca lo dupliques ni lo dejes flotando). Dale vida sutil y adecuada: respiración leve, giros/inclinaciones curiosas de cabeza y pequeño ajuste de plumas/cola/orejas en reposo; ligero rebote por inercia acompañando el paso al caminar o en sigilo; postura alerta o breve erizado/despliegue parcial de alas al atacar o lanzar hechizos; encogido de forma protectora junto al cuerpo al estar herido o caído (nunca flotando en el aire); leve alzada de cabeza o apertura breve de alas en victoria.";
    }
  }
  return {instructions:(r.language==="en"?"Source-view depth notes. L/R denote anatomical sides. Coordinates are normalized to the source image. Grip and item tip on the same side belong to that hand. A hidden anchor has no observed position. Reproject attachment points and reassess overlap at each new facing; retain the side and identity of every item.":"Profundidad en la vista de origen. L/R son izquierda/derecha anatómicas. Las coordenadas están normalizadas a la imagen. El agarre y la punta del mismo lado pertenecen a esa mano. Un anclaje oculto carece de posición observada. Vuelve a proyectar los anclajes y determina qué queda delante en cada dirección; conserva el lado y la identidad de cada objeto.")+compNote,...notes};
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
  const registration=t(
    "Before inserting identical neutral anchors, calibrate EVERY source batch separately against "+referenceCell+". Reuse the corresponding neutral as a scale witness per batch, outside the final inventory. Measure "+(oblique&&!animal?"upright crown-to-planted-sole height":"the projected torso length and width in the fixed view")+" excluding accessories. Match that neutral in target pixels, multiplied by target cell size / 256. Use one uniform scale per source batch across its poses. Never apply one blind factor across different source grids or fit each frame by silhouette. Preserve real foreshortening, crouches and falls.",
    "Antes de copiar anclas idénticas, calibra CADA lote fuente por separado contra "+referenceCell+". Reutiliza el neutro correspondiente como patrón de escala por lote sin añadir archivos finales. Mide "+(oblique&&!animal?"la altura erguida de coronilla a suela apoyada":"el largo y ancho proyectados del torso en la vista fija")+" sin accesorios. Iguala el neutro en píxeles multiplicando por el lado de celda de destino / 256. Usa una sola escala uniforme dentro de cada lote. Nunca apliques un factor común a rejillas fuente distintas ni ajustes cada pose por silueta. Respeta escorzos, flexiones y caídas.")
    +" "+t(
      "For stationary breathing lock "+(oblique?"the planted soles or paws and stable lower-body core":"the projected pelvic pivot and stable torso core")+" to the matching neutral by masked correlation and translation only. Exclude wings, tails, loose hems, hair, props, smoke and effects. Never center on the outer bounding box. Keep the same grounded artwork wherever still. Move only breathing anatomy and intentional secondary details. In steps or weight shifts track only the actual support through its contact phase.",
      "En respiración fija "+(oblique?"las suelas o patas apoyadas y el núcleo estable de la parte inferior":"el pivote pélvico proyectado y el núcleo estable del torso")+" al neutro correspondiente mediante correlación con máscara y solo traslación. Excluye alas, cola, bajos sueltos, pelo, objetos, humo y efectos. Nunca centres por el rectángulo exterior. Conserva el dibujo de los apoyos inmóviles. Mueve solo lo que respira y los detalles secundarios intencionales. En pasos y cambios de peso sigue solo el apoyo real durante el contacto.");
  const assembly=t(
    "Treat sheet dimensions as final packing targets. Pass the uploaded character reference to EVERY generation batch, plus the finished directional neutral when useful. Lock identity, costume, lighting, scale and selected camera. Draw manageable native transparent RGBA strips or grids. When resizing use Pillow convert('RGBa'), resize with LANCZOS, then convert('RGBA'). Register all cells on a common canvas with fixed scale, never trim or fit each cell independently. Keep a generous 6–8% alpha-0 safety margin (minimum 8 px clear on left, right, top and bottom edges of every 256 px cell) so limbs, capes, spells and jumps never clip against cell borders. Paste RGBA bytes with sheet.paste(cell, (x, y)) without a mask. Derive each specified 512 px fallback from its approved source cell using the same resampler. Encode WebP with lossless=True, exact=True, method=6, quality=100. Keep all validated sheets for the single final ZIP.",
    "Las dimensiones son las medidas finales de montaje. Adjunta la ilustración original a CADA lote y, cuando ayude, el reposo direccional terminado. Fija identidad, ropa, luz, escala y cámara. Dibuja tiras o cuadrículas manejables en RGBA transparente nativo. Al escalar con Pillow usa convert('RGBa'), resize con LANCZOS y después convert('RGBA'). Registra todas las celdas en un lienzo común a escala fija, sin recortar ni ajustar cada pose por separado. Conserva un margen de seguridad amplio de 6–8% con alfa 0 (mínimo 8 px libres en los bordes izquierdo, derecho, superior e inferior de cada celda de 256 px) para que extremidades, capas, hechizos y saltos nunca se corten. Copia los bytes RGBA con sheet.paste(cell, (x, y)) sin máscara. Deriva cada respaldo de 512 px de la celda aprobada con el mismo remuestreo. Codifica WebP con lossless=True, exact=True, method=6, quality=100 y conserva las hojas validadas hasta montar el ZIP único.")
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
    imageWorkflow:instructions,assembly:assembly+" "+registration,
    production:[
      alphaRule,
      animal?animalMotion(r,t):t("Use only the uploaded character. Interpret normalized landmarks from top left, with anatomical L/R. Trace each hand to its wrist, elbow and shoulder, and each foot to the hip. Respect occluded joints and grips. Preserve proportions, face, hair, materials, costume layers, wings, original lighting and colors. No extra limbs, props, weapons, glow or scenery. Use a fine outline darkened locally from each material. Draw real intermediate poses, never morph, scale or blend the body.",
        "Usa solo el personaje subido. Lee los nodos normalizados desde la esquina superior izquierda, con lados anatómicos. Sigue cada mano hasta muñeca, codo y hombro, y cada pie hasta la cadera. Respeta las articulaciones ocultas y los agarres. Conserva proporciones, rostro, pelo, materiales, capas de ropa, alas, luz y colores. Sin miembros, accesorios, armas, brillos ni escenarios añadidos. Contorno fino del tono de cada material oscurecido. Dibuja poses intermedias reales sin deformar, escalar ni fundir el cuerpo."),
      oblique?t("Painted fantasy miniature. Lock the camera 50–55 degrees above the ground on a square, axis-aligned map in every pose for crisp tabletop depth. Show crown and upper shoulders, readable face and natural foreshortening with full-sized legs. Center pelvis and foot contacts horizontally. Keep upright standing height at 72–76% of cell height with planted soles on a fixed y = 0.88–0.90 baseline, leaving 18–20% top headroom for jumps, raised arms and victory poses without ever clipping cell edges. Leave clean alpha-0 beneath the soles with NO baked ground shadow (Foundry renders the tabletop contact shadow dynamically).",
        "Miniatura fantástica pictórica. Fija la cámara a 50–55 grados sobre el suelo del mapa cuadriculado sin girar los ejes para conservar profundidad táctica. Muestra coronilla, hombros superiores y rostro legible con escorzo natural y piernas proporcionadas. Centra horizontalmente pelvis y apoyos. Mantén la altura erguida entre 72–76% de la celda con las suelas apoyadas en una línea fija y = 0.88–0.90, dejando 18–20% de aire superior para saltos, brazos en alto y poses de victoria sin recortar bordes. Deja alfa-0 limpio bajo las suelas SIN sombra pintada en el suelo (Foundry dibuja la sombra de contacto dinámicamente)."):
        t("Painted fantasy top-down VTT token viewed strictly from directly above (classic bird's-eye overhead VTT token camera). Look straight down at the crown of the head, top of shoulders, arms, gear, compact semi-folded wings/cloaks behind the shoulders, and stepping feet beneath—NEVER an oblique, isometric, or standing 3/4 miniature angle, and NEVER draw S upside-down. Keep the head/shoulders centered on (0.5, 0.5) at consistent full 1-square token diameter across all 8 directions, with crisp painted 3D top-down shading and NO baked ground shadow.",
          "Token fantástico pictórico top-down VTT visto estrictamente desde arriba (cámara cenital clásica de token VTT a vista de pájaro). Mira hacia abajo sobre la coronilla, parte superior de hombros, brazos, equipo, alas/capas semi-plegadas de forma compacta detrás de los hombros y pies que asoman al caminar—NUNCA una vista oblicua, isométrica ni miniatura de pie en tres cuartos, y NUNCA dibujes S boca abajo. Mantén cabeza/hombros centrados en (0.5, 0.5) con diámetro consistente de token de 1 casilla en los 8 rumbos, con sombreado pictórico 3D cenital nítido y SIN sombra pintada en el suelo."),
      t("Read cells from zero, left to right then down. Follow the exact rows in conditionRows. Each row is entry, sustained pose, tiny variation—keep identical weapon grip, body scale and center anchor across all three cells so transitions feel like continuous living motion, NEVER unrelated jump-cuts. Recover via entry. For grappled and restrained mime resistance with the original body alone, without ropes, chains, nets, another figure or extra hands (JB2A handles external restraints). Subtle body-hugging effects are allowed ONLY for the approved specials: paralyzed/shock (fine electric sparks) and petrified/stone (progressive carved stone texture applied strictly to the character silhouette itself with pure alpha-0 background outside the body—NEVER add a gray fog, circular glow, pedestal, or misty halo around the token). Do NOT add extra floating icons, sparkles or unapproved elements to other conditions. Keep the body visible even when hiding.",
        "Numera desde cero por filas de izquierda a derecha. Usa las filas exactas de conditionRows. En cada fila dibuja entrada, postura sostenida y variación mínima—mantén exactamente el mismo agarre de arma, escala y centro en las tres celdas para que se vea movimiento vivo y continuo, NUNCA saltos bruscos ni cortes entre dibujos distintos. Recupera pasando por la entrada. En grappled y restrained simula resistencia solo con el cuerpo, sin cuerdas, cadenas, redes, otras figuras ni manos añadidas (JB2A añade esos elementos). Solo se permiten micro-efectos pegados al cuerpo en los especiales aprobados: paralyzed/shock (chispas eléctricas finas) y petrified/stone (textura de piedra tallada aplicada estrictamente sobre la silueta del personaje con fondo alfa 0 puro fuera del cuerpo—NUNCA añadas niebla gris, halo circular, resplandor ni pedestal alrededor del token). NO añadas iconos flotantes, destellos ni elementos extra a los demás estados. Mantén el cuerpo visible incluso en sigilo."),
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
    finalVerification:t("Check decoded breathing frames in both playback directions, including the first neighbor of each anchor and every batch seam. Target zero drift of fixed supports. Flag more than 1 px at 256 px, abrupt reversals, scale jumps or texture flicker. Correct the affected batch before packing. Compare decoded RGBA bytes with each packed original. Check unexplained duplicate frames, registration jumps and limb width changes, preserving intentional copies. Reopen the ZIP. Verify the exact inventory, manifest, paths, dimensions, visible body in every used cell, zero alpha in unused cells and zero edge clipping (at least 8 px alpha-0 clearance on all four sides of every 256 px cell). Inspect enclosed hair and clothing gaps over teal and charcoal. Check pose continuity, limb count, scale and lighting at board size across each loop and transition. Repair failures internally. Report checks actually performed.",
      "Revisa los cuadros decodificados de respiración en ida y vuelta, incluidos el vecino de cada ancla y las uniones entre lotes. Busca deriva cero en apoyos fijos. Marca desplazamientos de más de 1 px a 256 px, inversiones bruscas, saltos de escala o parpadeo de texturas. Corrige el lote afectado antes de empaquetar. Compara los bytes RGBA decodificados con el original montado. Revisa duplicados imprevistos, saltos de posición y cambios de grosor sin alterar las copias intencionales. Vuelve a abrir el ZIP. Comprueba inventario exacto, manifiesto, rutas, dimensiones, cuerpo visible en cada celda usada, alfa cero en las sobrantes y cero recortes de borde (mínimo 8 px de alfa 0 en los cuatro lados de cada celda de 256 px). Revisa huecos internos de pelo y ropa sobre turquesa y carbón. Verifica continuidad, miembros, escala y luz a tamaño de tablero en cada ciclo y transición. Corrige errores internamente. Indica comprobaciones realmente realizadas.")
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
    victoryPose:!npc,
    noMagic:npc||(input.noMagic??tier!=="complete"),
    compactWounds:npc||(input.compactWounds??tier!=="complete"),
    extras:!npc&&oblique&&(input.extras??tier!=="light")};
}
function sheetCount(p){
  return p.npc?(p.optimized?4:9):27+(p.oblique?2:0)+Number(!p.compactWounds)+Number(p.rage)+Number(!!p.victoryPose)+(p.noMagic?0:2)+Number(p.oblique);
}
function makeRequest(input){
  const plan=packageOptions(input,input.format);
  const bodyType=plan.npc && ["quadruped","winged-two","winged-four"].includes(input.bodyType)?input.bodyType:"humanoid";
  const r=baseRequest({...input,bodyType,noMagic:plan.noMagic});
  r.bodyType=bodyType;
  r.hasTail=input.hasTail!==false;
  r.plan=plan;
  const {npc,oblique,tier,levels,rage,victoryPose,extras,compactWounds}=plan;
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
  if(victoryPose){
    m.postures.sheets.victory="victory.webp";
    layouts.victory={columns:4,cell:256};
    m.victory={file:"victory.webp",cell:256,columns:4,frames:[0,1,2,3,2,3],fps:6,loop:true};
    dimensions["victory.webp"]=[1024,256];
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
        for(const g of options)if(g.directions.includes(dir))add(g.id,g.id==="impatient"?12:16,g.id==="impatient"?1260:16*g.frameMs);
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
  const {tier,levels,oblique,compactWounds,rage,victoryPose}=r.plan;
  const m=r.manifest.motion;
  const light=tier==="light";
  const lines=[
    r.poseMap.instructions,
    t("Match gait stride lengths in grid cells to motion.gait. Contact, loading, passing and knee lead alternate across eight frames. Keep a steady in-place pivot and natural counter-rotation. Use pose-to-pose changes, not stiff right-angle limbs. Check loop seams, flicker and jumps at one square.",
      "Usa motion.gait para la zancada en casillas. Alterna contacto, carga, paso y avance de rodilla en ocho cuadros. Pivote estable y contragiro natural. Evita articulaciones rígidas en ángulo recto. Revisa enlaces, destellos y saltos a una casilla."),
    oblique
      ? t("Eight 7-column sheets of 256 px cells. Lock the camera on every turn. Pure E/W move horizontally. SE/SW turn pelvis, shoulders and feet 45 degrees from S. N/NE/NW show the back, nape, rear clothing and wing roots. Reproject anatomical sides and hidden joints. Match phases across headings: walk 0–7, crouch 8–15. Local phases 0 and 4 are left and right contact, 2 and 6 the opposite foot passing. Transfer weight with soft knees, small counter-swings and grounded soles. Use motion.gait distances per cycle. Keep directional idle 16 and crouched idle 20.",
        "Ocho hojas de 7 columnas de 256 px. Cámara fija en cada giro. E/O avanzan horizontalmente. SE/SO giran pelvis, hombros y pies 45 grados respecto al sur. N/NE/NO muestran espalda, nuca, reverso de ropa y raíces de alas. Reproyecta lados anatómicos y articulaciones ocultas. Sincroniza rumbos: marcha 0–7 y sigilo 8–15. Fases locales 0 y 4 de apoyo izquierdo y derecho, 2 y 6 de paso del otro pie. Transfiere peso con rodillas flexibles, balanceo corto y pies apoyados. Usa las distancias por ciclo de motion.gait. Reposo direccional 16 y agachado 20.")
      : t("Eight 7-column, 3-row sheets (1792×768) of 256 px cells, ALL strictly overhead top-down at the exact same camera altitude and token diameter. Lock the overhead camera on every turn: S faces down (6 o'clock, crown in upper-center with arms/stride projecting down—NEVER upside-down), SE down-right, E right (3 o'clock), NE up-right, N up (12 o'clock, same overhead height showing crown and upper back—NEVER standing upright), NW up-left, W left (9 o'clock), SW down-left. Keep wings or capes semi-folded and compact behind the shoulders so the body maintains full standard 1-square token scale in every heading. Match phases across headings: walk 0–7, crouch/stealth 8–15. Local phases 0 and 4 show the left and right foot stepping visibly out from under the shoulders/hem with opposite arm/shoulder counter-swing; phases 2 and 6 pass beneath the center pivot (0.5, 0.5). Keep directional idle 16 and crouched/stealth idle 20 (tucked tighter from directly above).",
        "Ocho hojas de 7 columnas y 3 filas (1792×768) de 256 px, TODAS estrictamente cenitales a la misma altura de cámara y diámetro de token. Cámara cenital fija en cada giro: S mira abajo (6 en punto, coronilla en centro superior con brazos/paso proyectando abajo—NUNCA boca abajo), SE abajo-derecha, E derecha (3 en punto), NE arriba-derecha, N arriba (12 en punto, misma altura cenital mostrando coronilla y espalda alta—NUNCA de pie), NO arriba-izquierda, O izquierda (9 en punto), SO abajo-izquierda. Mantén alas o capas semi-plegadas y compactas detrás de los hombros para que el cuerpo conserve escala completa de 1 casilla en todos los rumbos. Sincroniza fases: marcha 0–7 y sigilo 8–15. Fases locales 0 y 4 muestran el pie izquierdo y derecho asomando bajo los hombros/falda con contrabalanceo del brazo y hombro opuestos; fases 2 y 6 pasan bajo el pivote central (0.5, 0.5). Reposo direccional 16 y sigilo 20 (silueta más recogida vista desde arriba)."),
    oblique?t("Leave 17–19 empty. All actions and conditions use the frontal view. Do not rotate the drawing.",
      "Deja 17–19 vacías. Acciones y estados usan vista frontal. No gires el dibujo."):
      t("Use 16–19 as four subtle top-down breath levels on every heading (gentle shoulder/chest/wing rise seen strictly from directly above, crown of head visible, NO face tilt or standing up). Keep s.webp at 1792×768 (3 rows, exact same layout as the other 7 directions, no extra look-up row). All combat faces south (6 o'clock) strictly from directly above around the exact center pivot (0.5, 0.5) so the module can aim in 360 degrees. combat-strike rows: close strike, ranged release. Keep the consistent overhead top-down camera on EVERY sheet (walk, crouch, idle, combat, conditions, rage, and health)—ONLY victory.webp uses 2D front-facing view.",
        "Usa 16–19 como cuatro niveles sutiles de respiración cenital por rumbo (ligera elevación de hombros/pecho/alas vista estrictamente desde arriba, coronilla visible, SIN inclinar la cara ni erguirse). Mantén s.webp en 1792×768 (3 filas, exactamente igual que los otros 7 rumbos, sin fila extra de mirar arriba). Todo el combate mira al sur (6 en punto) estrictamente desde arriba alrededor del pivote central exacto (0.5, 0.5) para apuntar en 360 grados. Filas de combat-strike: golpe cercano y ataque a distancia. Mantén la cámara cenital consistente en TODAS las hojas (marcha, sigilo, reposo, combate, estados, furia y salud)—SOLO victory.webp usa vista frontal 2D."),
    healthInstructions(r,light)+(oblique?"":" "+t("OVERRIDE FOR OVERHEAD health.webp: Keep the STRICT 90-degree straight-down overhead camera on all cells (0–34). CRITICAL CONTINUITY: keep the EXACT SAME wounded base stance, foot footprint and weapon grip across wounded rest (3, 19, 24, 33, 34) and pain gestures (20–23 → 4–7)—NEVER teleport the weapon between two-handed front lean and one-handed side carry; only move the free/injured arm, shoulder hunch and head smoothly around (0.5, 0.5). On fall (8–11) and fallen/dead (11–13), show the character from directly above collapsing backward and lying flat FACE-UP (supine) on the ground with face, torso, outstretched limbs, noticeable bruises, battle wear and realistic bloodstains clearly readable from straight above, keeping clean 8 px alpha-0 cell margins.",
      "REGLA PRIORITARIA PARA health.webp CENITAL: Mantén la cámara ESTRICTAMENTE cenital de 90 grados desde arriba en todas las celdas (0–34). CONTINUIDAD CRÍTICA: conserva EXACTAMENTE la misma postura base herida, apoyo de pies y agarre del arma entre el reposo herido (3, 19, 24, 33, 34) y los gestos de dolor (20–23 → 4–7)—NUNCA teletransportes el arma de apoyo frontal a dos manos a un costado; mueve únicamente el brazo libre/herido, los hombros y la cabeza de forma gradual alrededor de (0.5, 0.5). En caída (8–11) y caído/muerto (11–13), muéstralo desde arriba desplomándose hacia atrás y tendido plano BOCA ARRIBA en el suelo con rostro, torso, extremidades extendidas, golpes visibles, desgaste de combate y manchas de sangre realistas claramente legibles desde arriba, conservando 8 px limpios de alfa 0 en los bordes.")),
    t("Keep exactly the original limbs throughout health[8–15] and [25–32]. Trace each wrist back to one shoulder, erase prior hand positions and preserve the original grip. Keep lighting and garment layers unchanged. Status cells are 320 px. stone uses three petrification stages. shock uses entry plus six fine lightning/vibration phases, leaving slot 7 empty. If stone and shock are batched together before slicing, lay them out on an exact 4×3 grid (row 0 = stone[0..2] + empty; rows 1–2 = shock[0..6] + empty) so no frame is split across cell borders.",
      "Respeta los miembros originales en health[8–15] y [25–32]. Sigue cada muñeca hasta un hombro, borra posiciones previas y conserva el agarre. Mantén luz y capas de ropa. Estados de 320 px. stone usa tres etapas de petrificación. shock usa entrada y seis fases de rayos finos y vibración, con celda 7 vacía. Si agrupas stone y shock en un mismo lote antes de cortar, usa una cuadrícula exacta de 4×3 (fila 0 = stone[0..2] + vacía; filas 1–2 = shock[0..6] + vacía) para evitar cortes partidos entre celdas."),
    t("Use manifest indices and frameDurationsMs. In four poses show preparation, action, follow-through, recovery to balance. Mime missing equipment. Use the existing body only for physical actions. Only use effects specifically called for. Never rotate the camera or add a facing sheet for combat.",
      "Respeta los índices y frameDurationsMs del manifiesto. En cuatro poses muestra preparación, acción, continuación y recuperación del equilibrio. Simula equipo ausente. Las acciones físicas se representan solo con el cuerpo. Efectos únicamente si se piden. No gires la cámara ni añadas hojas de rumbos al combate."),
    oblique?t("Melee rows: unarmed, swing, thrust. Ranged rows: draw, aim, throw.","Filas cuerpo a cuerpo: desarmado, barrido y estocada. A distancia: tensar, apuntar y lanzar."):"",
    light?t("One dodge row: guard with a backward diagonal step. The three dodge keys share it. For health, reuse 0 in 1–2 and 16 in 17–18 instead of drawing extra reactions.",
      "Una fila de esquiva: bloqueo con paso diagonal atrás. Las tres claves la comparten. En health copia 0 en 1–2 y 16 en 17–18 para ahorrar reacciones."):
      oblique?t("Dodge rows: backward diagonal guard, hop back and land, torso twist with a small retreat.","Filas de esquiva: bloqueo en diagonal atrás, salto atrás con aterrizaje y torsión con paso atrás."):
      t("Overhead dodge rows (strictly 90-degree top-down, facing south 6 o'clock, body-only with zero extra VFX/dust/lines, staying inside the 8 px margin): row 0 (dodgeGuard) quick angled parry/brace stepping diagonally back with shoulders rotated and weapon/forearms guarding the front arc; row 1 (dodgeJump) crisp crouched spring-back leap with knees tucked, arms out for balance, and firm staggered landing; row 2 (dodgeSlip) sharp lateral sidestep and deep shoulder-turn weaving cleanly out of the center attack line before recovering.","Filas de esquiva cenital (estrictamente desde arriba a 90 grados, mirando al sur 6 en punto, solo cuerpo sin VFX/polvo/líneas extra, dentro del margen de 8 px): fila 0 (dodgeGuard) bloqueo/parada rápida en diagonal atrás girando hombros con arma/antebrazos cubriendo el frente; fila 1 (dodgeJump) salto ágil hacia atrás recogiendo piernas, brazos en equilibrio y caída firme escalonada; fila 2 (dodgeSlip) desplazamiento lateral brusco con torsión marcada de hombros saliendo de la línea central de ataque antes de recuperar postura."),
    r.noMagic?t("Draw only spell.webp as one generic casting pose with a subtle arcane circle and clear casting gesture.","Dibuja únicamente spell.webp como pose genérica de conjuro con un círculo arcano sutil y gesto claro."):
      [t("Also supply spell.webp as a generic cast. Use gather, cast, peak, dissipate for every school with school-distinct arcane circles and casting gestures (keeping all effects cleanly inside the 8 px cell safety margin).","Entrega también spell.webp como conjuro genérico. Cada escuela reúne, lanza, culmina y disipa con círculos arcanos y gestos propios de cada escuela (manteniendo los efectos dentro del margen de seguridad de 8 px)."),r.brief.find(l=>/^(For magic,|Magia:)/.test(l))].join(" "),
    t("Derive the 512 px fallbacks from these cells: ","Deriva los respaldos de 512 px de estas celdas: ")+"standing=s[16], run=s[2], tired="+(compactWounds?"health[3]":"wound-s[0]")+", hurt=health[0], down=health[11], recover=health[15], condition=status-control[1]."
  ];
  if(!compactWounds)lines.push(t("wound-s.webp (8 columns × 6 rows of 256 px = 2048×1536"+(oblique?"":", STRICT 90-degree overhead top-down facing south 6 o'clock around (0.5, 0.5)")+"): Row 0 (0–7) eight smooth progressive wounded-breathing frames (played forward and back). Rows 1–4 (8–39) four smooth 8-frame escalating pain gestures matching health 4–7 (each row starts on the EXACT SAME base wounded stance and weapon grip as cell 0, progresses gradually to peak pain at frame 7, and reverses smoothly back to cell 0—NEVER jump-cut or teleport weapon/hands between poses). Row 5: three two-frame hits (40–45) then two smooth transition frames (46–47) bridging healthy s[16] into wounded cell 0. Maintain visible pain and continuous anatomy without any neutral flash or abrupt cut.",
    "wound-s.webp (8 columnas × 6 filas de 256 px = 2048×1536"+(oblique?"":", cámara ESTRICTAMENTE cenital de 90 grados mirando al sur 6 en punto alrededor de (0.5, 0.5)")+"): Fila 0 (0–7) ocho cuadros progresivos y suaves de respiración herida (reproducidos de ida y vuelta). Filas 1–4 (8–39) cuatro gestos suaves de dolor de 8 cuadros correspondientes a health 4–7 (cada fila parte EXACTAMENTE de la misma postura herida base y el mismo agarre de arma que la celda 0, progresa gradualmente hasta el pico de dolor en el cuadro 7 y regresa suave a la celda 0—NUNCA hagas saltos bruscos ni teletransportes el arma o manos entre poses). Fila 5: tres impactos de dos cuadros (40–45) y dos cuadros de transición suave (46–47) entre el reposo sano s[16] y la celda herida 0. Mantén dolor visible y anatomía continua sin destellos ni cortes bruscos."));
  if(rage)lines.push(t("rage.webp: four columns of 256 px. Brace 0–3, tense breathing levels 4–7, release 8–11. Check 4→5→6→7→6→5 at 180 ms, entry and release at 110 ms. Convey unmistakable Barbarian Rage with a furious braced posture and subtle crimson/fiery fury energy hugging the silhouette (staying cleanly inside the 8 px cell margin).",
    "rage.webp: cuatro columnas de 256 px. Afianza 0–3, respiración tensa 4–7 y recuperación 8–11. Comprueba 4→5→6→7→6→5 a 180 ms, entrada y salida a 110 ms. Transmite furia bárbara inconfundible con postura tensa feroz y una energía/aura rojiza sutil pegada a la silueta (siempre dentro del margen de 8 px)."));
  if(victoryPose)lines.push(oblique
    ? t("victory.webp: four columns of 256 px in one row (1024×256) for Mestari's Victory & Rewards (always required for players). Front-facing celebratory fanfare matched to the character's personality and ONLY their visible reference gear — never invent weapons or props not present in the artwork: 0 brief anticipation crouch, 1 light celebratory hop/jump or joyful upward flourish (raised fist, open arms, or character-appropriate gesture within the top headroom), 2 proud triumphant landing pose, 3 relaxed smiling settle back onto the exact s[16] foot baseline. Keep full 8 px alpha-0 clearance on all four edges even at the jump apex.",
      "victory.webp: cuatro columnas de 256 px en una fila (1024×256) para Mestari's Victory & Rewards (siempre obligatorio para jugadores). Celebración frontal acorde a la personalidad del personaje y SOLO con el equipo visible en la referencia — nunca inventes armas ni accesorios que no existan: 0 breve flexión de impulso, 1 pequeño salto celebratorio o gesto triunfal hacia arriba (puño al aire, brazos abiertos o floritura propia dentro del margen superior), 2 caída en pose heroica orgullosa, 3 asentamiento sonriente regresando exactamente a la línea de pies de s[16]. Conserva al menos 8 px de alfa 0 en los cuatro bordes incluso en el punto más alto del salto.")
    : t("victory.webp: four columns of 256 px in one row (1024×256) for Mestari's Victory & Rewards (always required for players). EXCEPTION (ONLY THIS FILE): Draw victory.webp in FULL-BODY 2D FRONT-FACING / THREE-QUARTER PORTRAIT VIEW (NOT top-down overhead; do NOT let this 2D camera bleed into any other sheet!), matching the uploaded character art and ONLY their visible gear — never invent weapons or props: 0 brief anticipation dip, 1 light celebratory hop/jump or joyful upward flourish (raised fist, open arms, or character-matched triumph), 2 proud triumphant pose, 3 relaxed smiling celebratory stance (loops smoothly 2↔3). Keep feet on a fixed y = 0.88–0.90 baseline with full 8 px alpha-0 clearance on all four edges.",
      "victory.webp: cuatro columnas de 256 px en una fila (1024×256) para Mestari's Victory & Rewards (siempre obligatorio para jugadores). EXCEPCIÓN (SOLO ESTE ARCHIVO): Dibuja victory.webp en VISTA FRONTAL 2D / TRES CUARTOS DE CUERPO ENTERO (¡NO cenital/overhead; no dejes que esta cámara 2D afecte ninguna otra hoja!), fiel a la ilustración subida y SOLO con su equipo visible — nunca inventes armas ni accesorios: 0 breve impulso, 1 pequeño salto celebratorio o gesto triunfal hacia arriba (puño al aire, brazos abiertos o floritura propia), 2 pose heroica orgullosa, 3 postura victoriosa sonriente (bucle suave 2↔3). Mantén los pies en una línea fija y = 0.88–0.90 con 8 px libres de alfa 0 en los cuatro bordes."));
  if(r.plan.symmetric)lines.push(t(
    "Only if anatomy, markings, equipment, lighting and clothing are mirror-safe, draw S SE E NE N and derive W SW NW from E SE NE by horizontal reflection within each cell. Exchange local phases i and (i+4)%8 separately in walk and crouch. Keep idle indices. If uncertain draw all eight. Deliver every file.",
    "Solo con simetría de anatomía, marcas, equipo, luz y ropa dibuja S SE E NE N y refleja horizontalmente cada celda de E SE NE para O SO NO. Intercambia fases locales i y (i+4)%8 por separado en marcha y sigilo. Conserva índices de reposo. Ante dudas dibuja los ocho. Entrega todos los archivos."));
  if(r.plan.optimized){
    lines.push(t(
      "idle-live-s/n use 256 px cells. Begin with motion.neutralIdle.levels progressive breaths from neutral to peak. Then follow tracks by direction, start and count. Copy directional cell 16 to each track start. reverse=true goes to peak only, runtime returns. Otherwise draw the full action ending at that same neutral. Blink open, half, closed, half, open (20/35/65/45/35 ms). Glance back with shoulders. Shift weight and settle shoulders subtly. For listed extras perform a composed tactical scan (head and shoulder check), tap a foot, scratch naturally or check actual clothes/gauntlets with a free hand. Set outfitType if present to armor, skirt-tabard or clothing. No body warping or blended frames.",
      "idle-live-s/n usan celdas de 256 px. Empieza con motion.neutralIdle.levels respiraciones progresivas hasta el máximo. Sigue tracks por rumbo, start y count. Copia la celda direccional 16 al inicio de cada gesto. reverse=true llega hasta el máximo, el módulo regresa. En los demás termina en el mismo neutro. Pestañeo abierto, medio, cerrado, medio, abierto (20/35/65/45/35 ms). Mirada atrás con hombros. Cambia apoyo y relaja hombros sutilmente. Solo para extras listados haz un escaneo táctico sereno (giro sutil de cabeza y hombros), golpea con un pie, rasca o revisa ropa/equipo real con mano libre. Si existe outfitType usa armor, skirt-tabard o clothing. Sin deformar ni mezclar cuadros."));
  }else if(oblique){
    const starts=[0,levels,2*levels,3*levels].join(", ");
    const idle=m.neutralIdle;
    lines.push(t("idle-live-s/n: use the live-s/n layout column counts, 256 px cells. Four progressive blocks of "+levels+" levels starting at "+starts+". Copy directional cell 16 verbatim to each start. Blocks: breathing, blink near the peak (rear: glance back with a small coordinated shoulder and neck turn), weight shift, shoulder settling. All four play forward and backward. Keep adjacent poses close and both heels registered.",
      "idle-live-s/n: usa las columnas de live-s/n y celdas de 256 px. Cuatro bloques progresivos de "+levels+" niveles desde "+starts+". Copia exactamente la celda direccional 16 al inicio de cada bloque. Respiración, pestañeo cerca del máximo (de espalda mirada atrás coordinando cuello y hombros), cambio de peso y ajuste de hombro. Los cuatro van y vuelven. Mantén poses contiguas próximas y talones alineados."));
    if(idle.extraGestures.length)lines.push(t("For each listed extraGestures entry only, use start/count/directions for a complete forward clip. First and last match neutral exactly. Impatient foot tap with weight on the other leg.",
      "Solo para las entradas de extraGestures usa start/count/directions como secuencia completa de ida. Primera y última idénticas al reposo. Impaciencia con golpeteo de un pie y apoyo en el otro."));
    if(idle.outfitType)lines.push(t("Set motion.neutralIdle.outfitType from the image to skirt-tabard, armor or clothing. For tactical-scan, perform a composed head-and-shoulder tactical scan (no stretching/warmup). Front only: adjust the actual garment and scratch the head naturally, respecting occupied hands.",
      "Resuelve motion.neutralIdle.outfitType según la imagen como skirt-tabard, armor o clothing. En tactical-scan realiza un escaneo táctico sereno de cabeza y hombros (sin estiramiento de calentamiento). Solo de frente ajusta la prenda real y ráscate la cabeza respetando manos ocupadas."));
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