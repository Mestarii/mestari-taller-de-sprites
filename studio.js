"use strict";
const $=id=>document.getElementById(id);
$("moduleVersion").textContent=MODULE_VERSION;
const board=$("poseCanvas"),ctx=board.getContext("2d");
let picture=null, source=null, points={}, generation=0, detection=0, multi=false, result=null, customId=false;
// Pixel coordinates on the 512 × 512 front-view example; never exported.
const humanGuideMarks = [
  ["crown",244,23],["head",246,119],
  ["shoulderL",303,162],["shoulderR",174,166],["torso",247,202],
  ["elbowL",310,229],["elbowR",153,242],["pelvis",242,280],
  ["wristL",326,224],["wristR",146,291],["handL",340,227],["handR",148,309],
  ["hipL",270,285],["hipR",215,289],["kneeL",273,369],["kneeR",211,372],
  ["ankleL",286,440],["ankleR",200,443],["footL",294,488],["footR",191,489]
];
let guideLandmarks=humanGuideMarks;
let guideStep = -1, draftPoint = null;
let attachments={}, placingExtra=false,pickingShoulder=false;
function closeShoulderPicker(){pickingShoulder=false;$("shoulderHint").textContent="";}
$("pickShoulder").onclick=()=>{
  placingExtra=false;updateAttachments();
  const shoulders=["shoulderL","shoulderR"].map(key=>points[key]);
  if(shoulders.some(p=>!p || p.hidden)){
    $("shoulderHint").textContent=choose("Place both shoulder nodes first, or choose the side above.","Ubica ambos hombros o elige el lado en la lista.");
    return;
  }
  if(guideStep>=0)leaveGuide();
  pickingShoulder=true;
  $("shoulderHint").textContent=choose("Click the nearer shoulder node.","Haz clic en el nodo del hombro más cercano.");
  board.scrollIntoView({block:"center"});board.focus({preventScroll:true});draw();
};
$("nearShoulder").onchange=()=>{closeShoulderPicker();invalidate();draw();};
const EXTRA_GUIDES={
  companionAnchor:["Click where the companion perches (e.g., character's right shoulder) or its center if hovering.","Haz clic donde se posa el acompañante (ej. hombro derecho del personaje) o en su centro si flota."],
  companionHead:["Click the companion's head so the AI knows which way it looks and turns.","Haz clic en la cabeza del acompañante para que la IA sepa hacia dónde mira y gira."],
  gripL:["Click the character's anatomical left hand holding the weapon/item.","Haz clic en la mano izquierda anatómica del personaje donde sujeta el objeto."],
  gripR:["Click the character's anatomical right hand holding the weapon/item.","Haz clic en la mano derecha anatómica del personaje donde sujeta el objeto."],
  itemTipL:["Click the tip of the item held in the left hand.","Haz clic en la punta del objeto que sostiene en la mano izquierda."],
  itemTipR:["Click the tip of the item held in the right hand.","Haz clic en la punta del objeto que sostiene en la mano derecha."],
  wingRootL:["Click on the back/shoulder where the left wing attaches.","Haz clic en la espalda/hombro donde nace el ala izquierda."],
  wingRootR:["Click on the back/shoulder where the right wing attaches.","Haz clic en la espalda/hombro donde nace el ala derecha."],
  wingTipL:["Click the outermost tip of the left wing.","Haz clic en la punta más lejana del ala izquierda."],
  wingTipR:["Click the outermost tip of the right wing.","Haz clic en la punta más lejana del ala derecha."],
  lowerWingRootL:["Only for 4-winged characters: where the lower left wing attaches.","Solo si tiene 4 alas: donde nace el ala inferior izquierda."],
  lowerWingRootR:["Only for 4-winged characters: where the lower right wing attaches.","Solo si tiene 4 alas: donde nace el ala inferior derecha."],
  lowerWingTipL:["Only for 4-winged characters: outermost tip of the lower left wing.","Solo si tiene 4 alas: punta exterior del ala inferior izquierda."],
  lowerWingTipR:["Only for 4-winged characters: outermost tip of the lower right wing.","Solo si tiene 4 alas: punta exterior del ala inferior derecha."],
  cloakAnchorL:["Click the left clasp/shoulder where the cloak hangs.","Haz clic en el broche u hombro izquierdo donde se sujeta la capa."],
  cloakAnchorR:["Click the right clasp/shoulder where the cloak hangs.","Haz clic en el broche u hombro derecho donde se sujeta la capa."],
  tailRoot:["Click where the tail connects to the lower back/pelvis.","Haz clic donde nace la cola en la espalda baja/pelvis."]
};
function isCompanionKey(key){return key==="companionAnchor"||key==="companionHead";}
function updateAttachments(){
  const key=$("extraKey").value, mark=attachments[key];
  const isComp=isCompanionKey(key);
  const guide=EXTRA_GUIDES[key];
  $("extraGuide").textContent=guide?choose(guide[0],guide[1]):"";
  $("companionRow").hidden=!isComp;
  if(isComp){
    $("companionMode").value=attachments.companionAnchor?.mode||attachments.companionHead?.mode||"perched";
  }
  $("clearExtra").disabled=!mark && !placingExtra;
  $("nearFields").hidden=!["front-quarter","rear-quarter","side"].includes($("sourceView").value);
  $("extraStatus").textContent=placingExtra
    ? choose("Click the point on your illustration.","Haz clic en el punto de tu ilustración.")
    : mark?.hidden ? choose("Recorded as hidden.","Registrado como oculto.")
    : mark ? choose("Marked on the illustration.","Marcado en la ilustración.") : "";
}
function finishAttachment(position){
  const key=$("extraKey").value, item=$("attachmentName").value.trim();
  const extra=isCompanionKey(key)?{mode:$("companionMode").value}:{};
  attachments[key]={...position,...(item?{item}:{}),...extra};
  placingExtra=false;invalidate();updateAttachments();draw();
}
$("companionMode").onchange=()=>{
  const mode=$("companionMode").value;
  for(const k of ["companionAnchor","companionHead"]){
    if(attachments[k])attachments[k].mode=mode;
  }
  invalidate();
};
$("placeExtra").onclick=()=>{
  if(!picture || multi)return;
  if(guideStep>=0)leaveGuide();
  closeShoulderPicker();placingExtra=true;invalidate();updateAttachments();
  board.scrollIntoView({block:"center"});board.focus({preventScroll:true});
};
$("extraKey").onchange=()=>{
  placingExtra=false;$("attachmentName").value=attachments[$("extraKey").value]?.item??"";
  updateAttachments();draw();
};
$("attachmentName").oninput=()=>{
  const mark=attachments[$("extraKey").value];if(!mark)return;
  const item=$("attachmentName").value.trim();if(item)mark.item=item;else delete mark.item;
  invalidate();
};
$("hideExtra").onclick=()=>finishAttachment({hidden:true});
$("clearExtra").onclick=()=>{
  delete attachments[$("extraKey").value];placingExtra=false;$("attachmentName").value="";
  invalidate();updateAttachments();draw();
};
$("extraAnatomy").ontoggle=()=>{if(!$("extraAnatomy").open){placingExtra=false;updateAttachments();draw();}};
function hiddenJoint(control){
  const coveredBy=$(control).value;
  return {hidden:true,source:"manual",...(coveredBy?{coveredBy}:{})};
}
function selectedPoint() {
  return (guideStep >= 0 && draftPoint) || points[$("joint").value];
}
function renderGuide() {
  const active=guideStep>=0;
  $("startGuide").disabled=!picture || multi;
  $("startGuide").hidden=active;
  $("guideTip").hidden=!!picture;
  if(active && bodyProfile==="humanoid" && !$("humanGuide").hasAttribute("src"))
    $("humanGuide").src=$("humanGuide").dataset.src;
  $("nodeGuide").hidden=$("guideControls").hidden=!active;
  $("joint").disabled=$("retry").disabled=active;
  $("pickShoulder").disabled=$("placeExtra").disabled=active;
  $("guideCover").disabled=FRAME_REQUIRED.has($("joint").value);
  $("occlude").disabled=active || FRAME_REQUIRED.has($("joint").value);
  $("board").closest(".columns").classList.toggle("guiding",active);
  if(!active)return;
  const [key,x,y]=guideLandmarks[guideStep];
  const point=selectedPoint(),required=FRAME_REQUIRED.has(key);
  $("guideProgress").textContent=choose("Landmark ","Nodo ")+(guideStep+1)+choose(" of "," de ")+guideLandmarks.length;
  $("guideJoint").textContent=jointName(key);
  $("guideMarker").style.left=(100*x/512)+"%";
  $("guideMarker").style.top=(100*y/512)+"%";
  $("guideHidden").disabled=required;
  $("confirmNode").disabled=!point || (required && (point.hidden || point.x<=0 || point.y<=0 || point.x>=1 || point.y>=1));
  $("prevNode").disabled=guideStep===0;
  $("confirmNode").textContent=guideStep===guideLandmarks.length-1?choose("Finish","Terminar"):choose("Next","Siguiente");
  $("coverChoice").hidden=!point?.hidden || required;
  $("guideHint").textContent=point?.hidden
    ? choose("Hidden. Tap the image to place it instead.","Oculto. Toca la imagen para colocarlo.")
    : choose("Tap your image to place or adjust this point.","Toca tu imagen para colocar o ajustar el nodo.");
}
function selectGuideStep(index) {
  guideStep=index;
  draftPoint=null;
  $("joint").value=guideLandmarks[index][0];
  $("guideCover").value=points[$("joint").value]?.coveredBy??"";
  updateParts();
}
function leaveGuide() {
  guideStep=-1;draftPoint=null;
  updateParts();
}
$("startGuide").onclick=()=>{
  if(!picture || multi)return;
  closeShoulderPicker();placingExtra=false;selectGuideStep(0);
  $("editorPair").scrollIntoView({block:"center"});
  board.focus({preventScroll:true});
};
$("guideHidden").onclick=()=>{
  if(guideStep<0 || FRAME_REQUIRED.has($("joint").value))return;
  draftPoint=hiddenJoint("guideCover");invalidate();updateParts();
};
$("guideCover").onchange=()=>{if(guideStep>=0 && selectedPoint()?.hidden){draftPoint=hiddenJoint("guideCover");invalidate();updateParts();}};
$("prevNode").onclick=()=>{
  if(guideStep<=0)return;
  if(draftPoint){points[$("joint").value]=draftPoint;invalidatePose();}
  selectGuideStep(guideStep-1);
  board.focus({preventScroll:true});
};
$("confirmNode").onclick=()=>{
  if(guideStep<0 || $("confirmNode").disabled)return;
  if(draftPoint){points[$("joint").value]=draftPoint;invalidatePose();}
  if(guideStep+1<guideLandmarks.length){
    selectGuideStep(guideStep+1);
    board.focus({preventScroll:true});
  }else{
    leaveGuide();
    $("complete").checked=true;invalidate();message("guideDone");
    $("startGuide").focus({preventScroll:true});
  }
};
$("endGuide").onclick=()=>{leaveGuide();$("startGuide").focus({preventScroll:true});};
function invalidate(){showPlan();result=null;notices.delete("feedback");$("result").hidden=true;$("feedback").textContent="";}
function invalidatePose(){invalidate();$("complete").checked=false;}
function message(key){notice("status",key);}
function showViewHint(){
  const hint=bodyProfile==="humanoid"?torsoHint(points,source):"inspect";
  const labels={front:choose("Likely front","Probablemente de frente"),back:choose("Likely rear","Probablemente de espaldas"),inspect:choose("View uncertain","Vista incierta")};
  $("viewHint").textContent=$("sourceView").value==="inspect"?labels[hint]+choose(" · Check the illustration or select the torso view above."," · Comprueba la ilustración o elige la vista del torso arriba."):"";
}
$("sourceView").addEventListener("change",()=>{closeShoulderPicker();$("nearShoulder").value="";showViewHint();updateAttachments();});
function updateParts(){
  showViewHint();updateAttachments();
  const selected=$("joint").value;
  $("joint").replaceChildren();
  for(const [key] of ANATOMY){
    const p=points[key],state=p?(p.hidden?choose("hidden","oculta"):p.source==="manual"?choose("adjusted","ajustada"):choose("detected","detectada")):choose("pending","pendiente");
    $("joint").add(new Option(jointName(key)+" · "+state,key));
  }
  if(ANATOMY.some(([k])=>k===selected))$("joint").value=selected;
  $("count").textContent=translated("count",Object.keys(points).length,ANATOMY.length);
  $("occlude").disabled=FRAME_REQUIRED.has($("joint").value);
  $("activeJoint").textContent=translated("selected",$("joint").selectedOptions[0].text);
  $("cover").value=points[$("joint").value]?.coveredBy??"";
  renderGuide();
  draw();
}
function draw(){
  if(!picture)return;
  ctx.clearRect(0,0,board.width,board.height);ctx.drawImage(picture,0,0,board.width,board.height);
  const scale=Math.max(board.width,board.height)/570;
  ctx.lineWidth=Math.max(.7,2*scale);ctx.strokeStyle="#52e1ad";
  const key=$("joint").value;
  const displayed=guideStep>=0 && draftPoint ? {...points,[key]:draftPoint} : points;
  for(const [a,b] of BONES){
    const p=displayed[a],q=displayed[b];if(!p||!q||p.hidden||q.hidden)continue;
    ctx.beginPath();ctx.moveTo(p.x*board.width,p.y*board.height);ctx.lineTo(q.x*board.width,q.y*board.height);ctx.stroke();
  }
  // Bridge hidden joints only between observed endpoints of the same limb.
  ctx.setLineDash([4*scale,4*scale]);
  for(const side of ["L","R"])for(const chain of activeChains){
    let start=null,gap=false;
    for(const joint of chain){
      const node=displayed[joint+side];
      if(!node){start=null;gap=false;continue;}
      if(node.hidden){gap=true;continue;}
      if(start && gap){ctx.beginPath();ctx.moveTo(start.x*board.width,start.y*board.height);ctx.lineTo(node.x*board.width,node.y*board.height);ctx.stroke();}
      start=node;gap=false;
    }
  }
  ctx.setLineDash([]);
  for(const [id,p] of Object.entries(attachments)){
    if(p.hidden)continue;
    const radius=(id===$("extraKey").value?5:3)*scale;
    ctx.fillStyle="#ffbf49";ctx.fillRect(p.x*board.width-radius,p.y*board.height-radius,2*radius,2*radius);
  }
  for(const [key,p] of Object.entries(displayed)){
    if(p.hidden)continue;
    const active=pickingShoulder?["shoulderL","shoulderR"].includes(key):key===$("joint").value;
    ctx.fillStyle=active?(guideStep>=0?"#ff36bb":"#ffca53"):"#f4ffe6";ctx.strokeStyle="#173f35";
    ctx.beginPath();ctx.arc(p.x*board.width,p.y*board.height,(active?6:3.7)*scale,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
}
function nextMissing(){
  if(guideStep>=0){updateParts();return;}
  const missing=ANATOMY.find(([key])=>!points[key]);
  if(missing)$("joint").value=missing[0];
  updateParts();
}
function setPoint(x,y,advance){
  if(!picture || multi)return;
  const norm=v=>+Math.max(0,Math.min(1,v)).toFixed(4);
  const point={x:norm(x),y:norm(y),source:"manual"};
  if(pickingShoulder){
    const distance=k=>Math.hypot((points[k].x-x)*board.width,(points[k].y-y)*board.height);
    const key=distance("shoulderL")<=distance("shoulderR")?"shoulderL":"shoulderR";
    if(distance(key)>Math.max(12,board.width*.035))return;
    $("nearShoulder").value=key==="shoulderL"?"left":"right";
    closeShoulderPicker();invalidate();draw();return;
  }
  if(placingExtra){finishAttachment({x:point.x,y:point.y});return;}
  if(guideStep>=0){draftPoint=point;invalidate();updateParts();return;}
  points[$("joint").value]=point;invalidatePose();
  if(advance)nextMissing();else updateParts();
}
board.onclick=e=>{const b=board.getBoundingClientRect();setPoint((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height,true);};
board.onkeydown=e=>{
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!delta)return;
  e.preventDefault();const p=selectedPoint();setPoint((p?.x??.5)+delta[0]/board.width*(e.shiftKey?8:1),(p?.y??.5)+delta[1]/board.height*(e.shiftKey?8:1),false);
};
$("joint").onchange=()=>{closeShoulderPicker();placingExtra=false;updateParts();};
$("occlude").onclick=()=>{const key=$("joint").value;if(multi||FRAME_REQUIRED.has(key))return;points[key]=hiddenJoint("cover");invalidatePose();nextMissing();};
async function analyze(){
  if(bodyProfile!=="humanoid"){if(picture)message("manualAnimal");return;}
  if(!picture)return;
  const sequence=++detection,revision=generation,img=picture;
  message("analyzing");
  try{
    const answer=await detectAnatomy(img);
    if(sequence!==detection||revision!==generation)return;
    if(answer.count>1){multi=true;leaveGuide();invalidatePose();notice("feedback","multiple");message("multiple");return;}
    multi=false;
    for(const [key,p] of Object.entries(answer.points))if(!points[key])points[key]=p;
    if(answer.count===1){message("proposed");if(result)generate(false);}
    else message("noFigure");
    nextMissing();
  }catch{
    if(sequence===detection&&revision===generation)message("offline");
  }
}
$("retry").onclick=analyze;
async function loadImage(file){
  const filename=file.name;
  profileDrafts.clear();
  const revision=++generation;detection++;picture=null;points={};source=null;multi=false;leaveGuide();invalidatePose();
  closeShoulderPicker();placingExtra=false;attachments={};$("extraKey").selectedIndex=0;$("attachmentName").value="";
  $("nearShoulder").value="";$("extraAnatomy").open=false;
  $("review").hidden=true;board.hidden=true;$("activeJoint").hidden=true;$("placeholder").hidden=false;message("imageLoading");
  $("name").value="";$("pid").value="";$("grip").value="";$("sourceView").value="inspect";customId=false;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)){message("fileType");return;}
  const url=URL.createObjectURL(file);
  const img=new Image();img.src=url;
  try{
    await img.decode();if(revision!==generation)return;
    picture=img;source={filename,width:img.naturalWidth,height:img.naturalHeight};
    const scale=Math.min(1,980/Math.max(source.width,source.height));
    board.width=Math.max(1,Math.round(source.width*scale));board.height=Math.max(1,Math.round(source.height*scale));
    $("placeholder").hidden=true;board.hidden=false;$("activeJoint").hidden=false;$("review").hidden=false;
    const name=filename.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ");
    $("name").value=name.slice(0,90);customId=false;updateId();
    updateParts();nextMissing();void analyze();
  }catch{if(revision===generation)message("readImage");}
  finally{URL.revokeObjectURL(url);}
}
$("file").onchange=()=>{const f=$("file").files[0];if(f)opening=loadImage(f);};
function updateId(){if(!customId)$("pid").value=$("name").value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"").slice(0,80);showPlan();}
$("name").oninput=()=>{updateId();invalidate();};$("pid").oninput=()=>{customId=true;invalidate();};
for(const id of ["noMagic","sourceView","nearShoulder","grip","format","variation","complete"])$(id).addEventListener("input",invalidate);
const profileDrafts=new Map();
function reflectBody(){
  const animal=bodyProfile!=="humanoid";
  $("bodyFields").hidden=$("actorType").value!=="npc";
  $("tailControl").hidden=$("animalNote").hidden=$("animalLegend").hidden=$("creatureMap").hidden=!animal;
  $("humanGuide").hidden=$("humanLegend").hidden=$("retry").hidden=$("extraAnatomy").hidden=animal;
  $("startGuide").textContent=choose("Guide me through all "+ANATOMY.length+" landmarks","Guiarme por los "+ANATOMY.length+" nodos");
}
function switchBody(){
  const next=$("actorType").value==="npc"?$("bodyType").value:"humanoid";
  const same=next===bodyProfile;
  if(same && next==="humanoid"){reflectBody();return;}
  detection++;closeShoulderPicker();placingExtra=false;guideStep=-1;draftPoint=null;
  profileDrafts.set(bodyProfile,{points,attachments,multi,checked:$("complete").checked,grip:$("grip").value,near:$("nearShoulder").value});
  bodyProfile=next;
  const saved=profileDrafts.get(next);
  $("grip").value=saved?.grip??"";$("nearShoulder").value=saved?.near??"";
  points=saved?.points??{};attachments=saved?.attachments??{};multi=saved?.multi??false;
  $("complete").checked=!same && !!saved?.checked;
  $("attachmentName").value=attachments[$("extraKey").value]?.item??"";
  if(next==="humanoid"){
    ANATOMY=humanNodes;BONES=humanBones;FRAME_REQUIRED=humanRequired;activeChains=humanChains;
    guideLandmarks=humanGuideMarks;
  }else{
    guideLandmarks=creatureGuide(next);
    if(!$("hasTail").checked){delete points.tailRoot;delete points.tailTip;}
    drawGuideDiagram(guideLandmarks);
  }
  reflectBody();invalidate();updateParts();nextMissing();
  if(picture){
    if(next!=="humanoid")message("manualAnimal");
    else if(multi)message("multiple");
    else if(!saved || !Object.keys(points).length)void analyze();
    else message(saved.checked?"guideDone":"proposed");
  }
}
for(const key of ["actorType","bodyType","hasTail"])$(key).addEventListener("change",switchBody);
reflectBody();
function planSettings(){
  const npc=$("actorType").value==="npc",level=$("npcTier").value;
  return {optimized:npc?level==="grouped":$("optimized").checked,symmetric:!npc&&$("symmetric").checked,advanced:npc&&level==="advanced",bodyType:bodyProfile,hasTail:$("hasTail").checked,actorType:$("actorType").value,tier:$("tier").value,noMagic:$("noMagic").checked,
    rage:$("rage").checked,victoryPose:!npc,compactWounds:$("compactWounds").checked,extras:$("extras").checked};
}
function showPlan(){
  const profile=packageOptions(planSettings(),$("format").value);
  const {npc,oblique,tier}=profile;
  $("playerSettings").hidden=npc;
  $("optimizationOption").hidden=npc||!oblique;
  $("npcSettings").hidden=!npc;
  $("symmetryOption").hidden=npc;
  $("costHelp").textContent=!npc&&oblique?choose("Shorter idle sheets with a separate blink. Requires module 0.9.11 or later.","Hojas de reposo reducidas con pestañeo separado. Requiere el módulo 0.9.11 o posterior."):"";
  $("obliqueOptions").hidden=!oblique;
  const count=sheetCount(profile);
  const summary=workload(profile);
  $("planCells").textContent=summary+choose(" sheet slots · includes reused and empty cells"," celdas · incluye reutilizadas y vacías");
  const saved=workload(packageOptions({...profile,optimized:false,advanced:false},$("format").value))-summary;
  if(saved>0)$("planCells").textContent+=" · "+saved+choose(" fewer slots"," celdas menos");
  if(profile.symmetric)$("planCells").textContent+=choose(" · up to 3 directions reused"," · hasta 3 rumbos reutilizados");
  $("planTitle").textContent=(npc?"NPC":$("tier").selectedOptions[0].text)+" · "+count+choose(" WebP + manifest"," WebP + manifiesto");
  const rec=$("planRec");if(rec)rec.hidden=!(npc?tier==="npc-basic":tier==="complete");
  $("planFolder").textContent="assets/"+profile.actorType+"/"+($("pid").value.trim()||"…")+"/";
  $("tierDetail").textContent=tier==="light"?choose("One dodge and one hit reaction.","Una esquiva y una reacción de daño."):choose("Three dodges and three hit reactions.","Tres esquivas y tres reacciones de daño.");
  $("installPath").textContent=$("planFolder").textContent;
  $("planDescription").textContent=npc?
    (oblique?choose("Oblique","Oblicua"):choose("Overhead","Cenital"))+" · "+
    profile.levels+choose(" breathing poses"," poses de respiración")+" · "+
    (profile.advanced?6:4)+choose(" attack poses"," poses de ataque")+" · "+
    (profile.optimized?choose("10 shared condition rows","10 filas de estados compartidas"):choose("6 condition sheets","6 hojas de estados"))+
    choose(". Spells reuse the attack.",". Los conjuros reutilizan el ataque."):
    (oblique?profile.levels+choose(" breathing levels"," niveles de respiración"):choose("Directional breathing","Respiración direccional"))+
    choose(" · eight directions · stealth · combat · conditions"," · ocho rumbos · sigilo · combate · estados")+
    (profile.victoryPose?choose(" · victory pose"," · pose de victoria"):"");
}
function resetPlan(){
  const tier=$("tier").value;
  $("noMagic").checked=tier!=="complete";
  $("rage").checked=tier==="complete";
  $("compactWounds").checked=tier!=="complete";
  $("extras").checked=tier!=="light";
}
for(const id of ["optimized","npcTier","symmetric","actorType","tier","noMagic","rage","extras","compactWounds","format"])
  $(id).addEventListener("change",()=>{if(id==="tier")resetPlan();
    invalidate();});
resetPlan();showPlan();
function checkedRequest(){
  if(multi)throw problem("multiple");
  if(pickingShoulder)throw problem("shoulderPending");
  if(placingExtra)throw problem("attachmentPending");
  if(guideStep>=0 && draftPoint)throw problem("guidePending");
  if(!source)throw problem("oneFigure");
  const missing=ANATOMY.filter(([k])=>!points[k]);

  for(const key of FRAME_REQUIRED){
    const p=points[key];if(p && (p.hidden||p.x<=0||p.x>=1||p.y<=0||p.y>=1))throw problem(bodyProfile==="humanoid"?"cropped":"animalCrop");
  }
  const reviewed=$("complete").checked && missing.length===0;
  return makeRequest({id:$("pid").value.trim(),name:$("name").value,format:$("format").value,variation:$("variation").selectedOptions[0].text,sourceView:$("sourceView").value,nearShoulder:$("nearShoulder").value,attachments:structuredClone(attachments),...planSettings(),source,points,reviewed,grip:$("grip").value.trim()});
}
let selectedAI="chatgpt";
function generate(focusResult=true){
  invalidate();
  try{
    result=checkedRequest();
    $("command").value=makeCommand(result,selectedAI);
    $("result").hidden=false;
    notice("feedback",result.reviewed?"ready":"draftReady");
    if(focusResult)$("feedback").scrollIntoView({block:"nearest"});
  }catch(e){
    notice("feedback",e.key??"buildError",...(e.args??[]));
    if(focusResult)$("feedback").scrollIntoView({block:"nearest"});
  }
}
async function copyPrompt(provider){
  await opening;
  selectedAI=provider;
  generate();
  if(result)await copyText("command");
}
$("chatPrompt").onclick=()=>copyPrompt("chatgpt");
$("geminiPrompt").onclick=()=>copyPrompt("gemini");
async function copyText(field){
  if(!result)return;
  try{await navigator.clipboard.writeText($(field).value);notice("feedback","copied");}
  catch{
    $(field).focus();$(field).select();
    let copied=false;
    try{copied=document.execCommand("copy");}catch{}
    notice("feedback",copied?"copied":"copyManually");
  }
}
$("copy").onclick=()=>copyText("command");
$("downloadRequest").onclick=()=>{
  if(!result)return;
  const url=URL.createObjectURL(new Blob([$("command").value],{type:"application/json"}));
  const link=document.createElement("a");
  link.href=url;link.download=result.manifest.id+"-"+selectedAI+"-request.json";
  link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
let paused=reduced.matches;
const obliqueToken=$("obliqueToken");
const idleBlend=document.createElement("span");
idleBlend.className="idle-blend";
obliqueToken.appendChild(idleBlend);
// A CSS background is otherwise cleared while a new atlas is still loading.
// Keep the previously displayed pose until the replacement can be drawn.
const previewImages=new Map();
for(const name of ["vlad-preview-actions.webp","vlad-preview-directions.webp","vlad-idle-turn-v2.webp","lory-preview-actions.webp","lory-preview-directions.webp"]) {
  const path="assets/"+name,img=new Image();
  const entry={ready:false};previewImages.set(path,entry);
  img.onload=()=>{entry.ready=img.naturalWidth>0 && img.naturalHeight>0};
  img.src=path;
}
const obliqueRoute=[[1,1],[2,1],[2,2],[1,2],[0,2],[0,1],[0,0],[1,0],[2,0],[2,1],[1,1]];
let obliqueStep=0, obliqueTime=0, previousTick=null, demoStyle="", actions=[1,2];
const overheadClips={1:{durations:[150,140,160,200],frames:[0,1,2,3]},2:{durations:[130,110,130,160,160],frames:[0,1,2,3,0]},3:{durations:[140,115,120,190],frames:[0,1,2,3]}};
const obliqueClips={1:{...overheadClips[1],durations:beats.magic},2:{...overheadClips[2],durations:beats.dodge},3:{...overheadClips[3],durations:beats.melee}};
function chooseActions(style){
  const options=style==="vtt"?[1,2]:[1,2,3];
  const first=Math.floor(Math.random()*options.length);
  return [options[first],options[(first+1+Math.floor(Math.random()*(options.length-1)))%options.length]];
}
function drawOblique(now){
  const style=$("format").value,active=style==="oblique"||style==="vtt";
  if(style!==demoStyle){demoStyle=style;obliqueStep=0;obliqueTime=0;actions=chooseActions(style);}
  if(previousTick!==null && !paused && !document.hidden && active)
    obliqueTime+=Math.min(now-previousTick,50);
  previousTick=now;
  const pauseMs=3200,travelMs=style==="vtt"?550:720,duration=clip=>clip.durations.reduce((a,b)=>a+b,0);
  const demoClips=style==="vtt"?overheadClips:obliqueClips;
  let first=demoClips[actions[0]],second=demoClips[actions[1]];
  let firstEnd=pauseMs+duration(first),secondEnd=firstEnd+duration(second);
  if(obliqueTime>=secondEnd+travelMs){
    obliqueTime=0;
    obliqueStep=(obliqueStep+1)%(obliqueRoute.length-1);
    actions=chooseActions(style);
    first=demoClips[actions[0]];second=demoClips[actions[1]];
    firstEnd=pauseMs+duration(first);secondEnd=firstEnd+duration(second);
  }
  const a=obliqueRoute[obliqueStep],b=obliqueRoute[obliqueStep+1];
  const name=style==="vtt"?"lory":"vlad";
  let row=0,frame=0,image="assets/"+name+"-preview-actions.webp",progress=0,state="idle";
  let spriteSize="400% 400%",blendOpacity=0,blendPosition="0% 0%";
  if(obliqueTime>=secondEnd){
    progress=Math.min(1,(obliqueTime-secondEnd)/travelMs);
    row=b[0]>a[0]?1:b[0]<a[0]?3:b[1]>a[1]?0:2;
    // The preview atlas contains four representative phases of the stride.
    const stride=style==="vtt"?1.05:1.15;
    frame=Math.floor(progress/stride*4)%4;
    image="assets/"+name+"-preview-directions.webp";
    state="walk";
  }else if(obliqueTime>=pauseMs){
    const playingFirst=obliqueTime<firstEnd,clip=playingFirst?first:second;
    row=actions[playingFirst?0:1];
    const elapsed=obliqueTime-(playingFirst?pauseMs:firstEnd);
    let remaining=elapsed,offset=0;
    while(offset<clip.frames.length-1 && remaining>=clip.durations[offset]) remaining-=clip.durations[offset++];
    frame=clip.frames[offset];
    state=["idle","spell","dodge","attack"][row];
  }else if(style==="oblique"){
    // A short glance with eight drawings; the final portion returns to neutral.
    const sequence=[0,1,2,3,4,3,2,1,0];
    const phase=Math.min(obliqueTime/240,sequence.length-1);
    const index=Math.floor(phase),current=sequence[index],next=sequence[Math.min(index+1,sequence.length-1)];
    image="assets/vlad-idle-turn-v2.webp";spriteSize="400% 200%";
    frame=current%4;row=Math.floor(current/4)*3;
    blendPosition=(next%4*100/3)+"% "+(Math.floor(next/4)*100)+"%";
    // Blend only the last part of a frame to avoid conspicuous double outlines.
    blendOpacity=Math.max(0,(phase-index-0.72)/0.28);
  }else{
    frame=[0,1,2,1][Math.floor(obliqueTime/800)%4];
  }
  obliqueToken.style.left=((a[0]+(b[0]-a[0])*progress)*100/3)+"%";
  obliqueToken.style.top=((a[1]+(b[1]-a[1])*progress)*100/3)+"%";
  if(previewImages.get(image)?.ready){
    obliqueToken.style.backgroundImage='url("'+image+'")';
    obliqueToken.style.backgroundSize=spriteSize;
    obliqueToken.style.backgroundPosition=(frame*100/3)+"% "+(row*100/3)+"%";
    idleBlend.style.backgroundImage='url("'+image+'")';
    idleBlend.style.backgroundSize=spriteSize;
    idleBlend.style.backgroundPosition=blendPosition;
    idleBlend.style.opacity=blendOpacity;
    obliqueToken.dataset.state=state;
  }
  requestAnimationFrame(drawOblique);
}
requestAnimationFrame(drawOblique);
function refreshPreview(){
  $("obliquePreview").classList.toggle("paused",paused);
  $("obliquePlayback").textContent=paused?choose("Play","Reproducir"):choose("Pause","Pausar");
}
$("obliquePlayback").onclick=()=>{paused=!paused;refreshPreview();};
$("format").addEventListener("change",()=>{invalidate();refreshPreview();});
reduced.addEventListener("change",e=>{paused=e.matches;refreshPreview();});
refreshPreview();
let opening=Promise.resolve();
bindLanguage(()=>{
  reflectBody();
  showPlan();
  if(picture)updateParts();
  if(result)generate(false);
  refreshPreview();
});

/* Universal ZIP Package Validator */
async function inspectZipPackage(file){
  if(file.size>128*1024*1024)throw new Error(choose("ZIP exceeds 128 MB limit.","El ZIP supera el límite de 128 MB."));
  const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);
  const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true),dec=new TextDecoder();
  let end=bytes.length-22;
  for(;end>=Math.max(0,bytes.length-65557);end--)if(u32(end)===0x06054b50&&end+22+u16(end+20)===bytes.length)break;
  if(end<Math.max(0,bytes.length-65557))throw new Error(choose("Not a valid standard ZIP archive.","No es un archivo ZIP estándar válido."));
  const entries=new Map();let pos=u32(end+16);
  for(let i=0;i<u16(end+10);i++){
    if(pos+46>end||u32(pos)!==0x02014b50)throw new Error(choose("ZIP directory index is damaged.","El índice del ZIP está dañado."));
    const name=dec.decode(bytes.subarray(pos+46,pos+46+u16(pos+28)));
    entries.set(name,{method:u16(pos+10),size:u32(pos+24),length:u32(pos+20),offset:u32(pos+42)});
    pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32);
  }
  async function readEntry(path){
    const e=entries.get(path);if(!e)return null;
    const start=e.offset+30+u16(e.offset+26)+u16(e.offset+28);
    let blob=new Blob([bytes.subarray(start,start+e.length)]);
    if(e.method===8){
      const reader=blob.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),parts=[];
      for(;;){const {value,done}=await reader.read();if(done)break;parts.push(value);}
      blob=new Blob(parts);
    }
    return blob;
  }
  const manifests=[...entries.keys()].filter(n=>/(^|\/)sprite-manifest\.json$/.test(n));
  if(manifests.length!==1)throw new Error(choose("Expected 1 sprite-manifest.json, found "+manifests.length+".","Se esperaba 1 sprite-manifest.json, se encontraron "+manifests.length+"."));
  const manifest=JSON.parse(await (await readEntry(manifests[0])).text());
  if(!manifest?.id||!manifest?.label)throw new Error(choose("Manifest is missing id or label.","Al manifiesto le falta id o label."));
  const folder=manifests[0].slice(0,-"sprite-manifest.json".length);
  const m=manifest.motion;
  const expected=new Set([
    ...Object.values(manifest.clips??{}).map(c=>c?.file),
    ...[m,m?.postures,m?.health,m?.combat].flatMap(g=>Object.values(g?.sheets??{})),
    m?.victory?.file
  ].filter(Boolean));
  const missing=[...expected].filter(f=>!entries.has(folder+f));
  if(missing.length)throw new Error(choose("Missing "+missing.length+" sheet(s): "+missing.join(", "),"Faltan "+missing.length+" hoja(s): "+missing.join(", ")));
  let webpCount=0;
  const clippedSheets=[];
  const checkCanvas=document.createElement("canvas");
  const checkCtx=checkCanvas.getContext("2d",{willReadFrequently:true});
  const cellByFile=new Map();
  for(const c of Object.values(manifest.clips??{}))if(c?.file)cellByFile.set(c.file,manifest.canvas?.width??512);
  for(const [k,f] of Object.entries(m?.sheets??{}))cellByFile.set(f,m.directionalCell??m.cell??256);
  for(const group of [m?.postures,m?.health,m?.combat])for(const [k,f] of Object.entries(group?.sheets??{})){
    cellByFile.set(f,m?.special?.layouts?.[k]?.cell??m?.cell??256);
  }
  if(m?.victory?.file)cellByFile.set(m.victory.file,m.victory.cell??256);
  for(const f of expected){
    const blob=await readEntry(folder+f);
    const sig=new Uint8Array(await blob.slice(0,12).arrayBuffer());
    if(dec.decode(sig.subarray(0,4))!=="RIFF"||dec.decode(sig.subarray(8,12))!=="WEBP")throw new Error(choose("Invalid WebP header in "+f,"Cabecera WebP inválida en "+f));
    if(checkCtx && typeof createImageBitmap==="function"){
      try{
        const bmp=await createImageBitmap(new Blob([await blob.arrayBuffer()],{type:"image/webp"}));
        const cell=cellByFile.get(f)||256;
        if(bmp.width>=cell && bmp.height>=cell && bmp.width%cell===0 && bmp.height%cell===0){
          checkCanvas.width=bmp.width;checkCanvas.height=bmp.height;
          checkCtx.clearRect(0,0,bmp.width,bmp.height);
          checkCtx.drawImage(bmp,0,0);
          const data=checkCtx.getImageData(0,0,bmp.width,bmp.height).data;
          const cols=bmp.width/cell,rows=bmp.height/cell;
          let clipped=false;
          for(let r=0;r<rows && !clipped;r++)for(let c=0;c<cols && !clipped;c++){
            const x0=c*cell,y0=r*cell,x1=x0+cell-1,y1=y0+cell-1;
            for(let x=x0;x<=x1 && !clipped;x++)if(data[(y0*bmp.width+x)*4+3]>24||data[(y1*bmp.width+x)*4+3]>24)clipped=true;
            for(let y=y0;y<=y1 && !clipped;y++)if(data[(y*bmp.width+x0)*4+3]>24||data[(y*bmp.width+x1)*4+3]>24)clipped=true;
          }
          if(clipped)clippedSheets.push(f);
        }
        bmp.close?.();
      }catch{}
    }
    webpCount++;
  }
  return {id:manifest.id,label:manifest.label,webpCount,hasVictory:entries.has(folder+"victory.webp"),clippedSheets};
}
const zipInput=$("zipFile"),zipStatus=$("zipStatus");
if(zipInput&&zipStatus){
  zipInput.addEventListener("change",async()=>{
    const file=zipInput.files?.[0];if(!file)return;
    zipStatus.className="";
    zipStatus.textContent=choose("Checking ZIP package…","Verificando paquete ZIP…");
    try{
      const r=await inspectZipPackage(file);
      const warn=r.clippedSheets.length;
      zipStatus.className=warn?"zip-bad":"zip-ok";
      zipStatus.textContent=warn
        ? choose(
            `⚠ Package “${r.label}” (${r.id}) has ${r.webpCount} WebPs, but edge clipping was detected in: ${r.clippedSheets.join(", ")}.`,
            `⚠ El paquete “${r.label}” (${r.id}) tiene ${r.webpCount} WebP, pero se detectaron recortes de borde en: ${r.clippedSheets.join(", ")}.`
          )
        : choose(
            `✓ Valid package “${r.label}” (${r.id}): ${r.webpCount} WebP sheets verified with clean edges${r.hasVictory?" · includes victory.webp":""}.`,
            `✓ Paquete válido “${r.label}” (${r.id}): ${r.webpCount} hojas WebP verificadas sin cortes${r.hasVictory?" · incluye victory.webp":""}.`
          );
    }catch(err){
      zipStatus.className="zip-bad";
      zipStatus.textContent="✕ "+(err?.message||String(err));
    }
    zipInput.value="";
  });
}