function equivalent(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equivalent(a[k],b[k]));
}
async function checkZip(file,expectedId){
  if(file.size>128*1024*1024)throw Error("El ZIP supera 128 MB. Reduce el peso de las hojas antes de comprobarlo.");
  const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer);
  const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
  let end=bytes.length-22;
  for(;end>=Math.max(0,bytes.length-65557);end--)if(u32(end)===0x06054b50&&end+22+u16(end+20)===bytes.length)break;
  if(end<Math.max(0,bytes.length-65557)||u16(end+4)||u16(end+6))throw Error("Se necesita un ZIP estándar de un solo volumen.");
  const files=new Map(),decoder=new TextDecoder();let pos=u32(end+16);
  for(let i=0;i<u16(end+10);i++){
    if(pos+46>end||u32(pos)!==0x02014b50)throw Error("El índice del ZIP está dañado.");
    const name=decoder.decode(bytes.subarray(pos+46,pos+46+u16(pos+28)));
    if(files.has(name))throw Error("El ZIP contiene una ruta duplicada: "+name);
    files.set(name,{method:u16(pos+10),flags:u16(pos+8),size:u32(pos+24),length:u32(pos+20),offset:u32(pos+42)});
    pos+=46+u16(pos+28)+u16(pos+30)+u16(pos+32);
  }
  async function read(path){
    const e=files.get(path);if(!e)throw Error("Falta "+path);
    if(e.size>32*1024*1024 || (e.flags&1) || ![0,8].includes(e.method))throw Error("Hoja demasiado grande, cifrada o con compresión no admitida: "+path);
    if(u32(e.offset)!==0x04034b50)throw Error("Entrada ZIP dañada: "+path);
    const start=e.offset+30+u16(e.offset+26)+u16(e.offset+28);
    if(start+e.length>end)throw Error("Entrada incompleta: "+path);
    let blob=new Blob([bytes.subarray(start,start+e.length)]);
    if(e.method===8){
      const reader=blob.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(),parts=[];let size=0;
      for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>e.size){await reader.cancel();throw Error("Tamaño inválido: "+path);}parts.push(value);}
      blob=new Blob(parts);
    }
    if(blob.size!==e.size)throw Error("Datos incompletos: "+path);
    return blob;
  }
  const manifests=[...files.keys()].filter(n=>/(^|\/)sprite-manifest\.json$/.test(n));
  if(manifests.length!==1)throw Error("El ZIP debe contener un único sprite-manifest.json.");
  const manifest=JSON.parse(await (await read(manifests[0])).text()),{id,label,...rest}=manifest;
  if(typeof id!=="string"||!PACK_ID.test(id)||!label|| (expectedId && expectedId!==id))throw Error("Revisa el ID en el manifiesto y en Datos del paquete. ID del ZIP: "+String(id));
  const folder=manifests[0].slice(0,-"sprite-manifest.json".length);
  if(!folder.endsWith("assets/"+id+"/")||!equivalent(rest,LUMA.manifest))throw Error("La ruta o el contrato de animaciones difieren del manifiesto de la ficha.");
  let count=0;
  for(const [name,[w,h]] of Object.entries(LUMA.dimensions)){
    const blob=await read(folder+name),sig=new Uint8Array(await blob.slice(0,12).arrayBuffer());
    if(decoder.decode(sig.subarray(0,4))!=="RIFF"||decoder.decode(sig.subarray(8,12))!=="WEBP")throw Error("Se esperaba WebP: "+name);
    const pic=await createImageBitmap(blob);
    try{if(pic.width!==w||pic.height!==h)throw Error(name+" debe medir "+w+" × "+h+" px.");}finally{pic.close();}
    count++;
  }
  return "Paquete "+id+" comprobado: manifiesto y "+count+" WebP con las dimensiones esperadas. La reproducción se comprueba en un tablero de Foundry.";
}
