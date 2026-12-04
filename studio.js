"use strict";
const $=id=>document.getElementById(id);
const board=$("poseCanvas"),ctx=board.getContext("2d");
let picture=null, source=null, points={}, generation=0, detection=0, multi=false, result=null, customId=false;
function invalidate(){result=null;notices.delete("feedback");$("result").hidden=true;$("feedback").textContent="";}
function invalidatePose(){invalidate();$("complete").checked=false;}
function message(key){notice("status",key);}
function updateParts(){
  const selected=$("joint").value;
  $("joint").replaceChildren();
  for(const [key] of ANATOMY){
    const p=points[key],state=p?(p.hidden?choose("hidden","oculta"):p.source==="manual"?choose("adjusted","ajustada"):p.source==="guide"?choose("from guide","de la guía"):choose("detected","detectada")):choose("pending","pendiente");
    $("joint").add(new Option(jointName(key)+" · "+state,key));
  }
  if(selected)$("joint").value=selected;
  $("count").textContent=translated("count",Object.keys(points).length,ANATOMY.length);
  $("occlude").disabled=FRAME_REQUIRED.has($("joint").value);
  $("activeJoint").textContent=translated("selected",$("joint").selectedOptions[0].text);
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
  message("analyzing");
  try{
    const answer=await detectAnatomy(img);
    if(sequence!==detection||revision!==generation)return;
    if(answer.count>1){multi=true;invalidatePose();notice("feedback","multiple");message("multiple");return;}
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
async function loadImage(url,filename,revoke=false,example=false){
  const revision=++generation;detection++;picture=null;points={};source=null;multi=false;invalidatePose();
  $("review").hidden=true;board.hidden=true;$("activeJoint").hidden=true;$("demoOriginal").hidden=true;$("placeholder").hidden=false;message("imageLoading");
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
      for(const [key,[x,y]] of Object.entries(sample))points[key]={x:x/512,y:y/512,source:"guide"};
      $("name").value="Luma Vale";updateId();
      message("example");
      $("demoOriginal").hidden=false;
    }
    updateParts();nextMissing();if(!example)void analyze();
  }catch{if(revision===generation)message("readImage");}
  finally{if(revoke)URL.revokeObjectURL(url);}
}
$("file").onchange=()=>{const f=$("file").files[0];if(!f)return;if(!["image/png","image/jpeg","image/webp"].includes(f.type)){message("fileType");return;}opening=loadImage(URL.createObjectURL(f),f.name,true);};
$("demo").onclick=()=>opening=loadImage("assets/luma.webp","luma.webp",false,true);
function updateId(){if(!customId)$("pid").value=$("name").value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"").slice(0,80);}
$("name").oninput=()=>{updateId();invalidate();};$("pid").oninput=()=>{customId=true;invalidate();};
for(const id of ["grip","format","variation","complete"])$(id).addEventListener("input",invalidate);
function checkedRequest(){
  if(multi)throw problem("multiple");
  if(!source)throw problem("oneFigure");
  const missing=ANATOMY.filter(([k])=>!points[k]);

  for(const key of FRAME_REQUIRED){
    const p=points[key];if(p && (p.hidden||p.x<=0||p.x>=1||p.y<=0||p.y>=1))throw problem("cropped");
  }
  const reviewed=$("complete").checked && missing.length===0;
  return makeRequest({id:$("pid").value.trim(),name:$("name").value,format:$("format").value,variation:$("variation").selectedOptions[0].text,source,points,reviewed,grip:$("grip").value.trim()});
}
function generate(focusResult=true){
  invalidate();
  try{
    result=checkedRequest();
    $("command").value=makeCommand(result);
    $("result").hidden=false;
    notice("feedback",result.reviewed?"ready":"draftReady");
    if(focusResult){$("command").focus();$("command").scrollIntoView({block:"nearest"});}
  }catch(e){
    notice("feedback",e.key??"buildError",...(e.args??[]));
    if(focusResult)$("feedback").scrollIntoView({block:"nearest"});
  }
}
function buildFromCurrentReference(){
  if(source)return generate();
  const request=opening;
  request.then(()=>{if(request===opening)generate();});
}
$("generate").onclick=buildFromCurrentReference;
$("buildLink").addEventListener("click",buildFromCurrentReference);
function save(text,name,type){
  const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
$("copy").onclick=async()=>{if(!result)return;try{await navigator.clipboard.writeText($("command").value);notice("feedback","copied");}catch{$("command").select();notice("feedback",document.execCommand("copy")?"copied":"copyManually");}};
$("txt").onclick=()=>result&&save($("command").value,result.manifest.id+choose("-prompt.txt","-pedido.txt"),"text/plain;charset=utf-8");
$("json").onclick=()=>result&&save(JSON.stringify(result,null,2),result.manifest.id+choose("-request.json","-ficha.json"),"application/json");
$("manifest").onclick=()=>result&&save(JSON.stringify(result.manifest,null,2),"sprite-manifest.json","application/json");
let zipRevision=0;
$("zip").onchange=async()=>{
  const file=$("zip").files[0];if(!file)return;
  const revision=++zipRevision;notice("zipmsg","checking");
  try{const {id,count}=await checkZip(file,$("pid").value.trim());if(revision===zipRevision)notice("zipmsg","zipOK",id,count);}
  catch(e){if(revision===zipRevision)notice("zipmsg",e.key??"badZip",...(e.args??[]));}
};
const preview=$("motionPreview");
const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
let paused=reduced.matches;
function refreshPreview(){
  const style=$("format").value, overhead=style==="vtt";
  const file="luma-"+style+"-walk.webp";
  preview.dataset.style=style;
  if($("walkStrip").getAttribute("src")!=="assets/"+file)$("walkStrip").src="assets/"+file;
  $("walkGuide").href="assets/"+file;$("walkGuide").download=file;
  $("angleLabel").hidden=overhead;$("previewAngle").hidden=overhead;
  preview.querySelector(".frame-window").style.setProperty("--row",overhead?"0":$("previewAngle").value);
  preview.classList.toggle("paused",paused);
  $("playback").textContent=paused?choose("Play","Reproducir"):choose("Pause","Pausar");
}
$("playback").onclick=()=>{paused=!paused;refreshPreview();};
$("previewAngle").onchange=refreshPreview;
$("format").addEventListener("change",()=>{invalidate();refreshPreview();});
reduced.addEventListener("change",e=>{paused=e.matches;refreshPreview();});
refreshPreview();
let opening=loadImage("assets/luma.webp","luma.webp",false,true);
bindLanguage(()=>{
  if(picture)updateParts();
  if(result)generate(false);
  refreshPreview();
});
