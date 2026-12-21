import {assetPath} from "./models.js";
import { hasActiveRage, rageFrame } from "./rage.js";
import { MODULE_ID } from "./constants.js";
import { activePosture, breathingFrame, statusFrame } from "./posture.js";
import { breathAmount, neutralFrame } from "./neutral-idle.js";

import { observeHealth, healthFrame } from "./health.js";

const directions = ["e","se","s","sw","w","nw","n","ne"];
export function facing(dx, dy) {
  return directions[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
}
export function facingFromRotation(angle) {
  if (!Number.isFinite(angle)) return null;
  const order=["s","sw","w","nw","n","ne","e","se"];
  return order[((Math.round(angle/45)%8)+8)%8];
}
const waitTime = () => 4000 + Math.random()*10000;

const beats={melee:[110,70,120,110],ranged:[130,75,95,110],magic:[140,120,190,150],dodge:[85,75,125,125,110]};
// Only adapt known stock timings. Keep bespoke rhythms and overhead clips.
function stockTiming(clip) {
  const kind=clip.sheet?.startsWith("magic")?"magic":clip.sheet;
  const defaults={melee:[102],ranged:[102],magic:[150],dodge:[99,106,115]};
  if(!defaults[kind]?.includes(clip.frameMs) || beats[kind].length!==clip.frames.length) return;
  if(clip.frameDurationsMs && !clip.frameDurationsMs.every?.(ms=>ms===clip.frameMs)) return;
  return beats[kind];
}
export function combatFrame(clip,elapsed,cantrip=false) {
  const values=stockTiming(clip) ?? clip.frameDurationsMs;
  const custom=Array.isArray(values) && values.length===clip.frames.length &&
    values.every(ms=>Number.isFinite(ms) && ms>0);
  if(!custom) {
    const ms=cantrip ? 105 : clip.frameMs;
    return Math.floor(elapsed/ms);
  }
  const multiplier=cantrip ? 0.7 : 1;
  let end=0;
  for(let i=0;i<values.length;i++) {
    end+=values[i]*multiplier;
    if(elapsed<end) return i;
  }
  return values.length;
}

function travelDirection(dx,dy,previous) {
  const prior=directions.indexOf(previous);
  const delta=Math.atan2(dy,dx)-prior*Math.PI/4;
  return prior>=0 && Math.cos(delta)>=Math.cos(31.5*Math.PI/180) ? previous : facing(dx,dy);
}

// Phase is measured in complete strides. It survives direction and stealth changes.
function advanceStride(p,spec,dt,dist,grid,first) {
  const gait=spec.gait;
  const stealth=p.marked?.id==="hiding" && spec.special?.crouchWalk;
  const overhead=spec.neutralIdle?.directionalBreathing;
  const length=stealth ? gait?.stealthCells : gait?.strideCells;
  const cells=Number.isFinite(length) && length>0 ? length : stealth ? .85 : overhead ? 1.05 : 1.15;
  const base=(stealth ? spec.special.crouchCycleMs : spec.walkCycleMs) || 488;
  const fastest=stealth?580:520,slowest=stealth?1200:950;
  if(first || !Number.isFinite(p.rate)) {p.stridePhase=0;p.rate=1/base;p.debt=0;}
  if(!(dt>0) || dt>180) return;
  const desired=grid>0 ? dist/grid/cells : dt/base;
  const rate=Math.max(1/slowest,Math.min(1/fastest,desired/dt));
  p.rate+=(rate-p.rate)*(1-Math.exp(-dt/70));
  // Repay small acceleration differences without storing a backlog after a sprint.
  const advance=Math.max(dt/slowest,Math.min(dt/fastest,dt*p.rate+p.debt*(1-Math.exp(-dt/80))));
  p.debt=Math.max(-.06,Math.min(.06,p.debt+dt*rate-advance));
  p.stridePhase=(p.stridePhase+advance)%1;
}

export function sample(pose, x, y, now, spec, pathActive=false, gridSize=0) {
  const dx=x-pose.x, dy=y-pose.y, distance=Math.hypot(dx,dy);
  const dt=now-(pose.tickAt ?? now);
  pose.tickAt=now;
  const gap=now-pose.moved;
  const jump=gridSize>0 && distance>gridSize*1.5 && !pathActive;
  const moving=distance>=0.35;
  if (moving) {
    pose.x=x;
    pose.y=y;
    const continuous=pose.walking && gap<=180 && dt<=180 && !jump;
    if(!continuous) pose.start=now;
    pose.landing=null;
    pose.intent=(pose.intent ?? 0)+1;
    if(!jump) advanceStride(pose,spec,continuous?gap:dt,distance,gridSize,!continuous);
    pose.dir=travelDirection(dx,dy,continuous?pose.dir:null);
    if (Math.abs(dx) > 0.02) pose.healthFacingWest=dx < 0;
    if (pose.dir.includes("n")) pose.restDir="n";
    if (pose.dir.includes("s")) pose.restDir="s";
    pose.stoppedDir=pose.dir;
    pose.moved=jump ? now-200 : now;
    pose.rearSince=pose.dir.includes("n") ? now : null;
    pose.gesture=null;
    pose.next=null;
  }
  // One short landing window also bridges repeated key presses.
  const stopped=now-pose.moved;
  pose.walking=!jump && (moving || pose.walking===true) && stopped<=(pathActive?165:110);
  if (pose.walking) {
    pose.breathFacing=null;
    pose.rest=null;
    const count=spec.walk.length;
    if(!moving && !pathActive && stopped>24 && count===8) {
      // Only complete a nearby contact. A distant contact would rush through
      // several poses while the token is already stationary.
      const phase=pose.stridePhase ?? 0;
      const contact=Math.ceil(phase*2)/2;
      pose.landing ??= {phase,end:contact-phase<=.19 ? contact : phase};
      const {phase:start,end}=pose.landing;
      const t=Math.min(1,(stopped-24)/65);
      pose.stridePhase=(start+(end-start)*t*(2-t))%1;
    }
    return spec.walk[Math.floor((pose.stridePhase ?? 0)*count+1e-8)%count];
  }
  if (spec.postures && now-pose.moved >= 5000 && pose.stoppedDir) {
    const target=pose.restDir ?? "s";
    const horizontal=["e","w"].includes(pose.stoppedDir);
    const turningTo=horizontal && now-pose.moved<5190 ? target+pose.stoppedDir : target;
    if (pose.dir!==turningTo) {pose.gesture=null;pose.next=null;}
    pose.dir=turningTo;
  }
  if (pose.dir.includes("n") && pose.rearSince == null) pose.rearSince=now;
  if (pose.dir.includes("n") && now-pose.rearSince >= 60000) {
    pose.dir="s";
    pose.stoppedDir="s";
    pose.restDir="s";
    pose.rearSince=null;
    pose.gesture=null;
    pose.next=null;
    pose.rest=null;
  }
  if (pose.next === null) pose.next=now+waitTime();
  if (spec.neutralIdle?.directionalBreathing) {
    if (pose.breathFacing!==pose.dir) {
      pose.breathFacing=pose.dir;
      pose.directionalBreathStart=now;
    }
    const elapsed=now-pose.directionalBreathStart;
    const level=Math.round(3*breathAmount(elapsed,pose.breathPeriod));
    return spec.idle+level;
  }
  if (spec.neutralIdle) return spec.idle;
  if (!pose.gesture && now >= pose.next) {
    const index=Math.floor(Math.random()*spec.gestures.length);
    pose.gesture={frames:spec.gestures[index],start:now,duration:[1550,1900,1300][index]};
  }
  const g=pose.gesture;
  if (g) {
    const phase=(now-g.start)/g.duration;
    if (phase>=1) { pose.gesture=null; pose.next=now+waitTime(); }
    else {
      const seq=[0,1,1,1,0];
      // Two small hand beats during the wave.
      const beats=g.frames===spec.gestures[1] ? [0,1,1,0,1,1,0] : seq;
      return g.frames[beats[Math.floor(phase*beats.length)]];
    }
  }
  return spec.idle;
}

function usable(texture) {
  if (!texture || texture === PIXI.Texture.EMPTY || texture.destroyed || texture.valid === false) return false;
  const source=texture.baseTexture ?? texture.source;
  return !!source && !source.destroyed && source.valid !== false;
}

function clearAim(pose) {
  const saved=pose?.aim;
  if (!saved) return;
  if (!saved.mesh.destroyed && saved.mesh.rotation===saved.applied) saved.mesh.rotation=saved.original;
  pose.aim=null;
}

export function finishFacing(p,t,queued,now) {
  if(!queued.shown || !queued.target || p.walking || p.intent!==queued.intent ||
     queued.key.startsWith("dodge") || p.spec.actionFacing==="overhead-south") return false;
  const target=canvas.scene?.tokens?.get(queued.target);
  const to=target?.object?.center,from=t.center;
  if(!from || !to || target.hidden || target.object.visible===false) return false;
  const dx=to.x-from.x,dy=to.y-from.y;
  if(!Number.isFinite(dx+dy) || Math.hypot(dx,dy)<.35) return false;
  const dir=facing(dx,dy);
  p.dir=p.stoppedDir=dir;
  p.restDir=dir.includes("n")?"n":"s";
  p.rearSince=dir.includes("n") ? now : null;
  p.healthFacingWest=dx<0;
  p.moved=now;p.rest=null;p.gesture=null;p.next=null;
  return true;
}

function applyAim(pose,token,targetId) {
  const target=targetId && canvas.scene.tokens.get(targetId);
  const from=token.center,to=target?.object?.center;
  if (!from || !to || target.hidden || (from.x===to.x && from.y===to.y)) {clearAim(pose);return;}
  if (pose.aim?.mesh!==token.mesh) clearAim(pose);
  const angle=Math.atan2(to.y-from.y,to.x-from.x)-Math.PI/2;
  if (!pose.aim) pose.aim={mesh:token.mesh,original:token.mesh.rotation};
  token.mesh.rotation=angle;
  pose.aim.applied=angle;
}


function drawContactShadow(gfx, rx, ry, alpha) {
  gfx.clear();
  if (alpha <= 0.01) return;
  if (typeof gfx.ellipse === "function" && typeof gfx.fill === "function") {
    // PIXI v8 (Foundry v13/v14)
    gfx.ellipse(0, 0, rx * 1.18, ry * 1.25).fill({ color: 0x000000, alpha: alpha * 0.42 });
    gfx.ellipse(0, 0, rx * 0.82, ry * 0.85).fill({ color: 0x000000, alpha: alpha * 0.72 });
  } else {
    // PIXI v7 (Foundry v12)
    gfx.beginFill(0x000000, alpha * 0.42);
    gfx.drawEllipse(0, 0, rx * 1.18, ry * 1.25);
    gfx.endFill();
    gfx.beginFill(0x000000, alpha * 0.72);
    gfx.drawEllipse(0, 0, rx * 0.82, ry * 0.85);
    gfx.endFill();
  }
}

function removeShadow(pose) {
  const s = pose?.shadow;
  if (!s) return;
  if (!s.destroyed) {
    s.parent?.removeChild(s);
    s.destroy();
  }
  pose.shadow = null;
  pose.shadowKey = null;
}

function updateContactShadow(t, pose, postureId, isDown) {
  // Only render tabletop contact shadow for Oblique tokens (not 90-deg overhead)
  if (!pose?.spec || pose.spec.neutralIdle?.directionalBreathing) {
    removeShadow(pose);
    return;
  }
  const mesh = t.mesh;
  const parent = mesh?.parent;
  if (!mesh || mesh.destroyed || !parent || t.visible === false || t.document.hidden && !game.user.isGM) {
    if (pose.shadow && !pose.shadow.destroyed) pose.shadow.visible = false;
    return;
  }
  if (!pose.shadow || pose.shadow.destroyed) {
    const g = new PIXI.Graphics();
    g.eventMode = "none";
    g.interactive = false;
    g.zIndex = (mesh.zIndex ?? 0) - 1;
    pose.shadow = g;
  }
  const g = pose.shadow;
  if (g.parent !== parent) {
    const idx = parent.getChildIndex(mesh);
    parent.addChildAt(g, Math.max(0, idx));
  } else {
    const mIdx = parent.getChildIndex(mesh);
    const gIdx = parent.getChildIndex(g);
    if (gIdx > mIdx) parent.setChildIndex(g, Math.max(0, mIdx));
  }
  const w = t.w || (canvas.grid?.size ?? 100);
  const h = t.h || w;
  const air = ["flying", "hovering", "falling"].includes(postureId);
  const ground = isDown || ["prone", "dead", "dead-outline", "unconscious", "stable", "sleeping"].includes(postureId);
  const ghostly = ["ethereal", "invisible"].includes(postureId);

  const rx = Math.round(w * (air ? 0.21 : ground ? 0.36 : 0.29));
  const ry = Math.round(h * (air ? 0.08 : ground ? 0.14 : 0.105));
  const baseAlpha = ghostly ? 0.10 : air ? 0.22 : ground ? 0.26 : 0.38;
  const alpha = baseAlpha * (mesh.alpha ?? 1);
  const key = `${rx}:${ry}:${alpha.toFixed(2)}`;
  if (pose.shadowKey !== key) {
    drawContactShadow(g, rx, ry, alpha);
    pose.shadowKey = key;
  }
  // Anchor shadow right under the token's planted boots on the grid square
  const footOffsetY = air ? h * 0.44 : ground ? h * 0.36 : h * 0.39;
  g.x = mesh.x;
  g.y = mesh.y + footOffsetY;
  g.visible = mesh.visible && alpha > 0.01;
}

function restore(t,pose) {
  clearAim(pose);
  removeShadow(pose);
  if (!pose?.last || t.mesh?.texture !== pose.last) return;
  const base=usable(pose.original) ? pose.original : t.texture;
  if (usable(base)) t.mesh.texture=base;
}

export async function loadFrames(path, spec) {
  const image=new Image();
  await new Promise((resolve,reject)=>{
    image.onload=resolve;
    image.onerror=()=>reject(new Error("No se pudo cargar "+path));
    image.src=foundry.utils.getRoute?.(path) ?? path;
  });
  if (!Number.isSafeInteger(spec.cell) || spec.cell<1 || !Number.isSafeInteger(spec.columns) ||
      spec.columns<1 || image.width!==spec.columns*spec.cell || image.height%spec.cell!==0 || (spec.rows!=null && image.height!==spec.rows*spec.cell)) {
    throw new Error("La cuadrícula del manifiesto no coincide con la hoja: "+path);
  }
  const atlas=PIXI.Texture.from(image);
  const frames=[];
  Object.defineProperty(frames,"atlas",{value:atlas,writable:true});
  const frameCount=(image.width/spec.cell)*(image.height/spec.cell);
  // A transparent cell still produces a valid PIXI texture. Detect completely
  // empty cells so the last visible pose remains on the token during playback.
  // If pixel access is unavailable (e.g. a cross-origin image), preserve the
  // previous behavior instead of blocking the entire character.
  let pixels=null;
  try {
    const canvas=document.createElement("canvas");
    canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    pixels=ctx.getImageData(0,0,image.width,image.height).data;
  } catch(error) { console.warn("[Mestari] No se pudo comprobar el alfa de",path,error); }
  for (let i=0;i<frameCount;i++) {
    if(pixels) {
      const left=(i%spec.columns)*spec.cell,top=Math.floor(i/spec.columns)*spec.cell;
      let visible=false, coverage=0;
      for(let y=top;y<top+spec.cell && !visible;y++) {
        for(let x=left;x<left+spec.cell;x++) {
          if(pixels[(y*image.width+x)*4+3]>=32 && ++coverage>=Math.max(1,spec.cell*spec.cell*.001)) {visible=true;break;}
        }
      }
      if(!visible) {frames.push(null);continue;}
    }
    const frame=new PIXI.Rectangle((i%spec.columns)*spec.cell,Math.floor(i/spec.columns)*spec.cell,spec.cell,spec.cell);
    const orig=new PIXI.Rectangle(0,0,512,512);
    const texture=PIXI.BaseTexture ? new PIXI.Texture(atlas.baseTexture,frame) : new PIXI.Texture({source:atlas.source,frame,orig});
    texture.orig=orig;
    frames.push(texture);
  }
  return frames;
}

// Subtextures share a source. Only dispose the atlas created for this bank.
function disposeFrames(frames) {
  if(!frames?.atlas)return;
  for(const f of frames) if(f && !f.destroyed)f.destroy?.(false);
  if(!frames.atlas.destroyed)frames.atlas.destroy?.(true);
  frames.atlas=null;
}
// Reuse approved art on NPC actors without changing the player manifest.
export function actorMotion(source,actor) {
  if(actor?.type!=="npc" || source.compactNPC || !source.postures?.sheets ||
      !source.sheets?.s || !source.combat?.clips?.swing || !source.neutralIdle) return source;
  const live=source.neutralIdle.orientations?.s;
  if(!live && !source.neutralIdle.directionalBreathing)return source;
  const attack=source.combat.clips.swing;
  const clips=Object.fromEntries(Object.keys(source.combat.clips).filter(k=>!k.startsWith("dodge")).map(k=>[k,attack]));
  return {...source,compactNPC:true,health:null,special:null,combat:{...source.combat,clips},
    npcRest:live ?? "s",npcBase:live?0:source.idle,npcLevels:live?source.neutralIdle.levels:4,
    neutralIdle:{orientations:{}},postures:{sheets:{...source.postures.sheets,rage:null}}};
}
export function atlasShape(spec,key) {
  if(spec.compactNPC){
    if(key==="melee")return {columns:spec.combat.clips.swing.frames.length,cell:256,rows:1};
    if(key==="s")return {columns:spec.npcLevels??4,cell:256,rows:1};
    if(key==="grouped")return {columns:3,cell:256,rows:10};
  }
  const extra=spec.postures?.sheets ?? {};
  const shape=spec.special?.layouts?.[key] ?? {
    columns:key in extra ? (key.startsWith("breath-") ? spec.columns : 3) : (spec.directionalColumns ?? spec.columns),
    cell:key in extra ? spec.cell : (spec.directionalCell ?? spec.cell)
  };
  const rows=shape.rows ?? spec.atlasRows?.[key] ?? (["control","ground","senses","vital","mind","tactics"].includes(key)?3:undefined);
  return {...shape,rows};
}
export function defeatedNPC(hp) {
  return Number.isFinite(hp?.max) && hp.max>0 && Number.isFinite(hp.value) && hp.value<=0;
}
export function startMotion(controller) {
  const entries=new Map();
  const library=new Map();
  // Read a snapshot of assigned mesh textures only when the GM opens diagnostics.
  controller.displayedFrames=()=>{
    const result=new Map();
    for(const [t,p] of entries){
      if(!p.lastSheet || !usable(p.last) || t.mesh?.texture!==p.last || !t.visible ||
         !t.mesh.visible || !t.mesh.renderable || t.mesh.worldAlpha===0) continue;
      const id=p.id;
      if(!result.has(id))result.set(id,new Map());
      result.get(id).set(p.lastSheet,p.lastIndex);
    }
    return result;
  };
  function createBank(id,spec,compact) {
    const extra=spec.postures?.sheets ?? {};
    const files={...spec.sheets,...extra,...spec.combat?.sheets,...spec.health?.sheets};
    const frames=new Map(), queue=new Set(), pending=new Set(), retryAfter=new Map();
    let loading=0,disposed=false,idleTimer;
    const retire=()=>{
      clearTimeout(idleTimer);
      queue.clear();
      idleTimer=setTimeout(()=>{
        if([...entries.values()].some(p=>p.id===id))return;
        disposed=true;queue.clear();
        for(const result of frames.values())disposeFrames(result);
        frames.clear();library.delete(id);
      },8000);
    };
    function pump() {
      while(!disposed && loading<2 && queue.size) {
        const key=queue.values().next().value;
        queue.delete(key);
        pending.add(key);
        loading++;
        const shape=atlasShape(spec,key);
        Promise.resolve().then(()=>loadFrames(assetPath(id,files[key]),shape))
          .then(result=>{if(disposed){disposeFrames(result);return;}retryAfter.delete(key);frames.set(key,result);})
          .catch(error=>{retryAfter.set(key,performance.now()+15000);console.warn("[Mestari]",key,error);})
          .finally(()=>{pending.delete(key);loading--;pump();});
      }
    }
    function request(key,urgent=false) {
      if(disposed || frames.has(key) || pending.has(key) || !files[key] || performance.now()<(retryAfter.get(key) ?? 0)) return;
      if(urgent && queue.size && queue.values().next().value!==key) {
        const waiting=[...queue];queue.clear();queue.add(key);
        for(const item of waiting)queue.add(item);
      } else queue.add(key);
      pump();
    }
    const breaths=spec.neutralIdle?.orientations ?? {s:"breath-s",n:"breath-n"};
    let upgraded=false;
    function promote(){
      if(upgraded || disposed)return;
      upgraded=true;
      for(const key of ["s",breaths.s,spec.health?.sheet,"n",breaths.n,"e","w","se","sw","ne","nw",
        spec.health?.wounds?.orientations?.s,"dodge","melee","strike","ranged"]) request(key);
      // Defer magic until the first quiet window. get() promotes any urgent clip.
      const warm=()=>{
        if(disposed || ![...entries.values()].some(p=>p.id===id)) return;
        for(const key of ["magic1","magic2","neutral-focus"]) request(key);
      };
  
        if(globalThis.requestIdleCallback) globalThis.requestIdleCallback(warm,{timeout:3500});
        else setTimeout(warm,1800);
    }
    if(compact)for(const key of ["s",breaths.s,"melee","strike"])request(key);
    else promote();
    return {promote,retire,resume(){clearTimeout(idleTimer);},failed(key){return !files[key] || retryAfter.has(key) || (frames.has(key) && !frames.get(key).some(Boolean));},get(key,index){
      const result=frames.get(key);
      if(result && index===undefined && result.some(usable)) return result;
      if(result && index===undefined && !result.some(Boolean)) return;
      if(result && index!==undefined && usable(result[index])) return result;
      if(result && index!==undefined && !result[index]) return;
      disposeFrames(result);frames.delete(key);
      request(key,true);
    }};
  }
  let ticker=null;
  function release(t) {
    const pose=entries.get(t);
    restore(t,pose);
    entries.delete(t);
    if(pose && ![...entries.values()].some(p=>p.id===pose.id))library.get(pose.id)?.retire();
    if (!entries.size && ticker) { ticker.remove(tick); ticker=null; }
  }
  function attach(t) {
    if (!t || t.isPreview) return;
    const id=t.document.getFlag(MODULE_ID,"spriteId");
    if (entries.get(t)?.id === id && id) return;
    release(t);
    if (!id) return;
    const saved=t.document.getFlag(MODULE_ID,"facing");
    const dir=directions.includes(saved?.dir) ? saved.dir : "s";
    const pose={id,dir,stoppedDir:dir,restDir:saved?.rest==="n" || dir.includes("n") ? "n" : "s",x:t.x,y:t.y,moved:-Infinity,start:0,gesture:null,next:null,actions:[]};
    // Stable per-token offsets across renders and clients.
    let seed=2166136261;
    for(const c of t.document.uuid ?? t.id ?? id) seed=Math.imul(seed^c.charCodeAt(0),16777619);
    pose.tempo=(seed & 65535)/65535;
    pose.offset=(seed>>>16)/65535;
    pose.breathPeriod=3120+Math.round(pose.tempo*160);
    pose.intent=0;
    entries.set(t,pose);
    library.get(id)?.resume();
    observeHealth(pose,t.actor ?? t.document.actor);
    controller.getManifest(id).then(manifest=>{
      if (entries.get(t)!==pose) return;
      if (!manifest?.motion) { release(t); return; }
      pose.spec=actorMotion(manifest.motion,t.actor ?? t.document.actor);
      if(pose.spec.compactNPC)pose.dir=pose.stoppedDir="s";
      if (!library.has(id)) {
        library.set(id,createBank(id,manifest.motion,pose.spec.compactNPC));
      } else if(!pose.spec.compactNPC)library.get(id).promote();
      if (!ticker && canvas.app?.ticker) { ticker=canvas.app.ticker; ticker.add(tick); }
    });
  }
  function tick() {
    const now=performance.now();
    for (const [t,p] of entries) {
      if (!p.spec || !t.mesh || t.mesh.destroyed || t.destroyed || t.visible===false) continue;
      const gridMoving=t.animationContexts?.has(t.movementAnimationName) ?? false;
      let index=p.spec.compactNPC ? (p.spec.npcBase??0)+Math.round(((p.spec.npcLevels??4)-1)*breathAmount(now,p.breathPeriod)) : sample(p,t.x,t.y,now,p.spec,gridMoving,canvas.grid?.size ?? canvas.dimensions?.size);
      let sheet=p.spec.compactNPC?(p.spec.npcRest??"s"):p.dir;
      let posture=null;
      if(p.spec.postures) {
        // Read the system's effective set, including synthetic/unlinked actors
        // and disabled or suppressed effects. No combat document is modified.
        if(now >= (p.checkAt ?? 0)) {
          const actor=t.actor ?? t.document.actor;
          let statuses=actor?.statuses;
          if (p.spec.health) {
            observeHealth(p,actor);
            if (p.health.wounded) statuses=Array.from(statuses ?? []).filter(id=>id!=="bloodied");
          }
          if(p.spec.compactNPC && defeatedNPC(actor?.system?.attributes?.hp)) statuses=["dead"];
          p.marked=activePosture(statuses);
          if(p.spec.postures.sheets?.rage) p.raging=hasActiveRage(actor);
          p.checkAt=now+90;
        }
        const hp=(t.actor ?? t.document.actor)?.system?.attributes?.hp;
        const fatigue=!p.spec.compactNPC && !p.spec.health && !p.walking && hp?.value>0 && hp.value<hp.max/2;
        const mark=p.marked ?? (fatigue ? activePosture(["exhaustion"]) : null);
        const key=p.spec.npcRows && mark?"grouped":p.spec.compactNPC?mark?.sheet:mark?.id==="hiding" ? p.dir : mark?.id==="petrified" ? "stone" : mark?.id==="paralyzed" ? "shock" : mark?.sheet;
        const waiting=mark && !library.get(p.id)?.get(key);
        if(!waiting) posture=statusFrame(p,mark,now,p.spec);
        if(posture && p.spec.npcRows){
          const row=p.spec.npcRows[posture.sheet][Math.floor(posture.index/3)];
          posture={sheet:"grouped",index:3*row+posture.index%3};
        }
        if(posture) { p.gesture=null; p.next=null; }
      }
      const state=controller.active.get(t.document.uuid)?.state ?? "idle";
      if (p.source!==t.document.texture.src) {
        p.source=t.document.texture.src;
        p.file=p.source.slice(p.source.lastIndexOf("/")+1);
      }
      const file=p.file;
      const action=["hurt.webp","down.webp","recover.webp","spell.webp"].includes(file) || (!p.spec.postures && file==="condition.webp");
      const legacyPlayback=!p.spec.compactNPC && (!p.spec.health || ["hurt","down","recover","spell"].includes(state));
      if (legacyPlayback && !posture && (action || (!["run","idle","tired","condition"].includes(state) && file!=="standing.webp") ||
          (!p.spec.postures && file==="tired.webp" && now-p.moved>85))) {
        restore(t,p);
        p.last=null;
        continue;
      }
      if(posture) ({sheet,index}=posture);
      else if(!p.spec.neutralIdle && p.spec.postures && index===p.spec.idle && !p.gesture && ["s","n"].includes(sheet)) {
        ({sheet,index}=breathingFrame(sheet,now-(p.breathStart ??=now)));
      }
      const bank=library.get(p.id);
      if (p.spec.postures?.sheets?.rage && (p.raging || p.ragePhase) && bank?.get("rage")) {
        const rageIndex=rageFrame(p,now,p.raging,p.spec.rageMode);
        if (rageIndex!==null && !p.walking && !posture && !p.actions.length) {
          posture={sheet:"rage",index:rageIndex};
          ({sheet,index}=posture);
        }
      }
      const idleSheet=p.spec.neutralIdle?.orientations?.[sheet];
      if(idleSheet && !posture && !p.walking && !p.actions.length && bank.get(idleSheet)) {
        index=neutralFrame(p,sheet,now,p.spec.neutralIdle);
        sheet=idleSheet;
      } else p.rest=null;
      let playingAction=false;
      let aimTarget=null;
      let queued=p.actions[0];
      let actionSheet=null;
      // Skip expired entries and enter the next ready clip on the same tick.
      while(queued && !(p.spec.health && (p.health.down || p.health.phase))) {

        let clip=p.spec.combat?.clips?.[queued.key];
        const school=["abj","con","div","enc","evo","ill","nec","trs"].includes(queued.key);
        if(school && (!clip || bank?.failed(clip.sheet))) {
          if(clip) bank?.get(clip.sheet);
          clip=p.spec.combat?.clips?.focus ?? clip;
        }
        const blocked=p.marked?.still || ["sleeping","incapacitated","stunned"].includes(p.marked?.id);
        if (!clip || blocked || now-queued.received>8000) p.actions.shift();
        else if(bank.failed(clip.sheet)) {
          // Retry in the background without blocking the next playable action.
          bank.get(clip.sheet);
          p.actions.shift();
        }
        else if (bank?.get(clip.sheet)) {
          queued.start ??= now;
          const offset=combatFrame(clip,now-queued.start,queued.cantrip);
          if(offset<clip.frames.length) {
            playingAction=true;actionSheet=clip.sheet;
            if (p.spec.actionFacing==="overhead-south" && !queued.key.startsWith("dodge")) aimTarget=queued.target;

            sheet=clip.sheet;
            index=clip.frames[offset];
            p.gesture=null;
            p.next=null;
          } else {
            p.actions.shift();
            if(!p.spec.compactNPC && !p.actions.length && !posture && finishFacing(p,t,queued,now)) {
              sheet=p.dir;index=p.spec.idle;
            }
          }
        }
        if(queued===p.actions[0]) break;
        queued=p.actions[0];
      }
      if (p.spec.health) {
        if(p.health.down || p.health.phase) p.actions.length=0;
        const health=p.spec.health;
        const rear=p.dir.includes("n");
        const frontOnly=health.wounds?.frontOnly===true;
        const woundKey=health.wounds?.orientations[rear && !frontOnly?"n":"s"];
        const baseReady=!!bank.get(health.sheet);
        const woundReady=woundKey && (p.health.wounded || p.health.bridge || ((rear || frontOnly) && (p.health.pending || p.health.hit!=null))) && bank.get(woundKey);
        // A missing optional atlas must never keep the health bridge pending.
        if(p.health.bridge && (!woundKey || bank.failed(woundKey)))p.health.bridge=null;
        const painting=healthFrame(p,health,now,baseReady,!posture && !playingAction,woundReady ? woundKey : null);
        // Keep the rear silhouette visible while its atlas is loading.
        if(rear && !frontOnly && !woundReady && woundKey && !bank.failed(woundKey) && painting?.sheet===health.sheet && !p.health.phase && !p.health.down) {
          painting.sheet=p.dir; painting.index=p.spec.idle;
        }
        if (painting) {
          aimTarget=null;
          ({sheet,index}=painting);
          p.rest=null;
          p.gesture=null;
          p.next=null;
        }
      }
      if (sheet!==p.dir || posture || playingAction) p.breathFacing=null;
      const requested=bank?.get(sheet,index)?.[index];
      if(playingAction && requested && aimTarget===null && sheet===actionSheet) queued.shown=true;
      if (aimTarget && requested) applyAim(p,t,aimTarget); else clearAim(p);
      const frame=requested ?? (usable(p.last) ? p.last : null) ?? bank?.get(p.dir,p.spec.idle)?.[p.spec.idle];
      if (!frame) {
        restore(t,p);
        if(!usable(t.mesh.texture) && usable(t.texture)) t.mesh.texture=t.texture;
        continue;
      }
      if(requested){p.lastSheet=sheet;p.lastIndex=index;}
      else if(frame!==p.last)p.lastSheet=null;
      if (frame && t.mesh.texture !== frame) {
        if (t.mesh.texture!==p.last && usable(t.mesh.texture)) p.original=t.mesh.texture;
        t.mesh.texture=frame;
      }
      p.last=frame;
      updateContactShadow(t, p, p.marked?.id ?? null, !!(p.spec.health && p.health?.down));
    }
  }
  function sceneReady() {
    for (const t of canvas.tokens?.placeables ?? []) {
      attach(t);
      if (!controller.active.has(t.document.uuid) && t.document.getFlag(MODULE_ID,"spriteId")) controller.initialize(t.document);

    }
  }
  Hooks.on("updateActor",actor=>{
    for (const [token,pose] of entries) {
      if (pose.spec && !pose.spec.health && !pose.spec.compactNPC) continue;
      const current=token.actor ?? token.document.actor;
      if (current && (current===actor || (actor.uuid && current.uuid===actor.uuid))) {
        if(!pose.spec?.compactNPC)observeHealth(pose,current);
        pose.checkAt=0;
      }
    }
  });
  Hooks.on("preUpdateToken",(doc,change,options)=>{
    if (!doc.getFlag(MODULE_ID,"spriteId") || (!("x" in change) && !("y" in change) && !("rotation" in change))) return;
    const saved=doc.getFlag(MODULE_ID,"facing");
    let x=doc.x,y=doc.y,dir=facingFromRotation(change.rotation) ?? saved?.dir,rest=saved?.rest==="n"?"n":"s";
    if ("rotation" in change && dir?.includes("n")) rest="n";
    else if ("rotation" in change && dir?.includes("s")) rest="s";
    const route=options?.movement?.[doc.id]?.waypoints ?? [];
    for (const point of [...route,{x:change.x ?? doc.x,y:change.y ?? doc.y}]) {
      const nx=point.x ?? x,ny=point.y ?? y;
      if (Math.hypot(nx-x,ny-y)>=0.35) {
        dir=facing(nx-x,ny-y);
        if(dir.includes("n"))rest="n";
        else if(dir.includes("s"))rest="s";
      }
      x=nx;y=ny;
    }
    if (directions.includes(dir)) foundry.utils.setProperty(change,"flags."+MODULE_ID+".facing",{dir,rest});
  });
  Hooks.on("drawToken",attach);
  Hooks.on("updateToken",(doc,change)=>{
    if (!doc.object) return;
    attach(doc.object);
    if (!("rotation" in (change ?? {})) || "x" in change || "y" in change) return;
    const p=entries.get(doc.object),dir=facingFromRotation(change.rotation);
    if(!p || !dir || p.spec?.compactNPC) return;
    const now=performance.now();
    p.intent++;p.dir=dir;p.stoppedDir=dir;
    if(dir.includes("n")) p.restDir="n";
    else if(dir.includes("s")) p.restDir="s";
    p.rearSince=dir.includes("n")?now:null;
    p.healthFacingWest=["w","sw","nw"].includes(dir);
    p.moved=now-200;p.walking=false;p.rest=null;p.gesture=null;p.next=null;
  });
  Hooks.on("destroyToken",release);
  Hooks.on("canvasTearDown",()=>{for(const t of entries.keys()) release(t);});
  Hooks.on("canvasReady",sceneReady);
  if (canvas.ready) sceneReady();
  const animate=(token,key,cantrip=false,target=null)=>{
    attach(token);
    const pose=entries.get(token);
    if (!pose || (pose.spec?.health && (pose.health.down || pose.health.phase)) || pose.actions.length>=12) return;
    const clip=pose.spec?.combat?.clips?.[key];
    if(pose.spec?.compactNPC && !clip)return;
    if(clip) library.get(pose.id)?.get(clip.sheet);
    pose.actions.push({key,cantrip,target,intent:pose.intent,received:performance.now()});
  };
  animate.prepare=(token,key)=>{
    const pose=entries.get(token);
    const clip=pose?.spec?.combat?.clips?.[key];
    if(clip) library.get(pose.id)?.get(clip.sheet);
  };
  return animate;
}