"use strict";
const $=id=>document.getElementById(id);
const board=$("poseCanvas"),ctx=board.getContext("2d");
let picture=null, source=null, points={}, generation=0, detection=0, multi=false, result=null, customId=false;
function invalidate(){result=null;$("result").hidden=true;$("feedback").textContent="";}
function invalidatePose(){invalidate();$("complete").checked=false;}
function message(s){$("status").textContent=s;}
function updateParts(){
  const selected=$("joint").value;
  $("joint").replaceChildren();
  for(const [key,label] of ANATOMY){
    const p=points[key],state=p?(p.hidden?"oculta":p.source==="manual"?"ajustada":p.source==="guía"?"de la guía":"detectada"):"pendiente";
    $("joint").add(new Option(label+" · "+state,key));
  }
  if(selected)$("joint").value=selected;
  $("count").textContent=Object.keys(points).length+" de "+ANATOMY.length+" referencias situadas o identificadas como ocultas.";
  $("occlude").disabled=FRAME_REQUIRED.has($("joint").value);
  $("activeJoint").textContent="Punto seleccionado · "+$("joint").selectedOptions[0].text;
  draw();
}
function draw(){
  if(!picture)return;
  ctx.clearRect(0,0,board.width,board.height);ctx.drawImage(picture,0,0,board.width,board.height);
  const scale=Math.max(board.width,board.height)/570;
  ctx.lineWidth=Math.max(.7,2*scale);ctx.strokeStyle="#52e1ad";
  for(const [a,b] of BONES){
    const p=points[a],q=points[b];if(!p||!q||p.hidden||q.hidden)continue;
    ctx.beginPath();ctx.moveTo(p.x*board.width,p.y*board.height);ctx.lineTo(q.x*board.width,q.y*board.height);ctx.stroke();
  }
  for(const [key,p] of Object.entries(points)){
    if(p.hidden)continue;
    const active=key===$("joint").value;
    ctx.fillStyle=active?"#ffca53":"#f4ffe6";ctx.strokeStyle="#173f35";
    ctx.beginPath();ctx.arc(p.x*board.width,p.y*board.height,(active?6:3.7)*scale,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
}
function nextMissing(){
  const missing=ANATOMY.find(([key])=>!points[key]);
  if(missing)$("joint").value=missing[0];
  updateParts();
}
function setPoint(x,y,advance){
  if(!picture || multi)return;
  const norm=v=>+Math.max(0,Math.min(1,v)).toFixed(4);
  points[$("joint").value]={x:norm(x),y:norm(y),source:"manual"};invalidatePose();
  if(advance)nextMissing();else updateParts();
}
board.onclick=e=>{const b=board.getBoundingClientRect();setPoint((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height,true);};
board.onkeydown=e=>{
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!delta)return;
  e.preventDefault();const p=points[$("joint").value];setPoint((p?.x??.5)+delta[0]/board.width*(e.shiftKey?8:1),(p?.y??.5)+delta[1]/board.height*(e.shiftKey?8:1),false);
};
$("joint").onchange=updateParts;
$("occlude").onclick=()=>{const key=$("joint").value;if(multi||FRAME_REQUIRED.has(key))return;points[key]={hidden:true,source:"manual"};invalidatePose();nextMissing();};
async function analyze(){
  if(!picture)return;
  const sequence=++detection,revision=generation,img=picture;
  message("Analizando la postura… Puedes empezar a colocar puntos sobre la figura.");
  try{
    const answer=await detectAnatomy(img);
    if(sequence!==detection||revision!==generation)return;
    if(answer.count>1){multi=true;invalidatePose();message("Se detectaron varias figuras. Elige una imagen que contenga solo el personaje completo.");return;}
    for(const [key,p] of Object.entries(answer.points))if(!points[key])points[key]=p;
    if(answer.count===1){invalidatePose();message("Postura propuesta. Coloca la coronilla y los puntos pendientes; corrige cualquier apoyo o mano desplazados.");}
    else message("El detector no reconoció una figura. Puedes marcar la anatomía directamente sobre la ilustración.");
    nextMissing();
  }catch{
    if(sequence===detection&&revision===generation)message("Detección automática no disponible. Puedes situar cada parte sobre la figura o volver a intentar con conexión.");
  }
}
$("retry").onclick=analyze;
async function loadImage(url,filename,revoke=false,example=false){
  const revision=++generation;detection++;picture=null;points={};source=null;multi=false;invalidatePose();
  $("review").hidden=true;board.hidden=true;$("activeJoint").hidden=true;$("demoOriginal").hidden=true;$("placeholder").hidden=false;message("Abriendo imagen…");
  const img=new Image();img.src=url;
  try{
    await img.decode();if(revision!==generation)return;
    picture=img;source={filename,width:img.naturalWidth,height:img.naturalHeight};
    const scale=Math.min(1,980/Math.max(source.width,source.height));
    board.width=Math.max(1,Math.round(source.width*scale));board.height=Math.max(1,Math.round(source.height*scale));
    $("placeholder").hidden=true;board.hidden=false;$("activeJoint").hidden=false;$("review").hidden=false;
    const name=filename.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ");
    $("name").value=name.slice(0,90);customId=false;updateId();
    if(example){
      // Coordinates reviewed on the specific bundled 512 px artwork.
      const sample={crown:[244,21],head:[245,124],torso:[237,206],pelvis:[237,279],
        shoulderL:[299,167],elbowL:[308,230],wristL:[328,224],handL:[342,225],hipL:[264,279],kneeL:[275,377],ankleL:[283,449],footL:[291,483],
        shoulderR:[178,164],elbowR:[155,240],wristR:[147,291],handR:[149,310],hipR:[210,282],kneeR:[207,380],ankleR:[199,449],footR:[192,484]};
      for(const [key,[x,y]] of Object.entries(sample))points[key]={x:x/512,y:y/512,source:"guía"};
      $("name").value="Luma Vale";updateId();
      message("Ejemplo con puntos revisados sobre esta ilustración de Luma. Puedes ajustarlos o volver a detectar.");
      $("demoOriginal").hidden=false;
    }
    updateParts();nextMissing();if(!example)await analyze();
  }catch{if(revision===generation)message("No se pudo leer la imagen. Prueba con un archivo PNG, JPG o WebP.");}
  finally{if(revoke)URL.revokeObjectURL(url);}
}
$("file").onchange=()=>{const f=$("file").files[0];if(!f)return;if(!["image/png","image/jpeg","image/webp"].includes(f.type)){message("Elige un archivo PNG, JPG o WebP.");return;}loadImage(URL.createObjectURL(f),f.name,true);};
$("demo").onclick=()=>loadImage("assets/luma.webp","luma.webp",false,true);
function updateId(){if(!customId)$("pid").value=$("name").value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"").slice(0,80);}
$("name").oninput=()=>{updateId();invalidate();};$("pid").oninput=()=>{customId=true;invalidate();};
for(const id of ["grip","format","variation","complete"])$(id).addEventListener("input",invalidate);
function checkedRequest(){
  if(!source||multi)throw Error("Carga una imagen de un solo personaje de cuerpo entero.");
  const missing=ANATOMY.filter(([k])=>!points[k]);
  if(missing.length)throw Error("Completa estos puntos en la ilustración: "+missing.map(p=>p[1]).join(", ")+".");
  for(const key of FRAME_REQUIRED){
    const p=points[key];if(p.hidden||p.x<=0||p.x>=1||p.y<=0||p.y>=1)throw Error("La coronilla y las dos suelas deben verse dentro de la imagen. Usa una referencia con margen.");
  }
  if(!$("complete").checked)throw Error("Confirma el encuadre y la posición de los puntos al terminar la revisión.");
  return makeRequest({id:$("pid").value.trim(),name:$("name").value,format:$("format").value,variation:$("variation").value,source,points,grip:$("grip").value.trim()});
}
$("generate").onclick=()=>{invalidate();try{result=checkedRequest();$("command").value=makeCommand(result);$("result").hidden=false;$("feedback").textContent="Pedido listo. El comando también incluye las hojas, los tamaños y el manifiesto.";}catch(e){$("feedback").textContent=e.message;}};
function save(text,name,type){
  const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
$("copy").onclick=async()=>{if(!result)return;try{await navigator.clipboard.writeText($("command").value);$("feedback").textContent="Comando copiado.";}catch{$("command").select();$("feedback").textContent=document.execCommand("copy")?"Comando copiado.":"Texto seleccionado. Usa Ctrl+C para copiar.";}};
$("txt").onclick=()=>result&&save($("command").value,result.manifest.id+"-pedido.txt","text/plain;charset=utf-8");
$("json").onclick=()=>result&&save(JSON.stringify(result,null,2),result.manifest.id+"-ficha.json","application/json");
$("manifest").onclick=()=>result&&save(JSON.stringify(result.manifest,null,2),"sprite-manifest.json","application/json");
let zipRevision=0;
$("zip").onchange=async()=>{const f=$("zip").files[0];if(!f)return;const rev=++zipRevision;$("zipmsg").textContent="Revisando paquete…";try{const msg=await checkZip(f,$("pid").value.trim());if(rev===zipRevision)$("zipmsg").textContent=msg;}catch(e){if(rev===zipRevision)$("zipmsg").textContent=e.message;}};
