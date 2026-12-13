let ANATOMY = [
  ["crown","Coronilla",[]],["head","Cabeza (centro del rostro)",[0,7,8]],
  ["torso","Centro del torso",[11,12,23,24]],["pelvis","Centro de la cadera",[23,24]]
];
for (const [side,word,delta] of [["L","izq.",0],["R","der.",1]]) {
  for (const [key,label,indices] of [
    ["shoulder","Hombro",[11]],["elbow","Codo",[13]],["wrist","Muñeca",[15]],
    ["hand","Centro de la mano",[15,17,19]],["hip","Cadera",[23]],["knee","Rodilla",[25]],
    ["ankle","Tobillo",[27]],["foot","Pie (apoyo de la suela)",[29,31]]]) {
    ANATOMY.push([key+side,label+" "+word,indices.map(i=>i+delta)]);
  }
}
const englishJoints=["Crown","Head (center of face)","Center of torso","Center of pelvis","Left shoulder","Left elbow","Left wrist","Left hand (center)","Left hip","Left knee","Left ankle","Left foot (sole contact)","Right shoulder","Right elbow","Right wrist","Right hand (center)","Right hip","Right knee","Right ankle","Right foot (sole contact)"];
const jointLabels=new Map(ANATOMY.map(([key,es],i)=>[key,[englishJoints[i],es]]));
function jointName(key){return choose(...jointLabels.get(key));}
let FRAME_REQUIRED = new Set(["crown","footL","footR"]);
let detectorPromise;
async function detectAnatomy(image) {
  if (!detectorPromise) {
    detectorPromise=(async()=>{
      const base="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";
      const {FilesetResolver,PoseLandmarker}=await import(base+"/vision_bundle.mjs");
      const wasm=await FilesetResolver.forVisionTasks(base+"/wasm");
      return PoseLandmarker.createFromOptions(wasm,{baseOptions:{
        modelAssetPath:"https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",delegate:"CPU"
      },runningMode:"IMAGE",numPoses:2});
    })().catch(error=>{detectorPromise=null;throw error;});
  }
  const detector=await detectorPromise;
  const src=document.createElement("canvas"), scale=Math.min(1,1100/Math.max(image.naturalWidth,image.naturalHeight));
  src.width=Math.max(1,Math.round(image.naturalWidth*scale));src.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=src.getContext("2d");ctx.fillStyle="#e6e2d2";ctx.fillRect(0,0,src.width,src.height);ctx.drawImage(image,0,0,src.width,src.height);
  const poses=detector.detect(src).landmarks;
  return {count:poses.length,points:poses.length===1?mapLandmarks(poses[0]):{}};
}
function mapLandmarks(landmarks) {
  const points={};
  for(const [key,,indices] of humanNodes){
    if(!indices.length)continue; // The detector has no crown landmark.
    const members=indices.map(i=>landmarks[i]);
    if(members.some(p=>!p||p.x<=0||p.x>=1||p.y<=0||p.y>=1))continue;
    const confidence=Math.min(...members.map(p=>p.visibility??0));
    if(confidence<.65)continue;
    const mean=axis=>members.reduce((sum,p)=>sum+p[axis],0)/members.length;
    points[key]={x:+mean("x").toFixed(4),y:+mean("y").toFixed(4),source:"detector",visibility:+confidence.toFixed(2)};
  }
  return points;
}
let BONES=[["head","torso"],["torso","pelvis"]];
for(const side of ["L","R"])for(const [a,b] of [["torso","shoulder"],["shoulder","elbow"],["elbow","wrist"],["wrist","hand"],["pelvis","hip"],["hip","knee"],["knee","ankle"],["ankle","foot"]]){
  BONES.push([["torso","pelvis"].includes(a)?a:a+side,b+side]);
}

const humanNodes=ANATOMY, humanBones=BONES, humanRequired=FRAME_REQUIRED;
const humanChains=[["shoulder","elbow","wrist","hand"],["hip","knee","ankle","foot"]];
let activeChains=humanChains,bodyProfile="humanoid";
function creatureGuide(profile){
  const winged=profile.startsWith("winged"),four=profile!=="winged-two";
  const marks=[],bones=[],chains=[];
  function mark(id,en,es,x,y){
    jointLabels.set(id,[en,es]);marks.push([id,x,y]);
  }
  function join(...ids){for(let i=1;i<ids.length;i++)bones.push([ids[i-1],ids[i]]);}
  mark("crown","Crown","Coronilla",215,113);
  mark("muzzle","Snout or beak tip","Punta del hocico o pico",199,211);
  mark("neckBase","Neck base","Base del cuello",239,217);
  mark("ribcage","Rib cage","Caja torácica",255,267);
  mark("pelvis","Pelvis","Pelvis",314,259);
  join("muzzle","crown","neckBase","ribcage","pelvis");
  function pair(center,parts){
    chains.push(parts.map(p=>p[0]));
    for(const [side,en,es,i] of [["L","Left","Izquierda",0],["R","Right","Derecha",1]]){
      const ids=[center];
      for(const [key,name,label,l,r] of parts){
        mark(key+side,en+" · "+name,es+" · "+label,...(i?r:l));ids.push(key+side);
      }
      join(...ids);
    }
  }
  pair("neckBase",[
    ["shoulder","shoulder","hombro",[291,226],[190,238]],
    ...(four?[
      ["foreElbow","foreleg elbow","codo delantero",[304,316],[182,313]],
      ["carpus","carpus","carpo",[281,398],[158,392]],
      ["foreContact","front contact","apoyo delantero",[266,449],[142,434]]
    ]:[])
  ]);
  if(winged)pair("ribcage",[
    ["wingRoot","wing root","raíz del ala",[294,190],[182,199]],
    ["wingBend","wing bend","pliegue del ala",[384,73],[105,80]],
    ["wingTip","wing tip","punta del ala",[484,197],[22,214]]
  ]);
  pair("pelvis",[
    ["hip","hip","cadera",[362,245],[250,280]],
    ["stifle","hind knee","rodilla trasera",[341,309],[220,316]],
    ["hock","hock","corvejón",[389,355],[234,359]],
    ["hindContact","rear contact","apoyo trasero",[358,411],[207,406]]
  ]);
  if(document.getElementById("hasTail").checked){
  mark("tailRoot","Tail base, if present","Base de cola, si existe",371,230);
  mark("tailTip","Tail tip, if present","Punta de cola, si existe",471,319);
  join("pelvis","tailRoot","tailTip");
  }
  ANATOMY=marks.map(([id])=>[id,jointLabels.get(id)[1],[]]);
  BONES=bones;activeChains=chains;FRAME_REQUIRED=new Set(["crown"]);
  return marks;
}
function drawGuideDiagram(marks){
  const c=document.getElementById("creatureMap").getContext("2d");
  c.clearRect(0,0,512,512);
  const coords=new Map(marks.map(([id,x,y])=>[id,[x,y]]));
  function fill(path,color){
    c.fillStyle=color;c.fill(new Path2D(path));
  }
  function line(ids,color,w){
    c.strokeStyle=color;c.lineWidth=w;c.lineCap=c.lineJoin="round";c.beginPath();
    for(const id of ids)c.lineTo(...coords.get(id));
    c.stroke();
  }
  if(coords.has("wingTipL")){
    fill("M182 199 Q150 90 105 80 Q31 110 22 214 Q62 174 93 231 Q133 196 169 260 Z","#82ae9c");
    fill("M294 190 Q323 97 384 73 Q459 101 484 197 Q438 148 411 211 Q361 177 328 242 Z","#538f83");
  }
  if(coords.has("tailRoot"))line(["tailRoot","tailTip"],"#947f5e",17);
  const limb=(side,color)=>{for(const chain of activeChains)if(chain.length>3){
    line(chain.map(key=>key+side),color,26);
    const [x,y]=coords.get(chain.at(-1)+side);
    c.beginPath();c.ellipse(x,y,23,11,-.13,0,Math.PI*2);c.fillStyle=color;c.fill();
  }};
  limb("R","#8eb2a3");
  fill("M176 216 Q213 171 285 188 Q386 180 389 242 Q382 309 301 305 Q215 348 179 277 Z","#447767");
  limb("L","#335f55");
  fill("M166 155 L154 94 L199 116 Q223 108 244 119 L273 96 L257 160 Q248 199 202 218 Q161 208 166 155Z","#c2a168");
  fill("M186 201 L211 201 L199 216Z M173 165 L189 169 L182 174 Z M215 170 L237 162 L224 175 Z","#173f35");
  for(const pair of BONES)line(pair,"#f4f0d9",2);
  for(const [,x,y] of marks){c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fillStyle="#173f35";c.fill();c.strokeStyle="#fff";c.lineWidth=1.5;c.stroke();}
}
