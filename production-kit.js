// Standard ZIP with stored entries. The illustration stays in the browser until download.
const crcTable = Uint32Array.from({length:256}, (_,value)=>{
  for(let bit=0;bit<8;bit++) value=(value>>>1)^((value&1)?0xedb88320:0);
  return value>>>0;
});
function kitZip(files){
  const encoder=new TextEncoder(), local=[], central=[];
  let offset=0, indexSize=0;
  for(const [name,data] of files){
    const path=encoder.encode(name), bytes=typeof data==="string"?encoder.encode(data):data;
    let crc=0xffffffff;
    for(const byte of bytes) crc=(crc>>>8)^crcTable[(crc^byte)&255];
    crc=(~crc)>>>0;
    const entry=new Uint8Array(30+path.length), e=new DataView(entry.buffer);
    e.setUint32(0,0x04034b50,true);e.setUint16(4,20,true);e.setUint16(12,33,true);
    e.setUint32(14,crc,true);e.setUint32(18,bytes.length,true);e.setUint32(22,bytes.length,true);
    e.setUint16(26,path.length,true);entry.set(path,30);
    const record=new Uint8Array(46+path.length), c=new DataView(record.buffer);
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);record.set(entry.subarray(4,28),6);
    c.setUint32(42,offset,true);record.set(path,46);
    local.push(entry,bytes); central.push(record);
    offset+=entry.length+bytes.length;indexSize+=record.length;
  }
  const end=new Uint8Array(22), ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);
  ev.setUint32(12,indexSize,true);ev.setUint32(16,offset,true);
  return new Blob([...local,...central,end],{type:"application/zip"});
}

async function buildProductionKit(request,file){
  const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[file.type];
  if(!ext)throw problem("fileType");
  const files=await Promise.all(["Start.cmd","produce.py"].map(async name=>{
    const res=await fetch("production/"+name+"?v=poseaudit");
    if(!res.ok)throw Error("Unable to read "+name);
    const source=await res.text();
    if(!source.startsWith(name==="Start.cmd"?"@echo off":'"""Build'))throw Error("Unexpected production file");
    return [name,name==="Start.cmd"?source.replace(/\r?\n/g,"\r\n"):source];
  }));
  files.push(["request.json",JSON.stringify(request,null,2)],["reference."+ext,new Uint8Array(await file.arrayBuffer())]);
  return kitZip(files);
}

