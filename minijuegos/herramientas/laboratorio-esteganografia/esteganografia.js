(() => {
"use strict";

const $ = id => document.getElementById(id);
const MAGIC = new TextEncoder().encode("SESTEG01");
const HEADER_SIZE = 41; // magic(8) + flags(1) + salt(16) + iv(12) + payload length(4)
const MAX_FILE_BYTES = 50 * 1024 * 1024;

let carrierImage = null;
let secretFiles = [];
let suspectFile = null;
let lastExtracted = [];

function setStatus(id, message, type="") {
  const el = $(id); el.textContent = message; el.className = "estado " + type;
}
function formatBytes(n) {
  if (!Number.isFinite(n)) return "—";
  const units = ["B","KB","MB","GB"]; let i=0, v=n;
  while(v>=1024 && i<units.length-1){v/=1024;i++;}
  return `${v.toFixed(i===0?0:2)} ${units[i]}`;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function showPanel(name) {
  document.querySelectorAll(".pestana").forEach(b=>b.classList.toggle("activa",b.dataset.panel===name));
  document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("activo",p.id==="panel-"+name));
}
document.querySelectorAll(".pestana").forEach(b=>b.addEventListener("click",()=>showPanel(b.dataset.panel)));
$("cifrar").addEventListener("change",()=> $("grupo-password").classList.toggle("oculto",!$("cifrar").checked));

function loadImage(file) {
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file), img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);resolve(img);};
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("No se pudo leer la imagen."));};
    img.src=url;
  });
}
function imageCanvas(img, maxW=img.naturalWidth, maxH=img.naturalHeight, mime="image/png", quality) {
  const scale=Math.min(1,maxW/img.naturalWidth,maxH/img.naturalHeight);
  const w=Math.max(1,Math.round(img.naturalWidth*scale)), h=Math.max(1,Math.round(img.naturalHeight*scale));
  const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(img,0,0,w,h);
  return {canvas,ctx,width:w,height:h};
}
function canvasBlob(canvas,type="image/png",quality) {
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("No se pudo crear la imagen.")),type,quality));
}
function capacityBytes(img) {
  // 3 canales RGB, un bit por canal y píxel.
  return Math.floor((img.naturalWidth*img.naturalHeight*3)/8)-HEADER_SIZE;
}
function renderCarrierInfo() {
  if(!carrierImage)return;
  const c=capacityBytes(carrierImage);
  $("info-portadora").textContent=`${carrierImage.naturalWidth} × ${carrierImage.naturalHeight} px · Capacidad útil aproximada: ${formatBytes(Math.max(0,c))}`;
  $("capacidad").textContent=`Capacidad máxima del paquete: ${formatBytes(Math.max(0,c))}. Se reserva espacio para la cabecera.`;
  $("crear").disabled=false;
}
$("portadora").addEventListener("change",async e=>{
  const f=e.target.files[0]; carrierImage=null; $("crear").disabled=true;
  if(!f)return;
  try{carrierImage=await loadImage(f);renderCarrierInfo();setStatus("estado-ocultar","Imagen portadora cargada.","ok");}
  catch(err){setStatus("estado-ocultar",err.message,"error");}
});
$("secretos").addEventListener("change",e=>{
  const incoming=Array.from(e.target.files||[]);
  for(const f of incoming){
    if(f.size>MAX_FILE_BYTES){setStatus("estado-ocultar",`${f.name} supera el límite de 50 MB por archivo.`,"error");continue;}
    secretFiles.push(f);
  }
  e.target.value="";
  renderSecrets();
});
function renderSecrets(){
  const el=$("lista-secretos");
  if(!secretFiles.length){el.textContent="Todavía no hay archivos agregados.";return;}
  el.innerHTML=secretFiles.map((f,i)=>`<div>${escapeHtml(f.name)} · ${formatBytes(f.size)} <button type="button" data-remove="${i}" class="remove">Quitar</button></div>`).join("");
  el.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{secretFiles.splice(Number(b.dataset.remove),1);renderSecrets();}));
}
async function prepareFiles() {
  const result=[];
  for(const f of secretFiles){
    let blob=f, name=f.name, type=f.type||"application/octet-stream";
    if(type.startsWith("image/") && carrierImage){
      const mode=$("adaptar").value;
      if(mode!=="no"){
        const img=await loadImage(f);
        // Aproximación conservadora: reservar capacidad para los demás archivos y sobrecarga JSON.
        const otherSize=secretFiles.filter(x=>x!==f).reduce((a,x)=>a+x.size,0)+new TextEncoder().encode($("mensaje").value||"").length+4096;
        const target=Math.max(1024,Math.floor(capacityBytes(carrierImage)*0.72)-otherSize);
        if(f.size>target){
          let scale=Math.min(1,Math.sqrt(target/f.size));
          let best=null;
          for(let pass=0;pass<8;pass++){
            const w=Math.max(1,Math.floor(img.naturalWidth*scale)),h=Math.max(1,Math.floor(img.naturalHeight*scale));
            const {canvas}=imageCanvas(img,w,h);
            const mime=mode==="jpg"?"image/jpeg":"image/png";
            const q=mode==="jpg"?Number($("calidad").value):undefined;
            const candidate=await canvasBlob(canvas,mime,q);
            best=candidate;
            if(candidate.size<=target)break;
            scale*=0.82;
          }
          if(best && best.size<f.size){blob=best;type=best.type;name=f.name.replace(/\.[^.]+$/,"")+(mode==="jpg"?".jpg":".png");}
        }
      }
    }
    result.push({name,type,size:blob.size,data:new Uint8Array(await blob.arrayBuffer())});
  }
  const msg=$("mensaje").value;
  if(msg.trim()) result.unshift({name:"mensaje.txt",type:"text/plain;charset=utf-8",size:new TextEncoder().encode(msg).length,data:new TextEncoder().encode(msg)});
  if(!result.length)throw new Error("Agrega al menos un mensaje o archivo.");
  return result;
}
function concatBytes(arrays){
  const total=arrays.reduce((n,a)=>n+a.length,0), out=new Uint8Array(total);let p=0;
  for(const a of arrays){out.set(a,p);p+=a.length;}return out;
}
function u32(n){return new Uint8Array([(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]);}
function readU32(a,o){return ((a[o]*0x1000000)+(a[o+1]<<16)+(a[o+2]<<8)+a[o+3])>>>0;}
async function makePackage(files){
  const manifest=files.map(f=>({name:f.name,type:f.type,size:f.data.length}));
  const manifestBytes=new TextEncoder().encode(JSON.stringify(manifest));
  const pieces=[u32(manifestBytes.length),manifestBytes];
  for(const f of files)pieces.push(f.data);
  return concatBytes(pieces);
}
async function deriveKey(password,salt){
  const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:250000,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function buildEnvelope(payload){
  const encrypted=$("cifrar").checked;
  const flags=encrypted?1:0, salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  let body=payload;
  if(encrypted){
    const p=$("password").value;
    if(p.length<8)throw new Error("Usa una contraseña de al menos 8 caracteres.");
    if(p!==$("password2").value)throw new Error("Las contraseñas no coinciden.");
    const key=await deriveKey(p,salt);
    body=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,payload));
  }
  const header=concatBytes([MAGIC,new Uint8Array([flags]),salt,iv,u32(body.length)]);
  return concatBytes([header,body]);
}
function writeLsb(canvas,envelope){
  const ctx=canvas.getContext("2d",{willReadFrequently:true}), image=ctx.getImageData(0,0,canvas.width,canvas.height), d=image.data;
  const totalBits=envelope.length*8, capacity=canvas.width*canvas.height*3;
  if(totalBits>capacity)throw new Error(`No hay capacidad suficiente. Se necesitan ${formatBytes(envelope.length)} y hay ${formatBytes(Math.floor(capacity/8))} disponibles.`);
  let bit=0;
  for(let i=0;i<d.length && bit<totalBits;i++){
    if((i&3)===3)continue;
    const byte=envelope[bit>>3], shift=7-(bit&7);
    d[i]=(d[i]&254)|((byte>>shift)&1);bit++;
  }
  ctx.putImageData(image,0,0);
}
$("analizar").addEventListener("click",async()=>{
  if(!carrierImage){setStatus("estado-ocultar","Selecciona primero la imagen portadora.","error");return;}
  try{
    const files=await prepareFiles(), payload=await makePackage(files);
    const approx=payload.length+HEADER_SIZE;
    $("capacidad").textContent=`Capacidad útil: ${formatBytes(capacityBytes(carrierImage))}. Paquete estimado${$("cifrar").checked?" (cifrado)":""}: ${formatBytes(approx)}.`;
    if(approx>capacityBytes(carrierImage))setStatus("estado-ocultar","El contenido no cabe todavía. Prueba reducir la imagen secreta, convertirla a JPEG o usar una portadora de mayor resolución.","error");
    else setStatus("estado-ocultar","El contenido cabe según el cálculo preliminar. Ya puedes generar el PNG.","ok");
  }catch(err){setStatus("estado-ocultar",err.message,"error");}
});
$("crear").addEventListener("click",async()=>{
  if(!carrierImage)return;
  $("crear").disabled=true;setStatus("estado-ocultar","Preparando contenido y generando la imagen...","");
  try{
    const files=await prepareFiles(), payload=await makePackage(files), envelope=await buildEnvelope(payload);
    const available=carrierImage.naturalWidth*carrierImage.naturalHeight*3;
    if(envelope.length*8>available)throw new Error(`El paquete final (${formatBytes(envelope.length)}) supera la capacidad útil (${formatBytes(Math.floor(available/8)-HEADER_SIZE)}). Reduce el contenido o usa una portadora mayor.`);
    const {canvas}=imageCanvas(carrierImage);
    writeLsb(canvas,envelope);
    const blob=await canvasBlob(canvas,"image/png");
    const url=URL.createObjectURL(blob);
    $("resultado-ocultar").innerHTML=`<div class="elemento"><h4>Imagen portadora creada</h4><p>${canvas.width} × ${canvas.height} px · PNG · ${formatBytes(blob.size)}</p><p>Contenido empaquetado: ${files.length} elemento(s) · ${formatBytes(envelope.length)}</p><img src="${url}" alt="Vista previa de la imagen portadora"><a class="descarga" download="imagen_con_mensaje_oculto.png" href="${url}">Descargar PNG</a></div>`;
    setStatus("estado-ocultar","Proceso terminado. Conserva el PNG original generado; no lo conviertas ni lo edites después.","ok");
  }catch(err){setStatus("estado-ocultar",err.message,"error");}
  finally{$("crear").disabled=false;}
});

$("sospechosa").addEventListener("change",e=>{
  suspectFile=e.target.files[0]||null;
  $("info-sospechosa").textContent=suspectFile?`${suspectFile.name} · ${formatBytes(suspectFile.size)} · ${suspectFile.type||"tipo no identificado"}`:"Aún no has seleccionado una imagen.";
  $("examinar").disabled=!suspectFile;
});
function readLsb(canvas){
  const ctx=canvas.getContext("2d",{willReadFrequently:true}),d=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const bits=[];
  for(let i=0;i<d.length;i++){if((i&3)!==3)bits.push(d[i]&1);}
  const bytes=new Uint8Array(Math.floor(bits.length/8));
  for(let i=0;i<bytes.length;i++){let v=0;for(let b=0;b<8;b++)v=(v<<1)|bits[i*8+b];bytes[i]=v;}
  return bytes;
}
function bytesEqual(a,b){if(a.length<b.length)return false;for(let i=0;i<b.length;i++)if(a[i]!==b[i])return false;return true;}
async function unpackEnvelope(bytes){
  if(!bytesEqual(bytes,MAGIC))throw new Error("No se encontró la firma del formato de este laboratorio.");
  const flags=bytes[8],len=readU32(bytes,37),end=HEADER_SIZE+len;
  if(end>bytes.length)throw new Error("La cabecera indica un paquete incompleto o dañado.");
  let body=bytes.slice(HEADER_SIZE,end);
  if(flags&1){
    const password=prompt("Este contenido está cifrado. Introduce la contraseña para intentar abrirlo:");
    if(password===null)throw new Error("Operación cancelada.");
    const salt=bytes.slice(9,25),iv=bytes.slice(25,37);
    try{const key=await deriveKey(password,salt);body=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv},key,body));}
    catch{throw new Error("No se pudo descifrar. La contraseña puede ser incorrecta o el contenido estar dañado.");}
  }else if(flags!==0)throw new Error("La versión contiene indicadores de cifrado no compatibles.");
  if(body.length<4)throw new Error("Paquete demasiado corto.");
  const manifestLen=readU32(body,0);
  if(manifestLen>body.length-4)throw new Error("Índice interno inválido.");
  let manifest;
  try{manifest=JSON.parse(new TextDecoder().decode(body.slice(4,4+manifestLen)));}catch{throw new Error("No se pudo leer el índice interno.");}
  if(!Array.isArray(manifest))throw new Error("Índice interno no válido.");
  let offset=4+manifestLen;const items=[];
  for(const meta of manifest){
    if(!meta||typeof meta.name!=="string"||!Number.isInteger(meta.size)||meta.size<0||offset+meta.size>body.length)throw new Error("El paquete está incompleto o su índice es inválido.");
    const data=body.slice(offset,offset+meta.size);offset+=meta.size;
    items.push({name:meta.name,type:meta.type||"application/octet-stream",data});
  }
  if(offset!==body.length)throw new Error("El paquete contiene datos sobrantes; se detuvo la recuperación por seguridad.");
  return items;
}
function renderExtracted(items){
  lastExtracted=items;const root=$("resultado-extraer");root.innerHTML="";
  items.forEach((item,i)=>{
    const wrap=document.createElement("div");wrap.className="elemento";
    const title=document.createElement("h4");title.textContent=item.name;wrap.appendChild(title);
    const info=document.createElement("p");info.textContent=`${item.type} · ${formatBytes(item.data.length)}`;wrap.appendChild(info);
    if(item.type.startsWith("text/")||/\.(txt|json|csv|md|log)$/i.test(item.name)){
      const pre=document.createElement("pre");pre.textContent=new TextDecoder().decode(item.data);wrap.appendChild(pre);
    }else if(item.type.startsWith("image/")){
      const blob=new Blob([item.data],{type:item.type}),url=URL.createObjectURL(blob);
      const img=document.createElement("img");img.src=url;img.alt="Vista previa de "+item.name;wrap.appendChild(img);
    }else{
      const p=document.createElement("p");p.textContent="Vista previa no disponible para este tipo de archivo. Puedes descargarlo como archivo, sin ejecutarlo.";wrap.appendChild(p);
    }
    const blob=new Blob([item.data],{type:item.type}),url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.className="descarga";a.href=url;a.download=item.name;a.textContent="Descargar este archivo";wrap.appendChild(a);
    root.appendChild(wrap);
  });
}
$("examinar").addEventListener("click",async()=>{
  if(!suspectFile)return;
  $("examinar").disabled=true;$("resultado-extraer").innerHTML="";
  setStatus("estado-extraer","Analizando los bits de la imagen...","");
  try{
    const img=await loadImage(suspectFile),{canvas}=imageCanvas(img);
    const bytes=readLsb(canvas);
    const items=await unpackEnvelope(bytes);
    renderExtracted(items);
    setStatus("estado-extraer",`Paquete reconocido y verificado. Se recuperaron ${items.length} elemento(s). Revisa la vista previa antes de descargar.`,"ok");
  }catch(err){
    setStatus("estado-extraer",err.message,"error");
    if(err.message.includes("No se encontró la firma"))setStatus("estado-extraer","No se encontró un paquete compatible en los bits examinados. Esto no descarta otros métodos de esteganografía.","error");
  }finally{$("examinar").disabled=false;}
});
})();