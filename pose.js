const ANATOMY = [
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
const FRAME_REQUIRED = new Set(["crown","footL","footR"]);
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
  for(const [key,,indices] of ANATOMY){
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
const BONES=[["head","torso"],["torso","pelvis"]];
for(const side of ["L","R"])for(const [a,b] of [["torso","shoulder"],["shoulder","elbow"],["elbow","wrist"],["wrist","hand"],["pelvis","hip"],["hip","knee"],["knee","ankle"],["ankle","foot"]]){
  BONES.push([["torso","pelvis"].includes(a)?a:a+side,b+side]);
}
