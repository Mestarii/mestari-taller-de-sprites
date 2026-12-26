function equivalent(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equivalent(a[k],b[k]));
}
function sheetCells(name,w,h,motion) {
  const keys={...motion.sheets,...motion.postures?.sheets,...motion.combat?.sheets,...motion.health?.sheets};
  const key=Object.keys(keys).find(k=>keys[k]===name);
  if(!key)return [w,[0]];
  if(name===motion.sheets[key])return [motion.directionalCell,[...motion.walk,...motion.special.crouchWalk,motion.idle,motion.special.crouchIdle]];
  const size=motion.special.layouts[key]?.cell ?? motion.cell;
  const total=(w/size)*(h/size);
  if(key==="shock")return [size,[0,1,2,3,4,5,6]];
  if(key==="health")return [size,Array.from({length:35},(_,i)=>i)];
  if(key.startsWith("wound-"))return [size,Array.from({length:motion.health?.wounds?.transition ? 48 : 46},(_,i)=>i)];
  return [size,Array.from({length:total},(_,i)=>i)];
}
async function checkZip(file,expectedId,currentOnly=false){
  if(file.size>128*1024*1024)throw problem("zipLarge");
  const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);
  const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
  let end=bytes.length-22;
  for(;end>=Math.max(0,bytes.length-65557);end--)if(u32(end)===0x06054b50&&end+22+u16(end+20)===bytes.length)break;
  if(end<Math.max(0,bytes.length-65557)||u16(end+4)||u16(end+6))throw problem("zipStandard");
  const files=new Map(),decoder=new TextDecoder();let pos=u32(end+16);
  for(let i=0;i<u16(end+10);i++){
    if(pos+46>end||u32(pos)!==0x02014b50)throw problem("indexDamaged");
    const name=decoder.decode(bytes.subarray(pos+46,pos+46+u16(pos+28)));
    if(files.has(name))throw problem("duplicate",name);
    files.set(name,{method:u16(pos+10),flags:u16(pos+8),size:u32(pos+24),length:u32(pos+20),offset:u32(pos+42)});
    pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32);
  }
  async function read(path){
    const e=files.get(path);if(!e)throw problem("fileMissing",path);
    if(e.size>32*1024*1024 || (e.flags&1) || ![0,8].includes(e.method))throw problem("compression",path);
    if(u32(e.offset)!==0x04034b50)throw problem("damaged",path);
    const start=e.offset+30+u16(e.offset+26)+u16(e.offset+28);
    if(start+e.length>end)throw problem("incomplete",path);
    let blob=new Blob([bytes.subarray(start,start+e.length)]);
    if(e.method===8){
      const reader=blob.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),parts=[];let size=0;
      for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>e.size){await reader.cancel();throw problem("invalidSize",path);}parts.push(value);}
      blob=new Blob(parts);
    }
    if(blob.size!==e.size)throw problem("dataIncomplete",path);
    return blob;
  }
  const manifests=[...files.keys()].filter(n=>/(^|\/)sprite-manifest\.json$/.test(n));
  if(manifests.length!==1)throw problem("manifestCount");
  const manifest=JSON.parse(await (await read(manifests[0])).text()),{id,label,...rest}=manifest;
  if(typeof id!=="string"||!PACK_ID.test(id)||!label|| (expectedId && expectedId!==id))throw problem("wrongId",String(id));
  const folder=manifests[0].slice(0,-"sprite-manifest.json".length);
  if(!/(^|\/)assets\/(?:(?:players|npc)\/)?[a-z0-9_]+\/$/.test(folder) || !folder.endsWith("/"+id+"/"))throw problem("contract");
  const m=rest.motion;
  if(!m || typeof m!=="object")throw problem("contract");
  const groups=[m,m.postures,m.combat,m.health].filter(Boolean);
  const dimensions={};
  const layouts=m.special?.layouts ?? {};
  const rowsMap=m.atlasRows ?? {};
  const fallbackFiles=["standing.webp","run.webp","tired.webp","hurt.webp","down.webp","recover.webp","condition.webp","spell.webp"];
  for(const group of groups){
    for(const [code,file] of Object.entries(group.sheets ?? {})){
      if(!file)continue;
      if(LUMA.dimensions[file] && !(code==="s" && m.actionFacing==="overhead-south")){
        dimensions[file]=LUMA.dimensions[file];
        continue;
      }
      const layout=layouts[code];
      const cell=layout?.cell ?? (group===m ? (m.directionalCell ?? m.cell ?? 256) : (m.cell ?? 256));
      const cols=layout?.columns ?? (group===m ? (m.directionalColumns ?? m.columns ?? 7) : (["control","ground","senses","vital","mind","tactics"].includes(code) ? 3 : (m.columns ?? 4)));
      const rows=layout?.rows ?? rowsMap[code] ?? (["control","ground","senses","vital","mind","tactics"].includes(code) ? 3 : (group===m ? 3 : 1));
      dimensions[file]=[cols*cell,rows*cell];
    }
  }
  for(const fb of fallbackFiles){
    if(files.has(folder+fb)) dimensions[fb]=[512,512];
  }
  const missing=Object.keys(dimensions).filter(name=>!files.has(folder+name));
  if(missing.length)throw problem("missingSheets",missing.length,missing.join(", "));
  let count=0;
  const board=document.createElement("canvas"),ctx=board.getContext("2d",{willReadFrequently:true});
  for(const [name,[w,h]] of Object.entries(dimensions)){
    const blob=await read(folder+name),sig=new Uint8Array(await blob.slice(0,12).arrayBuffer());
    if(decoder.decode(sig.subarray(0,4))!=="RIFF"||decoder.decode(sig.subarray(8,12))!=="WEBP")throw problem("webp" ,name);
    const pic=await createImageBitmap(blob);
    try{
      if(pic.width!==w||pic.height!==h)throw problem("dimensions",name,w,h);
      board.width=w;board.height=h;ctx.drawImage(pic,0,0);
      const px=ctx.getImageData(0,0,w,h).data;
      const [size,indices]=sheetCells(name,w,h,m);
      for(const index of indices) {
        const x0=(index%(w/size))*size,y0=Math.floor(index/(w/size))*size;
        let occupied=0;
        for(let y=y0;y<y0+size && occupied<8;y+=4)for(let x=x0;x<x0+size && occupied<8;x+=4){
          if(px[(y*w+x)*4+3]>40)occupied++;
        }
        if(occupied<8)throw problem("emptyFrame",name,index);
      }
    }finally{pic.close();}
    count++;
  }
  return {id,count};
}
