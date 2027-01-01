/* ===== Dashboard (antes «Agenda»): el panel de Lenny para ver todo de un vistazo: hoy, proyectos, mails, fechas, pendientes y calendario.
   Se prende en la plancha de Lenny y en la de quien tenga «activo»:true en su config/agenda.json. Eso lo escribe su link personal de activación
   («…/#dashboard=<llave>», ver LLAVES_OK más abajo): no hay botón, así no lo ve nadie más. Ojo: este código es público; acá no va ningún dato personal ni el nombre de nadie.
   Todo lo suyo se lee en el momento de su repo privado, con el mismo db de la web:
     agenda/<id>.json   una fecha: {t, d:"AAAA-MM-DD", h:"HH:MM" o "", hecho:ms|null, creado}
     config/agenda.json {listas:[ids de tareas/ que se ven], gcid:"client id de Google", proy:{nombre normalizado: id de idea | ""}, hechos:{fecha, k:[...]}, cambios:{fecha, k:{clave: texto nuevo}} = frases de «Hoy conviene» que cambiaste hoy}
     panel/hoy.json     lo escribe cada mañana el «Buen día» (tarea programada de Claude): {fecha, hecho, saludo, hoy:[{t,proy,urg,sub:["subtarea",…] opcional}],
                        proyectos:[{nombre,titulo,estado,pend:[],prox:{d,h,t} o [{d,h,t},…],act}], fechas:[{d,h,t,proy}], mails:[{de,asunto,pide,hasta,url,proy,urg}], avisos:[]}
     panel/festivales.json  las convocatorias del año (las carga Claude desde la planilla; la web solo lo lee): {act:"AAAA-MM-DD", planilla:url,
                        conv:[{id, n:nombre, pn:proyecto corto, proy:nombre como en hoy.json, d:"mandar antes de", c:"cierre final", est, pri:"A|B|C" (A = importante, va resaltada), ev:texto del evento, ea, eb:fechas del evento, apx:true si son aproximadas, costo, nota, ok:true si la fecha es de esta edición, url o fuente, mot:por qué quedó afuera, ec:etiqueta corta del evento, eje:true = el festival que ordena el año}],
                        rec:{titulo,bajada,sec:[{t,filas:[[qué, texto, por qué]]}]}}. Si no está, el módulo no aparece. En la plancha de otra persona, su Claude lo manda al Worker con su llave (POST /panel?que=festivales) y gana el más nuevo (act y, si empatan, hecho: milisegundos).
     config/ruta.json       la hoja de ruta del año (formato en ruta.js). Si no está, no hay pestaña.
     config/festivales.json lo que cambiaste vos en ese módulo: {e:{id:{e:estado, ts, imp:true|false si la marcaste o desmarcaste como importante}}, mias:[{id,n,pn,d,creado}]}. Tu estado le gana al de la planilla.
     gastos/AAAA-MM.json    los gastos de un mes, los carga Claude cuando se los cuentan (la web solo los lee): {items:[{id, d:"AAAA-MM-DD", t, m:monto, usd:true si es en dólares, c:categoría, creado}]}
     peso/AAAA-MM-DD.json   el peso de un día: {k:kilos, creado}. Un archivo por día: se carga desde la web o lo carga Claude, sin pisarse.
                        Gastos y Peso no son módulos del Dashboard: son dos secciones propias que se abren desde la flechita (en el celu, en Ideas, al lado de Frases). Solo en la plancha de Lenny (esLenny), no en las otras que tienen Dashboard. Pesos y dólares nunca se suman.
   Todo se conecta con los post-its: un proyecto se vincula con su post-it (solo, por el nombre, o a mano), y en una fecha «#9» la une al post-it #9.
   Los pendientes son listas comunes (tareas/): se tachan, quedan en el diario, se ven en el celu.
   Lo que tachás se va: queda un segundo tachado y se esconde («Ver lo que tachaste» / «Ver las tachadas» lo muestra para destacharlo).
   ?agenda#muestra la abre con datos de mentira, en memoria, para probar sin tocar nada. ===== */
(function(){
"use strict";
const qs=new URLSearchParams(location.search);
const PRUEBA=qs.has("agenda")&&!!window.__muestra;
if(window.__invitado||window.__guionInv||window.__lado)return;
if(window.__demo&&!PRUEBA)return;
const LSg=k=>{try{return localStorage.getItem(k)}catch(_){return null}},LSs=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}},LSd=k=>{try{localStorage.removeItem(k)}catch(_){}};
const esLenny=()=>LSg("plancha_modo")!=="nube"&&LSg("gh_repo")==="banco-de-ideas-datos";
/* Activación para otra plancha: un link personal «…/#dashboard=<llave>». La llave (larga y al azar) solo la tiene esa persona;
   acá va su huella (sha-256), que no sirve para adivinarla. La misma llave usa su Claude para mandarle el resumen al Worker. */
const LLAVES_OK=["dde0b8cad5f7d2952483e6297adfa9de17acceaac6fe0d36c201e3725c9fc4f2","0dc5a8eef70bb88d18c920cf9a3da346fde2d75cb543719cf52a38bd851930d5"];
const WORKER="https://imagenes-del-tiempo.rental-bff.workers.dev";
{const m=/(?:^#|&)dashboard=([A-Za-z0-9_-]{30,128})/.exec(location.hash);if(m){LSs("agenda_activar",m[1]);const resto=location.hash.slice(1).replace(/(?:^|&)dashboard=[^&]+/,"").replace(/^&/,"");try{history.replaceState(null,"",location.pathname+location.search+(resto?"#"+resto:""))}catch(_){}}}
async function huella(t){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}

/* ---------- helpers ---------- */
const mk=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const btn=(c,x,fn,title)=>{const b=mk("button",c,x);b.type="button";if(fn)b.onclick=fn;if(title){b.title=title;b.setAttribute("aria-label",title)}return b};
const p2=n=>String(n).padStart(2,"0");
const claveDe=d=>d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
const deClave=k=>{const [y,m,d]=k.split("-").map(Number);return new Date(y,m-1,d)};
const hoyK=()=>claveDe(new Date());
const sumar=(k,n)=>{const d=deClave(k);d.setDate(d.getDate()+n);return claveDe(d)};
const entre=(a,b)=>Math.round((deClave(b)-deClave(a))/864e5);
const DIAS=["dom","lun","mar","mié","jue","vie","sáb"],DIAS_L=["Domingo","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado"],MESES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const corta=k=>{const d=deClave(k);return DIAS[d.getDay()]+" "+d.getDate()+"/"+(d.getMonth()+1)+(d.getFullYear()!==new Date().getFullYear()?"/"+String(d.getFullYear()).slice(2):"")};
const cuando=k=>{const n=entre(hoyK(),k);if(n===0)return "Hoy";if(n===1)return "Mañana";if(n<0)return n===-1?"Ayer":"Hace "+(-n)+" días";return "En "+n+" días"};
const aviso=t=>{try{toast(t)}catch(_){}};
const nid=()=>{try{return bid()}catch(_){return Math.random().toString(36).slice(2,9)}};

/* «15/12 18:00 Cierra el JIIFF», «mañana 10hs llamar», «vie 23/12 14:00 INCAA» → {d,h,t} */
/* acepta la fecha al principio o en cualquier lado: «videoclip 18/12», «18 de enero rodaje», «vie 18 scouting», «el viernes llamar a Isa», «mañana 10hs llamar» */
const MES_RX="ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t(?:iembre)?)?|set(?:iembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?";
const MES_N=w=>{const k=w.toLowerCase().slice(0,3);return ({ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,set:9,oct:10,nov:11,dic:12})[k]||0};
const DIA_RX="lunes|lun|martes|mar|mi[eé]rcoles|mi[eé]|jueves|jue|viernes|vie|s[aá]bado|s[aá]b|domingo|dom";
const DIA_N=w=>{const k=w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").slice(0,2);return ({do:0,lu:1,ma:2,mi:3,ju:4,vi:5,sa:6})[k]};
const PRE="(?:(?:para|desde|hasta|a partir del?)\\s+)?(?:el\\s+)?";
function armarDia(yy,mm,dd,conAnio){if(mm<1||mm>12||dd<1||dd>31)return null;if(yy<100)yy+=2000;let f=new Date(yy,mm-1,dd);if(f.getMonth()!==mm-1)return null;
  if(!conAnio&&entre(hoyK(),claveDe(f))<-60)f=new Date(yy+1,mm-1,dd); /* «10/1» en diciembre es el año que viene */
  return claveDe(f)}
function proximoNumero(dd,wd){const h=deClave(hoyK());let prim=null;for(let n=0;n<400;n++){const f=new Date(h.getFullYear(),h.getMonth(),h.getDate()+n);if(f.getDate()!==dd)continue;if(wd==null||f.getDay()===wd)return claveDe(f);if(!prim)prim=claveDe(f)}return prim}
function proximoDia(wd){const h=deClave(hoyK());for(let n=0;n<7;n++){const f=new Date(h.getFullYear(),h.getMonth(),h.getDate()+n);if(f.getDay()===wd)return claveDe(f)}return null}
function leerFecha(s){s=String(s||"").replace(/\s+/g," ").trim().replace(/^(?:[-–•*]|\[ ?\])\s*/,"");if(!s)return null;const hoyY=new Date().getFullYear();let d=null,m=null;
  const B="(?<![\\wáéíóúñ/.:,-])",F="(?![\\wáéíóúñ/]|[.:,-]\\d)";
  const prueba=[
    /* 18/12, vie 18/12, 18/12/27 (con barra; con punto o guion solo si no es una hora) */
    [new RegExp(B+PRE+"(?:(?:"+DIA_RX+")\\.?,?\\s+)?(\\d{1,2})\\s*\\/\\s*(\\d{1,2})(?:\\s*\\/\\s*(\\d{2,4}))?"+F,"i"),x=>armarDia(x[3]?+x[3]:hoyY,+x[2],+x[1],!!x[3])],
    [new RegExp(B+PRE+"(?:(?:"+DIA_RX+")\\.?,?\\s+)?(\\d{1,2})-(\\d{1,2})(?:-(\\d{2,4}))?"+F,"i"),x=>armarDia(x[3]?+x[3]:hoyY,+x[2],+x[1],!!x[3])],
    [new RegExp(B+PRE+"(?:(?:"+DIA_RX+")\\.?,?\\s+)?(\\d{1,2})\\.(\\d{1,2})\\.(\\d{2,4})"+F,"i"),x=>armarDia(+x[3],+x[2],+x[1],true)],
    /* 18 de enero, 18 ene 2027 */
    [new RegExp(B+PRE+"(?:(?:"+DIA_RX+")\\.?,?\\s+)?(\\d{1,2})\\s*(?:de\\s+)?("+MES_RX+")\\.?(?:\\s*(?:de\\s+|del\\s+)?(\\d{4}))?"+F,"i"),x=>armarDia(x[3]?+x[3]:hoyY,MES_N(x[2]),+x[1],!!x[3])],
    /* vie 18, viernes 18 (el próximo 18 que cae viernes) */
    [new RegExp(B+PRE+"("+DIA_RX+")\\.?,?\\s+(\\d{1,2})(?![\\d/.:-]|\\s*(?:hs?|hrs?)\\b)","i"),x=>proximoNumero(+x[2],DIA_N(x[1]))],
    /* el 18 */
    [new RegExp(B+"(?:(?:para|desde|hasta)\\s+)?el\\s+(\\d{1,2})(?![\\d/.:-]|\\s*(?:hs?|hrs?)\\b|\\s+(?:de\\s+)?(?:"+MES_RX+"))","i"),x=>proximoNumero(+x[1],null)],
    /* hoy, mañana, pasado mañana (no «a la mañana») */
    [new RegExp("(?<![\\wáéíóúñ])(?<!la\\s)(?<!de\\s)(?<!por\\s)(pasado\\s+ma[nñ]ana|ma[nñ]ana|hoy)(?![\\wáéíóúñ])","i"),x=>{const w=x[1].toLowerCase();return sumar(hoyK(),w.startsWith("pasado")?2:w==="hoy"?0:1)}],
    /* el viernes, viernes (nombres enteros) */
    [new RegExp("(?<![\\wáéíóúñ])"+PRE+"(?:este\\s+|pr[oó]ximo\\s+)?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?![\\wáéíóúñ])","i"),x=>proximoDia(DIA_N(x[1]))]];
  for(const [rx,fn] of prueba){const x=rx.exec(s);if(!x)continue;const k=fn(x);if(!k)continue;d=k;m=x;break}
  if(!d)return null;
  let resto=(s.slice(0,m.index)+" "+s.slice(m.index+m[0].length)).replace(/\s+/g," ").trim();let h="";
  /* la hora: «18:00», «19.30», «10hs», «a las 10» (al principio o en cualquier lado) */
  const hx=[/^(?:a las\s*)?(\d{1,2})(?:[:.](\d{2})\s*(?:hs?|hrs?\.?)?|\s*(?:hs?|hrs?)\.?)(?=\s|$|[,:-])/i,/(?<![\w/.:])(?:a las\s*)?(\d{1,2}):(\d{2})\s*(?:hs?|hrs?\.?)?(?![\w:])/i,/(?<![\w/.:])(?:a las\s*)?(\d{1,2})\s*(?:hs|hrs|h)\.?(?![\w])/i,/(?<![\w/.:])a las\s*(\d{1,2})(?:\.(\d{2}))?(?![\w:.])/i];
  for(const rx of hx){const x=rx.exec(resto);if(!x)continue;const H=+x[1],M=x[2]?+x[2]:0;if(H<24&&M<60){h=p2(H)+":"+p2(M);resto=(resto.slice(0,x.index)+" "+resto.slice(x.index+x[0].length)).replace(/\s+/g," ").trim();break}}
  resto=resto.replace(/^[-–—·:,\s]+/,"").replace(/[\s,:–—-]+$/,"").replace(/\s+(?:el|para el|para|a las)$/i,"").trim();if(!resto)return null;return {d,h,t:resto}}

/* ---------- estado ---------- */
let db=null,fechas=[],conf={listas:[]},confCargada=false,gcalConf=null,modoCal=LSg("agenda_cal")||"AGENDA";
let eventos=[],gEstado="",gHora=0,gCargando=false,verPasadas=false,abierta=false,editando=null;
let hoyRes=null,hoyCargado=false,guionesL=[],eligiendo=null;
const ideasL=()=>{try{return data.ideas||[]}catch(_){return []}};
const norm=x=>String(x||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"");
const primera=i=>String((i&&i.texto)||"").split("\n")[0].trim();
const colorIdea=i=>{try{return colorDe("ideas",i)}catch(_){return "#fff4a8"}};
const ideaNum=n=>ideasL().find(i=>String(i.numero)===String(n));
/* el post-it de un proyecto: el que eligió Lenny, o el que tiene el nombre del proyecto en el título */
function ideaDeProy(nombre,titulo){const k=norm(nombre);if(!k)return null;const m=conf.proy||{};
  if(Object.prototype.hasOwnProperty.call(m,k)){const id=m[k];return id?ideasL().find(i=>i.id===id)||null:null}
  const claves=[k,norm(titulo)].filter(x=>x&&x.length>=4);
  const cands=ideasL().filter(i=>{const t=norm(primera(i));return t&&claves.some(c=>t.startsWith(c)||(c.length>=8&&t.includes(c)))});
  cands.sort((a,b)=>((b.bloques||[]).length-(a.bloques||[]).length)||((a.dentro?1:0)-(b.dentro?1:0)));return cands[0]||null}
function abrirPostit(id){const i=ideasL().find(x=>x.id===id);if(!i){aviso("No encontré ese post-it.");return}
  if(enCelu&&window.__celu&&window.__celu.abrirIdea){window.__celu.abrirIdea(id);return}
  salir();try{if(typeof setVista==="function"&&vista!=="ideas")setVista("ideas")}catch(_){}
  setTimeout(()=>{try{abrir("ideas",id)}catch(e){console.error(e)}},30)}
function chipIdea(i,extra){const b=btn("ag-pi",null,()=>abrirPostit(i.id),"Abrir el post-it #"+(i.numero||"?"));b.style.setProperty("--c",colorIdea(i));
  b.append(mk("b",null,"#"+(i.numero||"?")),document.createTextNode(" "+(extra||primera(i)).slice(0,38)));return b}
function chipProy(nombre){if(!nombre)return null;const pr=((hoyRes&&hoyRes.proyectos)||[]).find(x=>norm(x.nombre)===norm(nombre));const i=ideaDeProy(nombre,pr&&pr.titulo);
  if(i)return chipIdea(i,nombre);const s=mk("span","ag-pi sin",nombre);return s}
/* «#9» en el texto de una fecha la une al post-it #9 */
function sacarRef(t){const m=/(?:^|\s)#(\d{1,5})\b/.exec(t||"");if(!m)return {t,p:null};const i=ideaNum(m[1]);return {t:(t.slice(0,m.index)+t.slice(m.index+m[0].length)).replace(/\s+/g," ").trim()||t,p:i?i.id:null}}
const hechoK=k=>{const h=conf.hechos;return !!(h&&h.fecha===hoyK()&&(h.k||[]).includes(k))};
/* lo que tachás se va: queda un ratito tachado (se desvanece) y desaparece. «Ver lo que tachaste» lo muestra para destacharlo */
const SALE_MS=900,sale=new Map();let verTachHoy=false,verTachMails=false;
const saliendo=k=>sale.has(k)&&Date.now()-sale.get(k)<SALE_MS;
function despedir(ks){const t=Date.now();for(const k of ks)sale.set(k,t);clearTimeout(despedir.t);despedir.t=setTimeout(()=>{limpiarSale();pintarHoy();pintarMails();pintarFest()},SALE_MS+50)}
function limpiarSale(){const t=Date.now();for(const [k,x] of sale)if(t-x>=SALE_MS)sale.delete(k)}
function conSale(el,k){if(!el)return el;el.classList.add("ag-sale");el.style.animationDelay=-(Date.now()-(sale.get(k)||Date.now()))+"ms";return el}
function pieTach(n,ver,fn){if(!n&&!ver)return null;const w=mk("div","ag-pie");w.append(btn("ag-link",ver?"Ocultar lo que tachaste":"Ver lo que tachaste hoy ("+n+")",fn));return w}
function marcarHecho(k){const hoy=hoyK();const h=conf.hechos&&conf.hechos.fecha===hoy?{fecha:hoy,k:[...(conf.hechos.k||[])]}:{fecha:hoy,k:[]};
  if(h.k.includes(k))h.k=h.k.filter(x=>x!==k);else{h.k=[...h.k,k];despedir([k])}conf.hechos=h;guardarConf();pintarHoy();pintarMails()}
/* tacha (o destacha) varias claves de una: el tilde grande de un ítem con subtareas */
function marcarVarios(poner,quitar){const hoy=hoyK();const h=conf.hechos&&conf.hechos.fecha===hoy?{fecha:hoy,k:[...(conf.hechos.k||[])]}:{fecha:hoy,k:[]};
  const set=new Set(h.k);for(const k of poner||[])set.add(k);for(const k of quitar||[])set.delete(k);h.k=[...set];conf.hechos=h;if(poner&&poner.length)despedir(poner);guardarConf();pintarHoy()}
/* el texto de una frase de «Hoy conviene» se puede cambiar: el cambio vale para el resumen de hoy (config/agenda.json → cambios), como los tachados */
const cambioK=k=>{const c=conf.cambios;return c&&c.fecha===hoyK()&&c.k&&typeof c.k[k]==="string"?c.k[k]:""};
function guardarCambio(k,v,orig){const hoy=hoyK();const m=conf.cambios&&conf.cambios.fecha===hoy&&conf.cambios.k?{...conf.cambios.k}:{};
  if(!v||v===orig)delete m[k];else m[k]=v;conf.cambios={fecha:hoy,k:m};guardarConf();pintarHoy()}
function editableHoy(tx,k,orig){
  tx.onclick=()=>{if(tx.isContentEditable)return;tx.contentEditable="true";tx.focus();const s=getSelection(),rg=document.createRange();rg.selectNodeContents(tx);rg.collapse(false);s.removeAllRanges();s.addRange(rg)};
  tx.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"&&tx.isContentEditable){e.preventDefault();tx.blur()}else if(e.key==="Escape"&&tx.isContentEditable){tx.contentEditable="false";pintarHoy()}else if(e.key==="Enter")tx.click()};
  tx.onblur=()=>{if(!tx.isContentEditable)return;tx.contentEditable="false";const v=tx.textContent.replace(/\s+/g," ").trim();
    if(v===(cambioK(k)||orig)){pintarHoy();return}guardarCambio(k,v,orig);if(!v)aviso("Volvió al texto original.")}}
const tz=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Argentina/Buenos_Aires"}catch(_){return "America/Argentina/Buenos_Aires"}})();

/* ---------- estilos ---------- */
const est=mk("style");est.id="agenda-css";est.textContent=`
#agenda{position:fixed;inset:0;z-index:9;color:var(--ink)}
#agenda[hidden]{display:none}
body.en-agenda .barra>:not(.grupo):not(.mas-menu){display:none!important}
body.en-agenda>.volver-centro{display:none!important}
body.en-agenda #vp-main,body.en-agenda #lista-plana,body.en-agenda #zoom-main,body.en-agenda .lateral,body.en-agenda .composer,body.en-agenda .gcal-p{visibility:hidden!important}
#ag-vp{cursor:grab}
#ag-vp .ag-mod{position:absolute;left:0;top:0;cursor:auto}
#ag-vp .ag-mod.moviendo{z-index:5;filter:drop-shadow(0 18px 26px rgba(0,0,0,.35))}
.ag-fantasma{position:absolute;border:2px dashed rgba(255,253,246,.75);border-radius:6px;background:rgba(255,253,246,.08);pointer-events:none}
#ag-vp .ag-mod.moviendo .ag-tit,#ag-vp .ag-mod.moviendo .ag-cab-h{cursor:grabbing}
.ag-tit,.ag-cab-h{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
.ag-ancho{position:absolute;left:0;top:0;width:18px;cursor:ew-resize;touch-action:none}
.ag-ancho::after{content:"";position:absolute;left:7px;top:50%;width:4px;height:46px;margin-top:-23px;border-radius:2px;background:rgba(255,253,246,.22);transition:background .15s}
.ag-ancho:hover::after,.ag-ancho.activo::after{background:rgba(255,253,246,.7)}
@media (hover:none){.ag-ancho::after{background:rgba(255,253,246,.35)}}
.ag-cab{color:var(--paper);padding-bottom:4px}
.ag-cab h1{margin:0;font:800 clamp(30px,4vw,46px)/1.02 var(--hand);letter-spacing:-.01em}
.ag-cab p{margin:6px 0 0;font:500 15px var(--ui);color:rgba(255,253,246,.78)}
/* en la app del celu: una columna que se recorre para abajo, con la barra de la app abajo */
#agenda.ag-celu{z-index:51;bottom:var(--celu-tabs,72px)}
#agenda.ag-celu.ag-tapado{visibility:hidden!important}
#agenda.ag-celu #ag-vp{overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y;cursor:auto}
#agenda.ag-celu #ag-vp>.capa{position:static;transform:none!important;display:flex;flex-direction:column;gap:24px;padding:calc(env(safe-area-inset-top,0px) + 16px) 14px 28px}
#agenda.ag-celu .ag-mod{position:static!important;width:auto!important}
#agenda.ag-celu .ag-tit,#agenda.ag-celu .ag-cab-h{cursor:auto;touch-action:auto}
#agenda.ag-celu .ag-ancho,#agenda.ag-celu .ag-fantasma,#agenda.ag-celu #ag-zoom,#agenda.ag-celu .volver-centro{display:none!important}
#ag-zoom .ag-reac{width:auto;padding:0 12px;font-size:.8rem;border-radius:999px}
.ag-tit{display:flex;align-items:center;gap:8px;min-height:34px;margin:0 0 10px;color:var(--paper)}
.ag-tit h2{margin:0;flex:1;font:800 22px var(--hand)}
.ag-chip{border:0;border-radius:999px;background:var(--chip-bg);color:var(--ink);font:600 12.5px var(--ui);padding:6px 11px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.22);text-decoration:none;white-space:nowrap}
.ag-chip:hover{background:var(--paper)}
.ag-chip[aria-pressed="true"]{background:var(--ink);color:var(--paper)}
.ag-seg{display:flex;gap:2px;background:var(--chip-bg);border-radius:999px;padding:3px;box-shadow:0 2px 8px rgba(0,0,0,.22)}
.ag-seg .ag-chip{box-shadow:none;background:transparent;padding:5px 10px}.ag-seg .ag-chip[aria-pressed="true"]{background:var(--ink)}
.ag-hoja{background:var(--paper);border-radius:4px;box-shadow:0 1px 1px rgba(0,0,0,.12),0 12px 18px -10px rgba(20,10,0,.55);padding:6px 16px 12px}
/* Se viene */
.ag-dia{padding:10px 0 6px;border-bottom:1px solid rgba(43,37,32,.08)}
.ag-dia:last-of-type{border-bottom:0}
.ag-dia-cab{display:flex;align-items:baseline;gap:8px;margin:0 0 4px}
.ag-dia-cab b{font:700 15px var(--hand)}
.ag-dia-cab span{font:600 10.5px var(--mono);color:var(--soft);text-transform:uppercase;letter-spacing:.04em}
.ag-dia.hoy .ag-dia-cab b{font-size:17px}
.ag-it{display:grid;grid-template-columns:44px 10px 1fr auto;gap:0 8px;align-items:start;padding:4px 0;font:500 14.5px/1.35 var(--ui)}
.ag-hora{font:600 11.5px/20px var(--mono);color:var(--soft)}
.ag-punto{width:8px;height:8px;margin-top:6px;border-radius:50%;background:var(--c,#2b2520)}
.ag-it.fecha .ag-punto{border-radius:1px;transform:rotate(45deg) scale(.9)}
.ag-txt{min-width:0;overflow-wrap:anywhere}
.ag-txt a{color:inherit;text-decoration:none}.ag-txt a:hover{text-decoration:underline}
.ag-txt small{display:block;font:500 11.5px var(--ui);color:var(--soft)}
.ag-txt[contenteditable="true"]{outline:0;background:rgba(255,231,106,.35);border-radius:3px;cursor:text}
.ag-it.fecha .ag-txt{cursor:text}
.ag-frase{cursor:text;border-radius:3px}.ag-frase:hover{background:rgba(255,231,106,.2)}
.ag-acc{display:flex;gap:2px;opacity:0;transition:opacity .15s}
.ag-it:hover .ag-acc,.ag-it:focus-within .ag-acc{opacity:1}
@media (hover:none){.ag-acc{opacity:.7}}
.ag-acc button{border:0;background:none;color:var(--soft);font:600 14px var(--ui);width:24px;height:22px;border-radius:5px;cursor:pointer;padding:0}
.ag-acc button:hover{background:rgba(43,37,32,.08);color:var(--ink)}
.ag-it.hecha .ag-txt{text-decoration:line-through;color:var(--soft)}
.ag-vacio{margin:12px 0 6px;font:500 14px/1.45 var(--ui);color:var(--soft)}
.ag-nueva{width:100%;box-sizing:border-box;border:0;border-top:1px dashed rgba(43,37,32,.22);background:transparent;margin-top:8px;padding:10px 0 4px;font:500 14px var(--ui);color:var(--ink);outline:0}
.ag-nueva::placeholder{color:rgba(43,37,32,.45)}
.ag-pie{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin-top:8px;font:500 12px var(--ui);color:var(--soft)}
.ag-link{border:0;background:none;padding:0;font:600 12px var(--ui);color:var(--link);cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.ag-pasadas{margin-top:6px;padding-top:4px;border-top:1px solid rgba(43,37,32,.08)}
/* conectar Google */
.ag-g{margin:10px 0 4px;padding:12px 14px;border-radius:10px;background:rgba(43,37,32,.045);font:500 13.5px/1.45 var(--ui)}
.ag-g b{display:block;font:700 14px var(--ui);margin-bottom:4px}
.ag-g ol{margin:6px 0 8px;padding-left:20px}.ag-g li{margin:2px 0}
.ag-g code{font:600 12px var(--mono);background:rgba(43,37,32,.07);padding:1px 5px;border-radius:4px}
.ag-g a{color:var(--link)}
.ag-g .ag-fila{display:flex;gap:8px;margin-top:6px}
.ag-g input{flex:1;min-width:0;border:1px solid rgba(43,37,32,.2);border-radius:8px;padding:8px 10px;font:13px var(--ui);background:#fff}
.ag-si{border:0;border-radius:999px;background:var(--ink);color:var(--paper);font:600 13px var(--ui);padding:8px 14px;cursor:pointer;white-space:nowrap}
/* post-its conectados */
.ag-pi{display:inline-flex;align-items:center;gap:4px;max-width:100%;border:0;border-radius:999px;background:var(--c,#ece6d8);color:var(--ink);font:600 11px/1 var(--ui);padding:4px 8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;box-shadow:inset 0 0 0 1px rgba(43,37,32,.12)}
.ag-pi b{font:700 10.5px var(--mono)}.ag-pi:hover{filter:brightness(.96)}.ag-pi.sin{background:rgba(43,37,32,.07);cursor:default}
.ag-txt .ag-pi{margin:3px 0 0;display:flex;width:fit-content}.ag-cuerpo .ag-pi{justify-self:start}
/* Hoy y mails */
.ag-lin{display:grid;grid-template-columns:22px 1fr;gap:0 8px;align-items:start;padding:7px 0;border-bottom:1px solid rgba(43,37,32,.07);font:500 14.5px/1.35 var(--ui)}
.ag-lin:last-child{border-bottom:0}
.ag-sale{animation:ag-sale .9s ease-in forwards;pointer-events:none}
@keyframes ag-sale{0%,45%{opacity:1}100%{opacity:0}}
.ag-una:not(.ver-hechas) .tr-item.hecha:not(.ag-sale){display:none}
.ag-una-pie{display:flex;justify-content:space-between;gap:12px;margin-top:6px}.ag-una-pie .ag-sacar{margin:0}.ag-una-pie>.ag-sacar:last-child{margin-left:auto}
.ag-ok{width:17px;height:17px;margin-top:1px;border:1.5px solid rgba(43,37,32,.55);border-radius:4px;background:#fff;cursor:pointer;padding:0;font:700 12px/1 var(--ui);color:var(--ink)}
.ag-lin.hecha .ag-cuerpo>span:first-child{text-decoration:line-through;color:var(--soft)}
.ag-subs{display:grid;gap:2px;margin:3px 0 1px}
.ag-sub{display:grid;grid-template-columns:18px 1fr;gap:0 7px;align-items:start;font:500 13.5px/1.35 var(--ui)}
.ag-sub .ag-ok{width:15px;height:15px;font-size:10.5px;margin-top:1px}
.ag-sub.hecha .ag-txt{text-decoration:line-through;color:var(--soft)}
.ag-cuerpo{min-width:0;display:grid;gap:3px;overflow-wrap:anywhere}
.ag-urg{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--danger);margin:0 6px 1px 0;vertical-align:middle}
.ag-mail-de{font:700 13px var(--ui)}.ag-mail-as{font:500 12.5px var(--ui);color:var(--soft)}
.ag-cuerpo a.ag-ir{font:600 12px var(--ui);color:var(--link);text-decoration:none}.ag-cuerpo a.ag-ir:hover{text-decoration:underline}
.ag-avisos{margin:8px 0 2px;padding:8px 10px;border-radius:8px;background:rgba(255,231,106,.35);font:500 12.5px/1.4 var(--ui)}
/* Proyectos */
.ag-proys{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:22px;align-items:start}
.ag-proy{background:var(--paper);border-radius:4px;box-shadow:0 1px 1px rgba(0,0,0,.12),0 12px 18px -10px rgba(20,10,0,.55);overflow:hidden;display:flex;flex-direction:column}
.ag-proy-cab{background:var(--c,#ece6d8);padding:10px 14px 9px;display:flex;align-items:baseline;gap:8px}
.ag-proy-cab h3{margin:0;flex:1;font:800 17px/1.15 var(--hand);min-width:0}
.ag-proy-cab small{font:600 10.5px var(--mono);color:rgba(43,37,32,.65);white-space:nowrap}
.ag-proy-in{padding:10px 14px 12px;display:grid;gap:8px;font:500 13.5px/1.4 var(--ui)}
.ag-proy-in p{margin:0}
.ag-prox{font:600 13px var(--ui)}.ag-prox span{font:600 10.5px var(--mono);color:var(--soft);text-transform:uppercase;margin-left:6px}
.ag-proy ul{margin:0;padding-left:17px;color:var(--ink)}.ag-proy li{margin:2px 0}
.ag-mas{font:500 12px var(--ui);color:var(--soft)}
.ag-conex{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:8px;border-top:1px solid rgba(43,37,32,.08)}
.ag-comparte .ag-vacio{margin:8px 0 0}
.ag-tag{font:600 11px var(--ui);color:var(--soft);background:rgba(43,37,32,.06);border-radius:999px;padding:4px 8px;border:0;cursor:pointer}
.ag-tag:hover{background:rgba(43,37,32,.12);color:var(--ink)}
.ag-viejo{color:var(--danger)}
.ag-buscar{width:100%;box-sizing:border-box;border:1px solid rgba(43,37,32,.2);border-radius:8px;padding:7px 9px;font:13px var(--ui);margin-bottom:4px}
/* Pendientes */
.ag-pend{display:grid;gap:22px}
.ag-pend .tareas{position:relative;left:auto;top:auto;width:auto;max-width:none;z-index:auto}
.ag-sacar{display:block;margin:6px 2px 0 auto;border:0;background:none;font:600 11.5px var(--ui);color:rgba(255,253,246,.7);cursor:pointer;padding:0}
.ag-sacar:hover{color:var(--paper);text-decoration:underline}
.ag-form{display:grid;gap:8px}
.ag-form input,.ag-form textarea{border:1px solid rgba(43,37,32,.18);border-radius:8px;padding:9px 10px;font:500 14px/1.4 var(--ui);background:#fff;color:var(--ink);resize:vertical}
.ag-form input{font:800 17px var(--hand)}
.ag-form .ag-fila{display:flex;gap:8px;justify-content:flex-end}
.ag-no{border:0;border-radius:999px;background:rgba(43,37,32,.08);color:var(--ink);font:600 13px var(--ui);padding:8px 14px;cursor:pointer}
.ag-elegir{display:grid;gap:2px;max-height:320px;overflow:auto}
.ag-elegir button{display:flex;gap:10px;align-items:baseline;text-align:left;border:0;background:none;border-radius:7px;padding:8px;font:500 14px var(--ui);color:var(--ink);cursor:pointer}
.ag-elegir button:hover{background:rgba(43,37,32,.06)}
.ag-elegir span{font:600 11px var(--mono);color:var(--soft);white-space:nowrap}
@keyframes agRecien{0%,40%{background:rgba(255,214,90,.55)}100%{background:transparent}}
.ag-it.ag-recien{animation:agRecien 2.6s ease-out;border-radius:4px}
/* Festivales y convocatorias */
.ag-c-fest .ag-tit{flex-wrap:wrap}.ag-c-fest .ag-tit h2{flex:1 1 auto}
.ag-fest{container-type:inline-size;padding-top:12px}
.fs-filtro{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px}
.ag-comparte .ag-tag[aria-pressed="true"],.fs-filtro .ag-tag[aria-pressed="true"],.fs-ests .ag-tag[aria-pressed="true"]{background:var(--ink);color:var(--paper)}
.fs-mes{display:flex;align-items:baseline;gap:8px;width:100%;border:0;border-top:1px solid rgba(43,37,32,.14);background:none;color:var(--ink);padding:11px 0 7px;font:700 15px var(--hand);text-align:left;cursor:pointer}
.fs-mes span{font:600 10.5px var(--mono);color:var(--soft)}.fs-mes i{margin-left:auto;font:600 13px var(--ui);color:var(--soft)}
.fs-it{display:grid;grid-template-columns:22px 1fr auto;gap:0 8px;align-items:start;padding:7px 0;border-top:1px solid rgba(43,37,32,.07);font:500 14.5px/1.35 var(--ui)}
.fs-nom{border:0;background:none;padding:0;margin:0;color:inherit;font:600 14.5px/1.35 var(--ui);text-align:left;cursor:pointer;overflow-wrap:anywhere}
.fs-nom:hover{text-decoration:underline;text-underline-offset:2px}
.fs-it.duda .fs-nom{font-weight:500;color:var(--muted)}
.fs-imp{background:#ffc2a1;border-radius:3px;padding:1px 5px;margin-left:-5px;-webkit-box-decoration-break:clone;box-decoration-break:clone;color:var(--ink);font-weight:600}
.fs-filtro .ag-tag.fs-solo{background:#ffc2a1;color:var(--ink)}.fs-filtro .ag-tag.fs-solo[aria-pressed="true"]{box-shadow:inset 0 0 0 1.5px var(--ink)}
.fs-it.hecha .fs-nom{text-decoration:line-through;color:var(--soft)}
.fs-sub{display:block;font:500 12px/1.4 var(--ui);color:var(--soft)}
.fs-cie{text-align:right;font:600 12.5px/20px var(--mono);white-space:nowrap}
.fs-cie small{display:block;font:500 11px/1.3 var(--ui);color:var(--soft)}
.fs-cie.ya,.fs-cie.ya small{color:var(--danger)}
.fs-det{grid-column:2/-1;display:grid;gap:7px;margin:6px 0 4px;padding:10px 12px;border-radius:8px;background:rgba(43,37,32,.045);font:500 13px/1.45 var(--ui);overflow-wrap:anywhere}
.fs-det p{margin:0}.fs-det .fs-ojo{color:var(--danger)}
.fs-ests{display:flex;flex-wrap:wrap;gap:5px}.fs-mas{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
.fs-mas a{font:600 12px var(--ui);color:var(--link);text-decoration:none}.fs-mas a:hover{text-decoration:underline}
.fs-fila{display:grid;grid-template-columns:172px 1fr;gap:0 10px;align-items:center;border-top:1px solid rgba(43,37,32,.07)}
.fs-fila .fs-nom{padding:5px 0;font-size:13px;line-height:1.25}
.fs-fila .fs-det{grid-column:1/-1}
.fs-pista{position:relative;align-self:stretch;min-height:30px;overflow:hidden;background:repeating-linear-gradient(to right,rgba(43,37,32,.11) 0 1px,transparent 1px calc(100%/var(--m)))}
.fs-meses{display:grid;grid-template-columns:repeat(var(--m),1fr);font:600 10.5px var(--mono);color:var(--soft);text-transform:uppercase}
.fs-meses span{padding:2px 0 5px 3px;overflow:hidden;white-space:nowrap}
.fs-cab{position:static;border-top:0}
.fs-pista>*{position:absolute}
.fs-eje{top:0;bottom:0;background:rgba(255,214,90,.42)}
.fs-hoy{top:0;bottom:0;width:0;border-left:1.5px dashed var(--danger)}
.fs-barra{top:50%;height:12px;margin-top:-6px;min-width:6px;box-sizing:border-box;border-radius:3px;background:var(--e);border:1.5px solid var(--e)}
.fs-barra.apx{background:transparent;border-style:dashed}
.fs-cierre{top:50%;width:7px;height:7px;margin:-4px 0 0 -3px;box-sizing:border-box;transform:rotate(45deg);background:var(--paper);border:1.5px solid var(--e)}
.fs-cuando{top:50%;transform:translateY(-50%);font:600 10.5px var(--mono);white-space:nowrap;color:var(--ink);pointer-events:none}
.fs-ref{display:flex;flex-wrap:wrap;gap:5px 14px;margin:10px 0 2px;font:500 11.5px var(--ui);color:var(--soft)}
.fs-ref span{display:inline-flex;align-items:center;gap:5px}.fs-ref i{position:static!important;display:inline-block;margin:0!important;flex:none}
.fs-ref .fs-barra{width:16px;height:9px}.fs-ref .fs-eje{width:12px;height:12px}
.fs-rec h3{margin:14px 0 2px;font:800 16px var(--hand)}.fs-rec>p{margin:0;font:500 13.5px/1.45 var(--ui);color:var(--soft)}
.fs-paso{display:grid;grid-template-columns:150px 1fr;gap:2px 14px;padding:7px 0;border-top:1px solid rgba(43,37,32,.07);font:500 14px/1.4 var(--ui)}
.fs-paso b{font:700 13px/1.45 var(--ui)}.fs-paso small{display:block;font:500 12.5px/1.45 var(--ui);color:var(--soft)}
@container (max-width:520px){.fs-fila{grid-template-columns:1fr}.fs-fila .fs-nom{padding:6px 0 0}.fs-cab>:first-child{display:none}.fs-pista{min-height:24px}.fs-meses{font-size:9.5px}.fs-paso{grid-template-columns:1fr}}
/* Gastos y Peso: cada uno ocupa toda la pantalla, como Guiones */
#ag-sec{position:fixed;inset:0;z-index:9;overflow:auto;color:var(--ink);padding:92px 24px 48px;box-sizing:border-box}
#ag-sec[hidden]{display:none}
#ag-sec>section{max-width:1000px;margin:0 auto}#ag-sec>.ag-c-peso{max-width:760px}
#ag-sec .ag-tit{cursor:auto;touch-action:auto;margin-bottom:14px}#ag-sec .ag-tit h2{font-size:34px}
#ag-sec .ag-hoja{padding:12px 24px 18px}
#ag-sec .gs-tot b{font-size:38px}
.gs-dos{display:grid;grid-template-columns:1fr 1fr;gap:0 44px;align-items:start}.gs-dos>div{min-width:0}
#ag-sec .ag-nueva{border:1px solid rgba(43,37,32,.2);border-radius:8px;background:#fff;margin:12px 0 2px;padding:11px 12px;font-size:16px}#ag-sec .ag-nueva:focus{outline:0;border-color:var(--ink)}
.gs-volver{display:none}
@media (max-width:760px){.gs-dos{grid-template-columns:1fr}#ag-sec{padding-left:14px;padding-right:14px}#ag-sec .ag-hoja{padding:8px 16px 14px}#ag-sec .gs-tot b{font-size:30px}}
#ag-sec.ag-celu{z-index:51;bottom:var(--celu-tabs,72px);background:#f5efe3;padding:calc(env(safe-area-inset-top,0px) + 10px) 14px 28px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
#ag-sec.ag-celu .ag-tit{color:var(--ink);flex-wrap:wrap}#ag-sec.ag-celu .ag-tit h2{font-size:30px}
#ag-sec.ag-celu .gs-volver{display:block;flex:0 0 100%;text-align:left;border:0;background:none;padding:6px 0;font:600 16px var(--ui);color:var(--ink);cursor:pointer}
.gs-mes{display:flex;align-items:center;gap:2px}.gs-mes span{color:var(--ink);font:600 12.5px var(--ui);padding:0 4px;white-space:nowrap}
.gs-mes .ag-chip:disabled{opacity:.35;cursor:default}
.gs-tot{display:flex;flex-wrap:wrap;gap:6px 30px;padding:10px 0 6px}
.gs-tot b{display:block;font:800 30px/1.1 var(--hand);overflow-wrap:anywhere}.gs-tot span{font:500 12.5px var(--ui);color:var(--soft)}
.gs-sub{margin:12px 0 4px;font:700 13px var(--ui)}
.gs-cat{display:grid;grid-template-columns:96px 1fr auto;gap:0 10px;align-items:center;padding:4px 0;font:500 13.5px/1.3 var(--ui)}
.gs-cat i{display:block;height:12px;min-width:3px;border-radius:0 4px 4px 0;background:#2f7d4f}.gs-cat.usd i{background:#2563ab}
.gs-cat b,.gs-it b{font:600 12.5px var(--mono);white-space:nowrap}
.gs-it{display:grid;grid-template-columns:46px 1fr auto;gap:0 8px;align-items:baseline;padding:6px 0;border-top:1px solid rgba(43,37,32,.07);font:500 14px/1.35 var(--ui)}
.gs-it>span:first-child{font:600 11.5px var(--mono);color:var(--soft)}.gs-it>span:nth-child(2){min-width:0;overflow-wrap:anywhere}
.gs-it small{display:block;font:500 11.5px var(--ui);color:var(--soft)}
.ps-graf{position:relative;margin:6px 0 2px;touch-action:pan-y}.ps-graf svg{display:block;width:100%;height:170px;overflow:visible}
.ps-graf text{font:500 11px var(--ui);fill:var(--soft)}
.ps-dato{position:absolute;top:-4px;transform:translateX(-50%);background:var(--ink);color:var(--paper);border-radius:6px;padding:4px 8px;font:600 12px var(--ui);white-space:nowrap;pointer-events:none}
.ps-it{grid-template-columns:86px 1fr auto}.ps-it .ag-acc{opacity:.7}
/* Calendario */
.ag-cal{padding:0;overflow:hidden;display:flex;flex-direction:column;height:min(760px,calc(100vh - 250px));min-height:460px}
/* el pie de Google («Añadir a Google Calendar» y el logo) queda afuera: el iframe es más alto que la caja y la caja lo recorta */
.ag-cal{container-type:inline-size}
.ag-cal iframe{flex:none;height:calc(100% + 48px);border:0;width:100%;background:#fff}
@container (max-width:560px){.ag-cal iframe{height:calc(100% + 72px)}}
.ag-cal .ag-vacio{margin:18px}
`;
document.head.append(est);

/* ---------- la vista ---------- */
const raiz=mk("section");raiz.id="agenda";raiz.hidden=true;raiz.setAttribute("aria-label","Dashboard");
const cab=mk("section","ag-cab ag-c-cab"),h1=mk("h1","ag-cab-h"),sub=mk("p");cab.append(h1,sub);
const cHoy=mk("section","ag-c-hoy"),cViene=mk("section","ag-c-viene"),cMails=mk("section","ag-c-mails"),cProy=mk("section","ag-c-proy"),cPend=mk("section","ag-c-pend"),cCal=mk("section","ag-c-cal"),cFest=mk("section","ag-c-fest"),cGas=mk("section","ag-c-gas"),cPeso=mk("section","ag-c-peso");cFest.hidden=true;
/* solo Lenny (y la muestra con datos de mentira) */
const MIOS=PRUEBA||esLenny();
cPend.addEventListener("click",tachoEnPend,true);
/* el dashboard es una plancha más: se mueve para todos lados (arrastrando el fondo, rueda = zoom, pellizco) y cada módulo se agarra del título */
const vpA=mk("div","vista"),capaA=mk("div","capa");vpA.id="ag-vp";vpA.append(capaA);
const MODS={cab,hoy:cHoy,mails:cMails,viene:cViene,proy:cProy,fest:cFest,pend:cPend,cal:cCal};
const ANCHOS={};
for(const [k,m] of Object.entries(MODS)){m.classList.add("ag-mod");m.dataset.k=k;capaA.append(m);if(k==="cab")continue;const a=mk("div","ag-ancho");a.title="Arrastrá para hacerlo más ancho o más angosto";a.dataset.k=k;capaA.append(a);ANCHOS[k]=a}
const zoomA=mk("div","zoom grupo");zoomA.id="ag-zoom";
zoomA.append(btn(null,"−",null,"Alejar"),mk("span","pct"),btn(null,"+",null,"Acercar"),btn("todo","Ver todo",null,"Ver todo el dashboard"));
{const [a,,b,c]=zoomA.children;a.dataset.z="out";b.dataset.z="in";c.dataset.z="fit"}
const reac=btn("ag-reac","Reacomodar",()=>{const k=claveLay();if(!conf.pos||!conf.pos[k])return;const pos={...conf.pos};delete pos[k];conf.pos=pos;guardarConf();acomodar();vistaInicial();aviso("Volvió al orden de siempre.")},"Volver los módulos al orden de siempre");
reac.hidden=true; /* Lenny no lo quiere en la barra del zoom: queda armado pero fuera de la vista */
raiz.append(vpA,zoomA);
let lzA=null;
let tab=null;
/* la «Hoja de ruta» (ruta.js): otra vista del Dashboard, con su pestaña. Aparece solo si la plancha tiene config/ruta.json */
let tabR=null,enRuta=false;
const ruta=window.__ruta?window.__ruta({mk,btn,nid,aviso,MESES,volver:()=>irRuta(false),convs:()=>convs(),prox:x=>proxCierre(x),pendiente:x=>porMandar(x),detalle:(x,t)=>detalleFest(x,t),lista:id=>misListas().find(l=>l.id===id),listas:()=>misListas(),cargado:()=>listasListas,tildar:(L,t)=>tildarTarea(L,t),guardarLista:L=>{guardarLista(L);pintarTareas()},nuevaLista:o=>nuevaLista(o),guardar:d=>{if(db)db.doc("config/ruta").set(d).catch(()=>aviso("No se pudo guardar. Revisá la conexión."))}}):null;
if(ruta)raiz.append(ruta.el);
const chipRuta=btn("ag-chip","Hoja de ruta →",()=>irRuta(true));chipRuta.style.marginTop="12px";chipRuta.hidden=true;cab.append(chipRuta);
function verRuta(){const si=enRuta&&!!ruta;raiz.classList.toggle("ag-en-ruta",si);chipRuta.hidden=!(enCelu&&ruta&&ruta.hay());if(ruta)ruta.ver(si&&abierta,enCelu)}
function marcarTabs(){if(enCelu)return;document.querySelectorAll(".barra .grupo .tab[role=tab]").forEach(b=>b.setAttribute("aria-selected",String(b===(enRuta&&tabR?tabR:tab))))}
function irRuta(si){const antes=enRuta;enRuta=!!si;if(!enCelu)LSs("agenda_ruta",enRuta?"1":"");if(!abierta){entrar();return}verRuta();marcarTabs();if(antes&&!enRuta)pintarTodo()}
/* mientras estás leyendo el Dashboard, la web no se recarga sola por una versión nueva (index.html, «Actualización sola»): espera a que te vayas y vuelvas, o a 10 minutos sin tocar nada */
let tocado=0;for(const e of ["pointerdown","pointermove","wheel","keydown","touchmove"])addEventListener(e,()=>{tocado=Date.now()},{passive:true,capture:true});
document.addEventListener("visibilitychange",()=>{if(document.hidden)tocado=0});window.__leyendo=()=>(abierta||!!seccion)&&Date.now()-tocado<600000;
/* llegaron los datos de la hoja de ruta: recién ahí aparece la pestaña */
function llegoRuta(d){if(!ruta)return;ruta.datos(d);
  if(d&&!tabR&&tab){tabR=mk("button","tab");tabR.id="tab-ruta";tabR.type="button";tabR.setAttribute("role","tab");tabR.setAttribute("aria-selected","false");tabR.textContent="Hoja de ruta";tabR.title="El año a grandes rasgos";tabR.onclick=()=>irRuta(true);tab.after(tabR);if(abierta)marcarTabs()}
  if(!d){enRuta=false;if(tabR){tabR.remove();tabR=null}if(abierta)marcarTabs()}
  verRuta()}

function pintarCab(){const d=new Date();h1.textContent=DIAS_L[d.getDay()]+" "+d.getDate()+" de "+MESES[d.getMonth()];
  const fin=new Date(d.getFullYear(),11,31),n=Math.round((new Date(fin.getFullYear(),fin.getMonth(),fin.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);
  const fresco=hoyRes&&hoyRes.fecha===hoyK();
  sub.textContent=[fresco&&hoyRes.saludo?hoyRes.saludo:"",n>0&&n<=31?(n===1?"Mañana termina el año":"Faltan "+n+" días para fin de año"):""].filter(Boolean).join(" · ")}
const pendientesHoy=()=>fechas.filter(f=>!f.hecho&&f.d===hoyK()).length+eventos.filter(e=>e.d===hoyK()).length;

/* ---------- lo que deja el Buen día ---------- */
function estadoResumen(){if(!hoyCargado)return "Cargando…";if(!hoyRes)return "Todavía no hay resumen: lo deja el «Buen día» cada mañana.";
  if(hoyRes.fecha!==hoyK())return "Es el resumen del "+corta(hoyRes.fecha)+". El de hoy llega con el «Buen día» de la mañana.";return ""}
function pintarHoy(){if(document.activeElement&&cHoy.contains(document.activeElement)&&document.activeElement.isContentEditable)return; /* está cambiando una frase: no se la piso */
  const t=mk("div","ag-tit");t.append(mk("h2",null,"Hoy conviene"));const h=mk("div","ag-hoja");
  const its=(hoyRes&&Array.isArray(hoyRes.hoy)?hoyRes.hoy:[]).filter(x=>x&&x.t);const est=estadoResumen();
  if(est)h.append(mk("p","ag-vacio",est));
  let ocultos=0,vistos=0;
  for(const it of its){const k="h:"+norm(it.t).slice(0,40);
    /* «sub»: subtareas que se tildan de a una; el ítem queda hecho cuando están todas */
    const subs=(Array.isArray(it.sub)?it.sub:[]).filter(x=>typeof x==="string"&&x.trim()).map(x=>({t:x.trim(),k:k+"|"+norm(x).slice(0,40)}));
    const hecho=hechoK(k)||(subs.length>0&&subs.every(x=>hechoK(x.k)));const seVa=hecho&&(saliendo(k)||subs.some(x=>saliendo(x.k)));
    if(hecho&&!verTachHoy&&!seVa){ocultos++;continue}vistos++;
    const r=mk("div","ag-lin"+(hecho?" hecha":""));if(seVa&&!verTachHoy)conSale(r,saliendo(k)?k:(subs.find(x=>saliendo(x.k))||{}).k);
    const ok=btn("ag-ok",hecho?"✓":"",()=>{if(!subs.length){marcarHecho(k);return}const ks=[k,...subs.map(x=>x.k)];if(hecho)marcarVarios([],ks);else marcarVarios(ks,[])},hecho?"Destachar":subs.length?"Listo, ya está todo":"Listo, ya está");const c=mk("div","ag-cuerpo");const sp=mk("span");if(it.urg)sp.append(mk("i","ag-urg"));
    const tx=mk("span","ag-txt ag-frase",cambioK(k)||it.t);tx.title="Tocá para cambiar el texto";tx.tabIndex=0;sp.append(tx);editableHoy(tx,k,it.t);c.append(sp);
    if(subs.length){const ul=mk("div","ag-subs");for(const x of subs){const sh=hecho||hechoK(x.k);if(sh&&!hecho&&!verTachHoy&&!saliendo(x.k)){ocultos++;continue}const f=mk("div","ag-sub"+(sh?" hecha":""));if(sh&&!hecho&&!verTachHoy&&saliendo(x.k))conSale(f,x.k);
        const b=btn("ag-ok",sh?"✓":"",()=>{if(hechoK(k)){marcarVarios(subs.filter(y=>y!==x).map(y=>y.k),[k,x.k]);return}marcarHecho(x.k)},sh?"Destachar":"Listo, esta ya está");
        f.append(b,mk("span","ag-txt",x.t));ul.append(f)}c.append(ul)}
    const ch=chipProy(it.proy);if(ch)c.append(ch);r.append(ok,c);h.append(r)}
  if(!its.length&&!est)h.append(mk("p","ag-vacio","El Buen día no dejó nada para hoy."));
  else if(its.length&&!vistos&&!est)h.append(mk("p","ag-vacio","Ya tachaste todo lo de hoy. 🙌"));
  {const p=pieTach(ocultos,verTachHoy,()=>{verTachHoy=!verTachHoy;pintarHoy()});if(p)h.append(p)}
  const av=(hoyRes&&hoyRes.fecha===hoyK()&&Array.isArray(hoyRes.avisos)?hoyRes.avisos:[]).filter(Boolean);if(av.length){const a=mk("div","ag-avisos");a.append(av.join(" · "));h.append(a)}
  cHoy.replaceChildren(t,h)}
function pintarMails(){const t=mk("div","ag-tit");t.append(mk("h2",null,"Mails que piden algo"));const a=mk("a","ag-chip","↗");a.href="https://mail.google.com/mail/u/0/#inbox";a.target="_blank";a.rel="noopener";a.title="Abrir Gmail";t.append(a);
  const h=mk("div","ag-hoja");const ms=(hoyRes&&Array.isArray(hoyRes.mails)?hoyRes.mails:[]).filter(x=>x&&(x.asunto||x.pide));
  const est=estadoResumen();if(est&&!ms.length)h.append(mk("p","ag-vacio",est));else if(hoyRes&&!Array.isArray(hoyRes.mails))h.append(mk("p","ag-vacio","Este resumen no revisó los mails."));else if(!ms.length)h.append(mk("p","ag-vacio","Nada que pida respuesta. 🙌"));
  ms.sort((x,y)=>(y.urg?1:0)-(x.urg?1:0));let ocultos=0,vistos=0;
  for(const m of ms){const k="m:"+norm((m.url||"")+(m.asunto||"")).slice(-40),hecho=hechoK(k);if(hecho&&!verTachMails&&!saliendo(k)){ocultos++;continue}vistos++;
    const r=mk("div","ag-lin"+(hecho?" hecha":""));if(hecho&&!verTachMails&&saliendo(k))conSale(r,k);
    const ok=btn("ag-ok",hecho?"✓":"",()=>marcarHecho(k),hecho?"Destachar":"Ya lo respondí");const c=mk("div","ag-cuerpo");
    const sp=mk("span");if(m.urg)sp.append(mk("i","ag-urg"));sp.append(m.pide||m.asunto);c.append(sp);
    const de=mk("div");de.append(mk("span","ag-mail-de",(m.de||"")+(m.hasta?" · hasta el "+corta(m.hasta):"")));c.append(de);
    if(m.asunto&&m.pide)c.append(mk("span","ag-mail-as",m.asunto));
    const fila=mk("div");fila.style.cssText="display:flex;gap:8px;align-items:center;flex-wrap:wrap";
    if(m.url&&/^https:\/\/mail\.google\.com\//.test(m.url)){const l=mk("a","ag-ir","Abrir el mail ↗");l.href=m.url;l.target="_blank";l.rel="noopener noreferrer";fila.append(l)}
    const ch=chipProy(m.proy);if(ch)fila.append(ch);if(fila.children.length)c.append(fila);
    r.append(ok,c);h.append(r)}
  if(ms.length&&!vistos)h.append(mk("p","ag-vacio","Ya respondiste todo. 🙌"));
  {const p=pieTach(ocultos,verTachMails,()=>{verTachMails=!verTachMails;pintarMails()});if(p)h.append(p)}
  cMails.replaceChildren(t,h)}
/* ---------- Proyectos: el estado del doc + todo lo que tienen en la web ---------- */
function pintarProy(forzar){if(forzar!==true&&eligiendo&&document.activeElement&&document.activeElement.classList.contains("ag-buscar")&&cProy.contains(document.activeElement))return;
  const t=mk("div","ag-tit");t.append(mk("h2",null,"Proyectos"));const w=mk("div","ag-proys");
  const ps=(hoyRes&&Array.isArray(hoyRes.proyectos)?hoyRes.proyectos:[]).filter(p=>p&&p.nombre);
  if(!ps.length){const h=mk("div","ag-hoja");h.append(mk("p","ag-vacio",estadoResumen()||"El Buen día no trajo proyectos."));w.append(h)}
  const hoy=hoyK();
  for(const p of ps){const i=ideaDeProy(p.nombre,p.titulo),card=mk("article","ag-proy");if(i)card.style.setProperty("--c",colorIdea(i));
    const cab=mk("div","ag-proy-cab");cab.append(mk("h3",null,p.titulo||p.nombre));if(p.act){const sm=mk("small",null,"al "+p.act);if(p.viejo)sm.classList.add("ag-viejo");sm.title="Última actualización en el doc de estado";cab.append(sm)}card.append(cab);
    const inn=mk("div","ag-proy-in");card.append(inn);
    /* prox puede ser una fecha o varias */
    for(const px of (Array.isArray(p.prox)?p.prox:[p.prox]).filter(x=>x&&typeof x.d==="string").sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0)){const n=entre(hoy,px.d);const pr=mk("div","ag-prox");pr.append("Próximo: "+(px.t||"")+" · "+corta(px.d)+(px.h?" "+px.h:""));pr.append(mk("span",null,n>=0?cuando(px.d):"ya pasó"));inn.append(pr)}
    if(p.estado)inn.append(mk("p",null,p.estado));
    const pend=(Array.isArray(p.pend)?p.pend:[]).filter(Boolean);if(pend.length){const ul=mk("ul");for(const x of pend)ul.append(mk("li",null,x));inn.append(ul)}
    /* lo que tiene en la web */
    const cx=mk("div","ag-conex");
    if(i){cx.append(chipIdea(i,"Abrir el post-it"));
      const tars=(i.bloques||[]).filter(b=>b.t==="tar"&&b.ref).map(b=>misListas().find(l=>l.id===b.ref)).filter(Boolean);
      for(const L of tars){const n=(L.lista||[]).filter(x=>!x.hecho).length;cx.append(btn("ag-tag","☑ "+((L.titulo||"").trim()||"Lista")+" · "+n,()=>abrirPostit(i.id),"Lista adentro del post-it"))}
      const gs=enCelu?[]:guionesL.filter(g=>g.postit===i.id);if(gs.length){const g=gs.sort((a,b)=>(b.editado||0)-(a.editado||0))[0];cx.append(btn("ag-tag","✎ Guion"+(gs.length>1?" · "+gs.length+" versiones":"")+(g.editado?" · "+cuando(claveDe(new Date(g.editado))).toLowerCase():""),()=>{salir();try{window.abrirGuiones&&window.abrirGuiones()}catch(_){}} ,"Ir a los guiones"))}
      const fs=fechas.filter(f=>f.p===i.id&&!f.hecho&&f.d>=hoy).length;if(fs)cx.append(mk("span","ag-tag",fs+(fs===1?" fecha tuya":" fechas tuyas")))}
    const cambiar=btn("ag-tag",i?"Cambiar post-it":"Vincular con un post-it",()=>{eligiendo=eligiendo===p.nombre?null:p.nombre;pintarProy(true)},"Elegir con qué post-it se conecta este proyecto");cx.append(cambiar);
    inn.append(cx);
    if(eligiendo===p.nombre)inn.append(elegirPostit(p));
    w.append(card)}
  cProy.replaceChildren(t,w)}
function elegirPostit(p){const box=mk("div");const q=mk("input","ag-buscar");q.type="search";q.placeholder="Buscá el post-it (nombre o #número)";const lst=mk("div","ag-elegir");box.append(q,lst);
  const llenar=()=>{lst.replaceChildren();const v=q.value.trim(),nv=norm(v.replace(/^#/,""));
    const res=ideasL().filter(i=>!v||String(i.numero)===v.replace(/^#/,"")||norm(i.texto).includes(nv)).slice(0,30);
    for(const i of res){const b=btn(null,null,()=>{conf.proy={...(conf.proy||{}),[norm(p.nombre)]:i.id};guardarConf();eligiendo=null;pintarProy(true);pintarHoy();pintarMails();pintarViene()});b.append(mk("span",null,"#"+(i.numero||"?")),document.createTextNode(primera(i).slice(0,60)||"(sin texto)"));lst.append(b)}
    const no=btn(null,null,()=>{conf.proy={...(conf.proy||{}),[norm(p.nombre)]:""};guardarConf();eligiendo=null;pintarProy(true)});no.append(mk("span",null,"—"),document.createTextNode("Ninguno"));lst.append(no)};
  q.oninput=llenar;q.onkeydown=e=>{e.stopPropagation();if(e.key==="Escape"){eligiendo=null;pintarProy(true)}};llenar();setTimeout(()=>q.focus(),20);return box}

/* ---------- Se viene: fechas propias + eventos de Google, por día ---------- */
function pintarViene(){const foco=document.activeElement&&cViene.contains(document.activeElement)?document.activeElement:null;
  if(foco&&foco.isContentEditable)return; /* está cambiando una fecha: no se la piso */
  const previo=foco&&foco.classList.contains("ag-nueva")?{v:foco.value,a:foco.selectionStart,b:foco.selectionEnd}:null;
  cViene.replaceChildren();const t=mk("div","ag-tit");t.append(mk("h2",null,"Se viene"));
  if(GOOGLE_EN_VIENE&&conf.gcid&&gTok())t.append(btn("ag-chip",gCargando?"Actualizando…":"↻ Google",()=>traerEventos(true),"Volver a traer los eventos de Google Calendar"));
  cViene.append(t);const hoja=mk("div","ag-hoja");cViene.append(hoja);
  const hoy=hoyK(),HASTA=sumar(hoy,21);
  const mias=fechas.filter(f=>!f.hecho&&f.d>=hoy);
  const parecida=(b)=>{const nb=norm(b.t);return mias.some(f=>f.d===b.d&&(!f.h||!b.h||f.h===b.h)&&(norm(f.t).includes(nb.slice(0,10))||nb.includes(norm(f.t).slice(0,10))))};
  const delBrief=((hoyRes&&hoyRes.fechas)||[]).filter(b=>b&&typeof b.d==="string"&&b.d>=hoy&&!parecida(b));
  const items=[...mias.map(f=>({k:"f",d:f.d,h:f.h||"",f})),...delBrief.map(b=>({k:"b",d:b.d,h:b.h||"",b})),...(GOOGLE_EN_VIENE?eventos:[]).filter(e=>e.d>=hoy&&e.d<=HASTA).map(e=>({k:"e",d:e.d,h:e.h||"",e}))];
  items.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:(a.h||"")<(b.h||"")?-1:(a.h||"")>(b.h||"")?1:a.k===b.k?0:a.k==="f"?-1:1);
  if(!items.length)hoja.append(mk("p","ag-vacio",confCargada?"No hay nada anotado para las próximas semanas. Sumá una fecha acá abajo.":"Cargando…"));
  let dia=null,caja=null;
  for(const it of items){if(it.d!==dia){dia=it.d;caja=mk("div","ag-dia"+(it.d===hoy?" hoy":""));const c=mk("div","ag-dia-cab");const n=entre(hoy,it.d);c.append(mk("b",null,n<=1?cuando(it.d):corta(it.d)),mk("span",null,n<=1?corta(it.d):cuando(it.d)));caja.append(c);hoja.append(caja)}
    caja.append(it.k==="f"?filaFecha(it.f):it.k==="b"?filaBrief(it.b):filaEvento(it.e))}
  /* sumar fechas */
  const nu=mk("input","ag-nueva");nu.type="text";nu.placeholder="+ fecha (ej.: 15/12 18:00 Cierra la convocatoria #9, o «rodaje el viernes»)";nu.title="Con «#9» queda unida al post-it #9";nu.setAttribute("aria-label","Sumar una fecha");nu.enterKeyHint="done";
  nu.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();const v=nu.value.trim();if(!v)return;const f=leerFecha(v);if(!f){aviso("No encontré la fecha. Probá con «15/12 18:00 Cierra la convocatoria», «rodaje el 18/12» o «mañana 10hs llamar».");return}nu.value="";sumarFechas([f])}};
  nu.addEventListener("paste",e=>{const tx=(e.clipboardData&&e.clipboardData.getData("text/plain"))||"";const ls=tx.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(ls.length<2||nu.value.trim())return;e.preventDefault();e.stopPropagation();
    const ok=[],mal=[];for(const l of ls){const f=leerFecha(l.replace(/^[-•*]\s*/,""));if(f)ok.push(f);else mal.push(l)}if(ok.length)sumarFechas(ok);
    if(mal.length){nu.value=mal.join(" / ");aviso(ok.length?`Sumé ${ok.length}. ${mal.length===1?"Una no la entendí":mal.length+" no las entendí"}: quedó acá para que la corrijas.`:"No encontré las fechas: cada renglón necesita una, tipo «18/12» o «el viernes».")}});
  hoja.append(nu);
  /* pie: Google y lo que ya pasó */
  const pie=mk("div","ag-pie");
  const viejas=fechas.filter(f=>f.hecho||f.d<hoy).sort((a,b)=>a.d<b.d?1:-1);
  if(viejas.length)pie.append(btn("ag-link",(verPasadas?"Ocultar":"Ver")+" las que pasaron o tachaste ("+viejas.length+")",()=>{verPasadas=!verPasadas;pintarViene()}));
  if(conf.gcid&&gTok()&&gHora)pie.append(mk("span",null,"Google: "+new Date(gHora).toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit",hour12:false})));
  if(gEstado)pie.append(mk("span",null,gEstado));
  if(pie.children.length)hoja.append(pie);
  if(verPasadas&&viejas.length){const pz=mk("div","ag-pasadas");for(const f of viejas.slice(0,60)){const r=filaFecha(f);r.querySelector(".ag-hora").textContent=corta(f.d).replace(/^\S+ /,"");pz.append(r)}hoja.append(pz)}
  if(GOOGLE_EN_VIENE)hoja.append(cajaGoogle());
  if(previo){nu.value=previo.v;nu.focus();try{nu.setSelectionRange(previo.a,previo.b)}catch(_){}}}
function filaFecha(f){const r=mk("div","ag-it fecha"+(f.hecho?" hecha":"")+(recien&&Date.now()-recien.ts<5000&&recien.k.includes(f.d+"|"+f.t)?" ag-recien":""));r.append(mk("span","ag-hora",f.h||""),mk("span","ag-punto"));
  const tx=mk("div","ag-txt",f.t||"");tx.title="Tocá para cambiarla";tx.tabIndex=0;const pi=f.p&&ideasL().find(i=>i.id===f.p);
  tx.onclick=()=>{if(tx.isContentEditable)return;editando=f.id;tx.contentEditable="true";tx.textContent=(f.d?corta(f.d).replace(/^\S+ /,""):"")+(f.h?" "+f.h:"")+" "+(f.t||"")+(pi?" #"+pi.numero:"");tx.focus();const s=getSelection(),rg=document.createRange();rg.selectNodeContents(tx);rg.collapse(false);s.removeAllRanges();s.addRange(rg)};
  tx.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"&&tx.isContentEditable){e.preventDefault();tx.blur()}else if(e.key==="Escape"&&tx.isContentEditable){editando=null;tx.contentEditable="false";pintarViene()}else if(e.key==="Enter")tx.click()};
  tx.onblur=()=>{if(!tx.isContentEditable)return;tx.contentEditable="false";editando=null;const v=tx.textContent.trim();if(!v){pintarViene();return}
    const n=leerFecha(v)||{d:f.d,h:f.h,t:v};const r=sacarRef(n.t);if(n.d!==f.d||n.h!==(f.h||"")||r.t!==f.t||(r.p||null)!==(f.p||null)){guardarFecha(f.id,{d:n.d,h:n.h,t:r.t,p:r.p||null});if(n.d!==f.d||n.h!==(f.h||""))dondeQuedo([{d:n.d,h:n.h,t:r.t}])}else pintarViene()};
  const acc=mk("div","ag-acc");
  acc.append(btn(null,f.hecho?"↺":"✓",()=>guardarFecha(f.id,{hecho:f.hecho?null:Date.now()}),f.hecho?"Destachar":"Tachar (ya está)"));
  const x=btn(null,"×",()=>{if(!x.classList.contains("sure")){x.classList.add("sure");x.textContent="¿?";x.title="Tocá de nuevo para borrarla";clearTimeout(x._t);x._t=setTimeout(()=>{x.classList.remove("sure");x.textContent="×"},3000);return}borrarFecha(f.id)},"Borrar la fecha");
  acc.append(x);if(pi){const c=chipIdea(pi);c.addEventListener("click",e=>e.stopPropagation());tx.append(c)}r.append(tx,acc);return r}
function filaBrief(b){const r=mk("div","ag-it fecha brief");r.append(mk("span","ag-hora",b.h||""),mk("span","ag-punto"));const tx=mk("div","ag-txt",b.t||"");const c=chipProy(b.proy);if(c)tx.append(c);r.append(tx,mk("span"));return r}
function filaEvento(e){const r=mk("div","ag-it evento");const pt=mk("span","ag-punto");if(e.c)pt.style.setProperty("--c",e.c);r.append(mk("span","ag-hora",e.h||""),pt);
  const tx=mk("div","ag-txt");if(e.url){const a=mk("a",null,e.t||"(sin título)");a.href=e.url;a.target="_blank";a.rel="noopener noreferrer";a.title="Abrir en Google Calendar";tx.append(a)}else tx.append(e.t||"(sin título)");
  const ex=[e.hasta?"hasta el "+corta(e.hasta):"",e.cal||""].filter(Boolean).join(" · ");if(ex)tx.append(mk("small",null,ex));r.append(tx,mk("span"));return r}

/* ---------- Festivales y convocatorias: por fecha de cierre, el año entero y el recorrido ---------- */
const OTROS="*otros";let festD=null,festMio={e:{},mias:[]},festVista=LSg("agenda_fest")||"cierres",festProy=LSg("agenda_festproy")||"",festAbierta=null,festDudas=false,festFuera=false,festSolo=false;const festMeses=new Map();
const F_ESTADOS=["Por decidir","Por mandar","Enviada","Quedó","No quedó","Descartada"];
const F_COLOR={"Por mandar":"var(--link)","Enviada":"#2f8f6b","Quedó":"#d99a06","Por decidir":"#8d857b"};
const F_CORTOS=MESES.map(m=>m.slice(0,3));
const diaCorto=k=>{const d=deClave(k);return d.getDate()+"/"+(d.getMonth()+1)};
function convs(){const e=festMio.e||{};const mias=(festMio.mias||[]).map(m=>({...m,est:"Por decidir",ok:true,mia:true}));
  return [...((festD&&festD.conv)||[]),...mias].filter(x=>x&&x.id&&x.n).map(x=>{const mio=e[x.id]&&F_ESTADOS.includes(e[x.id].e)?e[x.id].e:"";const m=e[x.id]||{};return {...x,imp:typeof m.imp==="boolean"?m.imp:x.pri==="A",est:mio||x.est||"Por decidir",mot:mio?"":x.mot||""}})}
const enJuego=x=>x.est==="Por mandar"||x.est==="Enviada"||x.est==="Quedó";
const porMandar=x=>x.est==="Por mandar"||x.est==="Por decidir";
/* la fecha que importa: «mandar antes de» y, si esa ya pasó, el cierre final */
const proxCierre=x=>{const h=hoyK();return x.d&&x.d>=h?x.d:x.c&&x.c>=h?x.c:null};
const evTexto=x=>x.ev||"";
const evCorto=x=>{if(!x.ea)return "";if(x.ec)return x.ec;const a=deClave(x.ea),b=deClave(x.eb||x.ea),m=d=>F_CORTOS[d.getMonth()];if(x.apx)return a.getMonth()===b.getMonth()?m(a):m(a)+"/"+m(b);
  return a.getMonth()===b.getMonth()?(a.getDate()===b.getDate()?a.getDate():a.getDate()+"–"+b.getDate())+" "+m(a):a.getDate()+" "+m(a)+"–"+b.getDate()+" "+m(b)};
/* otros del mismo proyecto que caen en los mismos días (solo con fechas exactas) */
const sePisa=(x,todas)=>!x.ea||x.apx?[]:todas.filter(y=>y.id!==x.id&&y.pn===x.pn&&y.ea&&!y.apx&&(enJuego(y)||y.est==="Por decidir")&&y.ea<=(x.eb||x.ea)&&(y.eb||y.ea)>=x.ea);
function guardarFest(){if(!db)return;db.doc("config/festivales").set({e:festMio.e||{},mias:festMio.mias||[]}).catch(()=>aviso("No se pudo guardar. Revisá la conexión."))}
function estadoFest(x,est){festMio.e={...(festMio.e||{}),[x.id]:{...(festMio.e||{})[x.id],e:est,ts:Date.now()}};guardarFest();if(est==="Enviada"&&festVista==="cierres")despedir(["f:"+x.id]);pintarFest()}
function importaFest(x){festMio.e={...(festMio.e||{}),[x.id]:{...(festMio.e||{})[x.id],imp:!x.imp,ts:Date.now()}};guardarFest();pintarFest()}
function detalleFest(x,todas){const d=mk("div","fs-det");
  const ests=mk("div","fs-ests");for(const e of F_ESTADOS){const b=btn("ag-tag",e,()=>{if(x.est!==e)estadoFest(x,e)});b.setAttribute("aria-pressed",String(x.est===e));ests.append(b)}d.append(ests);
  if(x.nota)d.append(mk("p",null,x.nota));
  const dat=[evTexto(x)?"Se hace: "+evTexto(x):"",x.costo?"Costo: "+x.costo:"",x.c&&x.c!==x.d?"Cierre final: "+corta(x.c):""].filter(Boolean).join(" · ");if(dat)d.append(mk("p",null,dat));
  const pisa=sePisa(x,todas);if(pisa.length)d.append(mk("p","fs-ojo","Se pisa con "+pisa.map(y=>y.n+" ("+evCorto(y)+")").join(", ")+"."));
  if(!x.ok&&x.d)d.append(mk("p","fs-sub","Fecha estimada por la edición anterior: hay que confirmarla cuando abra."));
  const m=mk("div","fs-mas");if(x.url&&/^https:\/\//.test(x.url)){const a=mk("a",null,"Abrir la convocatoria ↗");a.href=x.url;a.target="_blank";a.rel="noopener noreferrer";m.append(a)}
  else if(x.fuente)m.append(mk("span","fs-sub","Fuente: "+x.fuente));
  const ch=x.proy?chipProy(x.proy):null;if(ch)m.append(ch);
  if(x.mia){const b=btn("ag-link","Borrar",()=>{if(!b._s){b._s=true;b.textContent="¿Seguro?";setTimeout(()=>{b._s=false;b.textContent="Borrar"},3000);return}festMio.mias=(festMio.mias||[]).filter(y=>y.id!==x.id);const e={...festMio.e};delete e[x.id];festMio.e=e;guardarFest();pintarFest()});m.append(b)}
  m.append(btn("ag-link",x.imp?"Ya no es importante":"Marcar como importante",()=>importaFest(x)));
  d.append(m);return d}
const abrirFest=x=>{festAbierta=festAbierta===x.id?null:x.id;pintarFest()};
function nomFest(x){const b=btn("fs-nom",null,()=>abrirFest(x));b.append(mk("span",x.imp&&x.est!=="Descartada"&&x.est!=="No quedó"?"fs-imp":"",x.n));b.setAttribute("aria-expanded",String(festAbierta===x.id));return b}
function filaConv(x,todas){const k="f:"+x.id,mandada=!porMandar(x),cie=proxCierre(x);const r=mk("div","fs-it"+(x.est==="Por decidir"?" duda":"")+(x.est==="Enviada"&&saliendo(k)?" hecha":""));if(x.est==="Enviada"&&saliendo(k))conSale(r,k);
  const ok=x.est==="Descartada"?mk("span"):btn("ag-ok",mandada?"✓":"",()=>estadoFest(x,mandada?"Por mandar":"Enviada"),mandada?"Volver a «Por mandar»":"Ya la mandé");
  const c=mk("div");c.append(nomFest(x),mk("span","fs-sub",[x.est==="Descartada"&&x.mot?x.mot:mandada||x.est==="Por decidir"?x.est:"",festProy&&festProy!==OTROS?"":x.pn,x.imp&&porMandar(x)?"importante":"",evTexto(x)].filter(Boolean).join(" · ")));
  const f=mk("div","fs-cie");if(cie&&porMandar(x)){const n=entre(hoyK(),cie);if(n<=7)f.classList.add("ya");f.append((x.ok?"":"≈ ")+diaCorto(cie),mk("small",null,cuando(cie).toLowerCase()))}else if(porMandar(x)&&x.d)f.append(diaCorto(x.c||x.d),mk("small",null,"cerró"));
  r.append(ok,c,f);if(festAbierta===x.id)r.append(detalleFest(x,todas));return r}
function festCierres(h,ls,todas){const sal=x=>x.est==="Enviada"&&saliendo("f:"+x.id);
  const vivas=ls.filter(x=>(porMandar(x)||sal(x))&&proxCierre(x)).sort((a,b)=>proxCierre(a)<proxCierre(b)?-1:proxCierre(a)>proxCierre(b)?1:a.imp!==b.imp?(a.imp?-1:1):(a.pri||"Z")<(b.pri||"Z")?-1:1);
  const porMes=new Map();for(const x of vivas){const m=proxCierre(x).slice(0,7);if(!porMes.has(m))porMes.set(m,[]);porMes.get(m).push(x)}
  let i=0;const anio=String(new Date().getFullYear());
  for(const [m,xs] of porMes){const ver=festMeses.has(m)?festMeses.get(m):i<2;i++;const [y,mm]=m.split("-");const nom=MESES[+mm-1];
    const b=btn("fs-mes",nom[0].toUpperCase()+nom.slice(1)+(y!==anio?" "+y:""),()=>{festMeses.set(m,!ver);pintarFest()});b.setAttribute("aria-expanded",String(ver));
    const seg=xs.filter(x=>x.est==="Por mandar").length,dud=xs.filter(x=>x.est==="Por decidir").length;b.append(mk("span",null,[seg?seg+" por mandar":"",dud?dud+" por decidir":""].filter(Boolean).join(" · ")),mk("i",null,ver?"−":"+"));h.append(b);
    if(ver)for(const x of xs)h.append(filaConv(x,todas))}
  if(!vivas.length)h.append(mk("p","ag-vacio","No queda nada por mandar acá."));
  const nu=mk("input","ag-nueva");nu.type="text";nu.placeholder="+ convocatoria (ej.: 31/3 Festival de Tandil)";nu.setAttribute("aria-label","Sumar una convocatoria");nu.enterKeyHint="done";
  nu.onkeydown=e=>{e.stopPropagation();if(e.key!=="Enter")return;e.preventDefault();const v=nu.value.trim();if(!v)return;const f=leerFecha(v);if(!f){aviso("Ponele la fecha de cierre, tipo «31/3 Festival de Tandil».");return}
    nu.value="";const de=todas.find(x=>x.pn===festProy);festMio.mias=[...(festMio.mias||[]),{id:"mia-"+nid(),n:f.t,d:f.d,pn:festProy===OTROS?"":festProy||"",proy:(de&&de.proy)||"",creado:Date.now()}];festMeses.set(f.d.slice(0,7),true);guardarFest();pintarFest();aviso("Quedó: cierra el "+corta(f.d)+".")};
  h.append(nu);
  const fuera=ls.filter(x=>!vivas.includes(x));if(fuera.length){const env=fuera.filter(x=>!porMandar(x)&&x.est!=="Descartada").length;const p=mk("div","ag-pie");p.append(btn("ag-link",festFuera?"Ocultar las enviadas y las que quedaron afuera":"Ver enviadas ("+env+") y las que quedaron afuera ("+(fuera.length-env)+")",()=>{festFuera=!festFuera;pintarFest()}));h.append(p);
    if(festFuera){const o=x=>F_ESTADOS.indexOf(x.est)===5?9:porMandar(x)?8:0;for(const x of fuera.sort((a,b)=>o(a)-o(b)))h.append(filaConv(x,todas))}}}
function festAnio(h,ls,todas){const hoy=hoyK(),y0=+hoy.slice(0,4),m0=+hoy.slice(5,7)-1;
  const con=ls.filter(x=>x.ea&&(x.eb||x.ea)>=hoy&&(enJuego(x)||x.est==="Por decidir")),fijo=x=>enJuego(x)||x.imp,dudas=con.filter(x=>!fijo(x)).length;
  /* siempre van los que están en juego y los importantes; si no hay ninguno en juego (ActionGay, INSTRUCCIONES), también los que están por decidir */
  const nadie=!con.some(enJuego);const xs=con.filter(x=>festDudas||nadie||fijo(x)).sort((a,b)=>a.ea<b.ea?-1:a.ea>b.ea?1:a.eb<b.eb?-1:1);
  const mesDe=k=>(+k.slice(0,4)-y0)*12+(+k.slice(5,7)-1)-m0;
  const M=Math.min(18,Math.max(6,...xs.map(x=>mesDe(x.eb||x.ea)+1)));
  /* todos los meses miden lo mismo; el final de un evento cuenta el día entero */
  const pos=(k,fin)=>{const d=deClave(k),dm=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();return Math.max(0,Math.min(100,(mesDe(k)+(d.getDate()-(fin?0:1))/dm)/M*100))};
  const eje=todas.find(x=>x.eje&&x.ea&&x.est!=="No quedó"&&x.est!=="Descartada"&&(!festProy||x.pn===festProy));
  const caja=mk("div","fs-anio");caja.style.setProperty("--m",M);h.append(caja);
  const cb=mk("div","fs-fila fs-cab"),ms=mk("div","fs-meses");for(let i=0;i<M;i++)ms.append(mk("span",null,enCelu&&M>15?F_CORTOS[(m0+i)%12][0]:F_CORTOS[(m0+i)%12]));cb.append(mk("span"),ms);caja.append(cb);
  for(const x of xs){const r=mk("div","fs-fila"),p=mk("div","fs-pista");r.append(nomFest(x),p);p.style.setProperty("--e",F_COLOR[x.est]||"var(--soft)");
    if(eje){const b=mk("i","fs-eje");b.style.left=pos(eje.ea)+"%";b.style.width=(pos(eje.eb||eje.ea,true)-pos(eje.ea))+"%";p.append(b)}
    const hy=mk("i","fs-hoy");hy.style.left=pos(hoy)+"%";p.append(hy);
    const cie=porMandar(x)?proxCierre(x):null;if(cie){const c=mk("i","fs-cierre");c.style.left=pos(cie)+"%";c.title="Mandar antes del "+corta(cie)+(x.ok?"":" (estimado)");p.append(c)}
    const a=pos(x.ea),z=pos(x.eb||x.ea,true),b=mk("i","fs-barra"+(x.apx?" apx":""));b.style.left=a+"%";b.style.width=(z-a)+"%";b.title=x.n+": "+evTexto(x);p.append(b);
    const t=mk("span","fs-cuando",evCorto(x));if(z>75&&!(cie&&z<85&&pos(cie)>a-25)){t.style.right="calc("+(100-a)+"% + 6px)"}else t.style.left="calc("+z+"% + 6px)";p.append(t);
    if(festAbierta===x.id)r.append(detalleFest(x,todas));caja.append(r)}
  if(!xs.length)h.append(mk("p","ag-vacio","Todavía no hay festivales con fecha en este recorrido."));
  else{const rf=mk("div","fs-ref"),it=(cl,tx,col)=>{const s=mk("span"),i=mk("i",cl);if(col)i.style.setProperty("--e",col);s.append(i,tx);rf.append(s)};
    for(const e of ["Por mandar","Enviada","Quedó","Por decidir"])if(xs.some(x=>x.est===e))it("fs-barra",e,F_COLOR[e]);
    if(xs.some(x=>x.apx))it("fs-barra apx","Fecha aproximada","var(--soft)");if(xs.some(x=>porMandar(x)&&proxCierre(x)))it("fs-cierre","Mandar antes de","var(--soft)");if(eje)it("fs-eje",eje.n);h.append(rf)}
  if(dudas&&!nadie){const p=mk("div","ag-pie");p.append(btn("ag-link",festDudas?"Esconder los demás por decidir":"Sumar los demás por decidir ("+dudas+")",()=>{festDudas=!festDudas;pintarFest()}));h.append(p)}}
function festRecorrido(h){const R=festD&&festD.rec,w=mk("div","fs-rec");h.append(w);if(R.titulo){const t=mk("h3",null,R.titulo);t.style.marginTop="0";w.append(t)}if(R.bajada)w.append(mk("p",null,R.bajada));
  for(const s of R.sec||[]){w.append(mk("h3",null,s.t));for(const f of s.filas||[]){const r=mk("div","fs-paso"),c=mk("div");c.append(f[1]||"");if(f[2])c.append(mk("small",null,f[2]));r.append(mk("b",null,f[0]||""),c);w.append(r)}}}
function pintarFest(){if(enRuta&&ruta)ruta.pintar();const hay=!!(festD&&Array.isArray(festD.conv)&&festD.conv.length);if(cFest.hidden===hay){cFest.hidden=!hay;pedirAcomodar()}if(!hay)return;
  const foco=document.activeElement,previo=foco&&cFest.contains(foco)&&foco.classList.contains("ag-nueva")?{v:foco.value,a:foco.selectionStart,b:foco.selectionEnd}:null;
  const rec=!!(festD.rec&&(festD.rec.sec||[]).length);if(!["cierres","anio","rec"].includes(festVista)||(festVista==="rec"&&!rec))festVista="cierres";
  const t=mk("div","ag-tit");t.append(mk("h2",null,"Festivales y convocatorias"));
  const s=mk("div","ag-seg");for(const [v,x] of [["cierres","Cierres"],["anio","El año"],["rec","Recorrido"]]){if(v==="rec"&&!rec)continue;const b=btn("ag-chip",x,()=>{festVista=v;festAbierta=null;LSs("agenda_fest",v);pintarFest()});b.setAttribute("aria-pressed",String(festVista===v));s.append(b)}t.append(s);
  if(festD.planilla&&/^https:\/\//.test(festD.planilla)){const a=mk("a","ag-chip","↗");a.href=festD.planilla;a.target="_blank";a.rel="noopener noreferrer";a.title="Abrir la planilla";a.setAttribute("aria-label","Abrir la planilla");t.append(a)}
  const h=mk("div","ag-hoja ag-fest"),todas=convs();
  if(festVista==="rec")festRecorrido(h);
  else{const cuenta=new Map();for(const x of todas)if(x.pn&&(enJuego(x)||x.est==="Por decidir"))cuenta.set(x.pn,(cuenta.get(x.pn)||0)+1);
    /* los proyectos con una sola convocatoria van juntos en «Otros» */
    const sueltos=[...cuenta].filter(([,n])=>n<2).map(([p])=>p),juntar=sueltos.length>1,chips=[...cuenta].filter(([p])=>!juntar||!sueltos.includes(p)).sort((a,b)=>b[1]-a[1]).map(([p,n])=>[p,p+" · "+n]);if(juntar)chips.push([OTROS,"Otros · "+sueltos.length]);
    if(festProy&&!chips.some(([v])=>v===festProy))festProy="";
    if(cuenta.size>1){const f=mk("div","fs-filtro");for(const [v,x] of [["","Todos"],...chips]){const b=btn("ag-tag",x,()=>{festProy=v;LSs("agenda_festproy",v);pintarFest()});b.setAttribute("aria-pressed",String(festProy===v));f.append(b)}h.append(f)}
    /* «Solo importantes» también explica el color */
    if(todas.some(x=>x.imp)){let f=h.querySelector(".fs-filtro");if(!f){f=mk("div","fs-filtro");h.append(f)}const b=btn("ag-tag fs-solo",(festSolo?"✓ ":"")+"Solo importantes",()=>{festSolo=!festSolo;pintarFest()});b.setAttribute("aria-pressed",String(festSolo));f.append(b)}
    let ls=festProy===OTROS?todas.filter(x=>!x.pn||!chips.some(([v])=>v===x.pn)):festProy?todas.filter(x=>x.pn===festProy):todas;if(festSolo)ls=ls.filter(x=>x.imp);(festVista==="anio"?festAnio:festCierres)(h,ls,todas)}
  if(festD.act){const p=mk("div","ag-pie");p.append(mk("span",null,"Datos al "+corta(festD.act).replace(/^\S+ /,"")));h.append(p)}
  cFest.replaceChildren(t,h);
  if(previo){const nu=h.querySelector(".ag-nueva");if(nu){nu.value=previo.v;nu.focus({preventScroll:true});try{nu.setSelectionRange(previo.a,previo.b)}catch(_){}}}}

/* ---------- Gastos: lo que se le cuenta al chat (gastos/AAAA-MM.json). Pesos y dólares van siempre por separado ---------- */
let gastos=new Map(),pesos=[],gasMes="",gasTodos=false,pesoTodos=false;
const plata=(n,usd)=>(usd?"US$ ":"$ ")+Number(n).toLocaleString("es-AR",Number.isInteger(+n)?{maximumFractionDigits:0}:{minimumFractionDigits:2,maximumFractionDigits:2});
const suma=l=>Math.round(l.reduce((a,x)=>a+x.m,0)*100)/100;
const mesMas=(m,n)=>{const [y,w]=m.split("-").map(Number);return claveDe(new Date(y,w-1+n,1)).slice(0,7)};
function pintarGastos(){if(!MIOS)return;const act=hoyK().slice(0,7),mes=gasMes||act,ms=[...gastos.keys(),act].sort();
  const t=mk("div","ag-tit"),nav=mk("div","ag-seg gs-mes");t.append(volverSec(),mk("h2",null,"Gastos"));
  const ir=(n,x,ti)=>{const b=btn("ag-chip",x,()=>{const m=mesMas(mes,n);gasMes=m===act?"":m;gasTodos=false;pintarGastos()},ti);b.disabled=n<0?mes<=ms[0]:mes>=ms[ms.length-1];return b};
  nav.append(ir(-1,"‹","Mes anterior"),mk("span",null,MESES[+mes.slice(5)-1]+" "+mes.slice(0,4)),ir(1,"›","Mes siguiente"));t.append(nav);
  const h=mk("div","ag-hoja"),its=(gastos.get(mes)||[]).slice().sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:(b.creado||0)-(a.creado||0));
  const P=its.filter(x=>!x.usd),U=its.filter(x=>x.usd),hoy=its.filter(x=>x.d===hoyK());
  if(!its.length)h.append(mk("p","ag-vacio","No hay gastos cargados en "+MESES[+mes.slice(5)-1]+". Contáselos al chat y aparecen acá."));
  else{const w=mk("div","gs-tot");for(const [l,usd,n] of [[P,false,"en pesos"],[U,true,"en dólares"]])if(l.length){const c=mk("div"),ho=suma(hoy.filter(x=>!!x.usd===usd));c.append(mk("b",null,plata(suma(l),usd)),mk("span",null,n+(ho?" · hoy "+plata(ho,usd):"")));w.append(c)}const dos=mk("div","gs-dos"),iz=mk("div"),der=mk("div");dos.append(iz,der);h.append(w,dos);
    for(const [l,usd,n] of [[P,false,"En qué se fueron los pesos"],[U,true,"En qué se fueron los dólares"]]){if(!l.length)continue;iz.append(mk("p","gs-sub",n));
      const m=new Map();for(const x of l)m.set(x.c||"Otros",[...(m.get(x.c||"Otros")||[]),x]);const o=[...m].map(([c,v])=>[c,suma(v)]).sort((a,b)=>b[1]-a[1]),max=o[0][1];
      for(const [c,v] of o){const f=mk("div","gs-cat"+(usd?" usd":"")),ca=mk("div"),i=mk("i");i.style.width=Math.max(0,v/max*100)+"%";ca.append(i);f.append(mk("span",null,c),ca,mk("b",null,plata(v,usd)));iz.append(f)}}
    der.append(mk("p","gs-sub","Uno por uno"));const L=mk("div","gs-lista");for(const x of gasTodos?its:its.slice(0,15)){const f=mk("div","gs-it"),tx=mk("span",null,x.t||"Gasto");tx.append(mk("small",null,x.c||"Otros"));f.append(mk("span",null,+x.d.slice(8)+"/"+ +x.d.slice(5,7)),tx,mk("b",null,plata(x.m,x.usd)));L.append(f)}der.append(L);
    if(its.length>15){const p=mk("div","ag-pie");p.append(btn("ag-link",gasTodos?"Ver menos":"Ver los "+its.length,()=>{gasTodos=!gasTodos;pintarGastos()}));der.append(p)}}
  cGas.replaceChildren(t,h)}

/* ---------- Peso: un número por día (peso/AAAA-MM-DD.json) ---------- */
const kilos=n=>Number(n).toLocaleString("es-AR",{maximumFractionDigits:1});
/* «78,4», «78.4 kg», «78,4 ayer», «78,4 30/12» → {d,k} (una fecha sin año que todavía no llegó es del año pasado) */
function leerPeso(s){s=String(s||"").trim().toLowerCase();let d=hoyK();const a=/\b(ayer|hoy)\b/.exec(s),f=/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(s);
  if(a){if(a[1]==="ayer")d=sumar(d,-1);s=s.replace(a[0]," ")}
  else if(f){let y=f[3]?+f[3]:+d.slice(0,4);if(y<100)y+=2000;const arm=y=>{const x=new Date(y,+f[2]-1,+f[1]);return x.getMonth()===+f[2]-1&&x.getDate()===+f[1]?claveDe(x):null};let k=arm(y);if(k&&k>d&&!f[3])k=arm(y-1);if(!k||k>d)return {mal:"Esa fecha no existe o todavía no llegó."};d=k;s=s.replace(f[0]," ")}
  const m=/^\s*(\d{2,3}(?:[.,]\d{1,2})?)\s*(?:kg|kgs|kilos?)?\s*$/.exec(s),k=m?Math.round(parseFloat(m[1].replace(",","."))*10)/10:0;
  if(!(k>=30&&k<=300))return {mal:"Escribí el peso en kilos, por ejemplo 72,5."};return {d,k}}
function grafPeso(l){const c=mk("div","ps-graf"),W=Math.max(220,(cPeso.clientWidth||440)-2*(innerWidth<=760?16:24)),H=170,NS="http://www.w3.org/2000/svg",iz=34,de=10,ar=24,ab=22;
  const s=(t,o,x)=>{const e=document.createElementNS(NS,t);for(const k in o)e.setAttribute(k,o[k]);if(x!=null)e.textContent=x;return e},g=s("svg",{viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"Peso a lo largo del tiempo, de "+kilos(l[0].k)+" a "+kilos(l[l.length-1].k)+" kg"});
  const ks=l.map(x=>x.k);let a=Math.floor(Math.min(...ks)-.5),b=Math.ceil(Math.max(...ks)+.5);const paso=Math.max(1,Math.ceil((b-a)/3));b=a+paso*Math.ceil((b-a)/paso);
  const T=Math.max(1,entre(l[0].d,l[l.length-1].d)),X=x=>iz+entre(l[0].d,x.d)/T*(W-iz-de),Y=k=>H-ab-(k-a)/(b-a)*(H-ar-ab);
  for(let k=a;k<=b;k+=paso)g.append(s("line",{x1:iz,x2:W-de,y1:Y(k),y2:Y(k),stroke:"rgba(43,37,32,.1)"}),s("text",{x:iz-8,y:Y(k)+4,"text-anchor":"end"},k));
  g.append(s("text",{x:iz,y:H-4},corta(l[0].d).replace(/^\S+ /,"")),s("text",{x:W-de,y:H-4,"text-anchor":"end"},corta(l[l.length-1].d).replace(/^\S+ /,"")));
  const guia=s("line",{y1:ar-8,y2:H-ab,stroke:"rgba(43,37,32,.35)",visibility:"hidden"});
  g.append(guia,s("polyline",{points:l.map(x=>X(x)+","+Y(x.k)).join(" "),fill:"none",stroke:"#2563ab","stroke-width":2,"stroke-linejoin":"round","stroke-linecap":"round"}));
  if(l.length<=31)for(const x of l)g.append(s("circle",{cx:X(x),cy:Y(x.k),r:4,fill:"#2563ab",stroke:"#fffdf6","stroke-width":2}));
  const pto=s("circle",{r:5,fill:"#2563ab",stroke:"#fffdf6","stroke-width":2,visibility:"hidden"}),glo=mk("div","ps-dato");glo.hidden=true;g.append(pto);c.append(g,glo);
  const ver=e=>{const r=c.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*W;let m=l[0];for(const x of l)if(Math.abs(X(x)-px)<Math.abs(X(m)-px))m=x;const x=X(m);
    guia.setAttribute("x1",x);guia.setAttribute("x2",x);pto.setAttribute("cx",x);pto.setAttribute("cy",Y(m.k));for(const q of [guia,pto])q.setAttribute("visibility","visible");glo.textContent=kilos(m.k)+" kg · "+corta(m.d);glo.hidden=false;glo.style.left=Math.min(88,Math.max(14,x/W*100))+"%"};
  c.onpointermove=ver;c.onpointerdown=ver;c.onpointerleave=()=>{glo.hidden=true;for(const q of [guia,pto])q.setAttribute("visibility","hidden")};return c}
function pintarPeso(){if(!MIOS)return;const foco=document.activeElement,viejo=cPeso.querySelector(".ag-nueva"),previo=viejo?{v:viejo.value,f:foco===viejo,a:viejo.selectionStart,b:viejo.selectionEnd}:null;
  const t=mk("div","ag-tit");t.append(volverSec(),mk("h2",null,"Peso"));const h=mk("div","ag-hoja"),l=pesos,u=l[l.length-1];
  if(!u)h.append(mk("p","ag-vacio","Todavía no hay nada anotado. Escribí acá cuánto pesás hoy, o decíselo al chat."));
  else{const w=mk("div","gs-tot"),dif=(x,n)=>{const v=Math.round((u.k-x.k)*10)/10,c=mk("div");c.append(mk("b",null,(v>0?"+":v<0?"−":"")+kilos(Math.abs(v))+" kg"),mk("span",null,n));return c},c=mk("div");
    c.append(mk("b",null,kilos(u.k)+" kg"),mk("span",null,u.d===hoyK()?"hoy":corta(u.d)));w.append(c);if(l.length>1)w.append(dif(l[0],"desde el "+corta(l[0].d).replace(/^\S+ /,"")));h.append(w);if(l.length>1)h.append(grafPeso(l))}
  const i=mk("input","ag-nueva");i.type="text";i.placeholder="Anotar: 72,5 (o 72,5 ayer)";i.setAttribute("aria-label","Anotar el peso en kilos");i.enterKeyHint="done";i.autocomplete="off";
  i.onkeydown=e=>{e.stopPropagation();if(e.key!=="Enter"||!i.value.trim())return;e.preventDefault();const r=leerPeso(i.value);if(r.mal){aviso(r.mal);return}if(!db)return;const ya=pesos.some(x=>x.d===r.d);i.value="";
    db.collection("peso").doc(r.d).set({k:r.k,creado:Date.now()}).then(()=>aviso((ya?"Cambié el del ":"Anotado el ")+corta(r.d)+": "+kilos(r.k)+" kg.")).catch(()=>aviso("No se pudo guardar. Revisá la conexión."))};h.append(i);
  if(l.length){if(pesoTodos)for(const x of l.slice().reverse()){const f=mk("div","gs-it ps-it"),ac=mk("div","ag-acc");ac.append(btn(null,"×",()=>{if(db)db.collection("peso").doc(x.d).delete().then(()=>aviso("Borré el del "+corta(x.d)+".")).catch(()=>aviso("No se pudo borrar."))},"Borrar el del "+corta(x.d)));f.append(mk("span",null,corta(x.d)),mk("b",null,kilos(x.k)+" kg"),ac);h.append(f)}
    const p=mk("div","ag-pie");p.append(btn("ag-link",pesoTodos?"Ocultar la lista":"Ver día por día",()=>{pesoTodos=!pesoTodos;pintarPeso()}));h.append(p)}
  cPeso.replaceChildren(t,h);if(previo){i.value=previo.v;if(previo.f){i.focus({preventScroll:true});try{i.setSelectionRange(previo.a,previo.b)}catch(_){}}}}

/* abrir y cerrar: van en la flechita, con Frases y Guiones. Mientras está abierta tiene su pestaña arriba, igual que Frases */
const SECS={gastos:["Gastos",cGas,()=>pintarGastos(),'<rect x="1.8" y="4" width="12.4" height="8.5" rx="1.4"/><circle cx="8" cy="8.2" r="1.9"/><path d="M4 6.2v0M12 10.3v0"/>'],peso:["Peso",cPeso,()=>pintarPeso(),'<rect x="2.2" y="2.2" width="11.6" height="11.6" rx="2"/><path d="M5 6.6a4.2 4.2 0 0 1 6 0M8 7.6l1.2-2"/>']};
let seccion=null,tabS=null;const cSec=mk("section");cSec.id="ag-sec";cSec.hidden=true;cSec.append(cGas,cPeso);
function abrirSec(k,celu){if(!MIOS||!SECS[k])return;if(seccion)cerrarSec();salir();despejar();const [nom,el,pintar]=SECS[k];seccion=k;
  cGas.hidden=k!=="gastos";cPeso.hidden=k!=="peso";cSec.classList.toggle("ag-celu",!!celu);cSec.setAttribute("aria-label",nom);cSec.hidden=false;cSec.scrollTop=0;
  if(!celu){document.body.classList.add("en-agenda");document.querySelectorAll(".barra .grupo .tab[role=tab]").forEach(b=>b.setAttribute("aria-selected","false"));
    tabS=mk("button","tab",nom);tabS.type="button";tabS.setAttribute("role","tab");tabS.setAttribute("aria-selected","true");const mas=document.getElementById("tab-mas");if(mas)mas.before(tabS);LSs("pestana",k)}
  pintar()}
function cerrarSec(){if(!seccion)return;const k=seccion;seccion=null;cSec.hidden=true;try{if(cSec.contains(document.activeElement))document.activeElement.blur()}catch(_){}
  if(tabS){tabS.remove();tabS=null;document.body.classList.remove("en-agenda")}if(LSg("pestana")===k)LSs("pestana","")}
const volverSec=()=>btn("gs-volver","‹ Ideas",()=>cerrarSec());
function montarSecs(){if(!MIOS)return;document.body.append(cSec);const mm=document.getElementById("mas-menu"),antes=mm&&mm.querySelector('[data-mas="tiempo"]');if(!mm)return;
  for(const k in SECS){const b=mk("button");b.type="button";b.dataset.mas=k;b.setAttribute("role","menuitem");b.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true">'+SECS[k][3]+"</svg>";b.append(SECS[k][0]);b.onclick=()=>abrirSec(k);mm.insertBefore(b,antes)}}
{let tR=0;addEventListener("resize",()=>{if(seccion!=="peso")return;clearTimeout(tR);tR=setTimeout(()=>{if(seccion==="peso")pintarPeso()},150)})}

/* ---------- datos: fechas ---------- */
/* después de sumar o cambiar una fecha: te dice dónde quedó (y la marca un ratito), así no se pierde si cae lejos o ya pasó */
let recien=null;
function dondeQuedo(lista){if(!lista.length)return;const hoy=hoyK();recien={k:lista.map(f=>f.d+"|"+f.t),ts:Date.now()};
  if(lista.length>1){const pas=lista.filter(f=>f.d<hoy).length;aviso(`Sumé ${lista.length} fechas, cada una en su día.`+(pas?` Ojo: ${pas===1?"una ya pasó":pas+" ya pasaron"} y ${pas===1?"quedó":"quedaron"} en «las que pasaron».`:""));return}
  const f=lista[0],dd=deClave(f.d),dia=(f.d<hoy?DIAS[dd.getDay()]+" "+dd.getDate()+"/"+(dd.getMonth()+1)+"/"+String(dd.getFullYear()).slice(2):corta(f.d))+(f.h?" "+f.h:"");
  if(f.d<hoy)aviso("Ojo: el "+dia+" ya pasó, así que quedó en «las que pasaron». Si era otra fecha, tocala y cambiala.");else aviso("Quedó el "+dia+" ("+cuando(f.d).toLowerCase()+").")}
function sumarFechas(lista){if(!db)return;const col=db.collection("agenda");for(const f0 of lista){const r=sacarRef(f0.t),f={...f0,t:r.t};col.add({t:f.t,d:f.d,h:f.h||"",p:r.p||null,hecho:null,creado:Date.now()}).catch(()=>aviso("No se pudo guardar la fecha. Revisá la conexión."))}
  dondeQuedo(lista.map(f0=>({...f0,t:sacarRef(f0.t).t})))}
function guardarFecha(id,cambios){if(!db)return;const f=fechas.find(x=>x.id===id);if(!f)return;const o={t:f.t||"",d:f.d,h:f.h||"",p:f.p||null,hecho:f.hecho||null,creado:f.creado||Date.now(),...cambios};
  db.collection("agenda").doc(id).set(o).catch(()=>aviso("No se pudo guardar. Revisá la conexión."))}
function borrarFecha(id){if(!db)return;db.collection("agenda").doc(id).delete().catch(()=>aviso("No se pudo borrar."))}
function guardarConf(){if(!db)return;const o={listas:(conf.listas||[]).filter(Boolean)};if(conf.gcid)o.gcid=conf.gcid;if(conf.proy&&Object.keys(conf.proy).length)o.proy=conf.proy;if(conf.hechos&&conf.hechos.fecha===hoyK())o.hechos=conf.hechos;if(conf.cambios&&conf.cambios.fecha===hoyK()&&conf.cambios.k&&Object.keys(conf.cambios.k).length)o.cambios=conf.cambios;if(conf.pos&&Object.keys(conf.pos).length)o.pos=conf.pos;if(conf.activo)o.activo=true;if(conf.llave)o.llave=conf.llave;if(conf.compartir)o.compartir=true;db.doc("config/agenda").set(o).catch(()=>aviso("No se pudo guardar la agenda. Revisá la conexión."))}

/* ---------- Google Calendar por la API (opcional): eventos mezclados con las fechas ---------- */
const SCOPE="https://www.googleapis.com/auth/calendar.readonly";
let gsi=null,tokCli=null;
const gTok=()=>{if(PRUEBA)return "prueba";try{const o=JSON.parse(LSg("agenda_gtok")||"null");return o&&o.t&&o.exp>Date.now()+60000?o.t:null}catch(_){return null}};
function cargarGsi(){if(PRUEBA)return Promise.resolve();if(gsi)return gsi;gsi=new Promise((ok,mal)=>{const s=mk("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onload=ok;s.onerror=()=>{gsi=null;mal(new Error("gsi"))};document.head.append(s)});return gsi}
function cliente(){if(tokCli&&tokCli._id===conf.gcid)return tokCli;if(!(window.google&&google.accounts&&google.accounts.oauth2))return null;
  tokCli=google.accounts.oauth2.initTokenClient({client_id:conf.gcid,scope:SCOPE,
    callback:r=>{if(r&&r.access_token){LSs("agenda_gtok",JSON.stringify({t:r.access_token,exp:Date.now()+(+r.expires_in||3600)*1000}));LSs("agenda_gok","1");gEstado="";traerEventos(true)}else{gEstado="Google no dio permiso"+(r&&r.error?" ("+r.error+")":"")+".";pintarViene()}},
    error_callback:e=>{gEstado=e&&e.type==="popup_closed"?"":"No se abrió la ventana de Google"+(e&&e.type?" ("+e.type+")":"")+". Si el navegador bloquea ventanas, permitilas para imagenesdeltiempo.app.";pintarViene()}});tokCli._id=conf.gcid;return tokCli}
/* tiene que salir de un toque (botón o la pestaña): si no, el navegador bloquea la ventanita de Google */
function conectarGoogle(silencio){if(PRUEBA){traerEventos(true);return}const c=cliente();if(!c){if(!silencio){cargarGsi().then(()=>{gEstado="Listo, tocá de nuevo «Conectar».";pintarViene()}).catch(()=>{gEstado="No pude cargar lo de Google. Revisá la conexión.";pintarViene()})}return}
  try{c.requestAccessToken({prompt:LSg("agenda_gok")?"":"consent"})}catch(e){console.error(e)}}
async function gapi(url){const t=gTok();if(!t)throw Object.assign(new Error("sin token"),{status:401});const r=await fetch(url,{headers:{Authorization:"Bearer "+t}});
  if(!r.ok){const e=new Error("Google "+r.status);e.status=r.status;throw e}return r.json()}
/* Lenny (10/12): «Se viene» es solo lo importante (lo que sale de los proyectos, los chats y lo que anota él); Google Calendar queda en su módulo, sin mezclarse */
const GOOGLE_EN_VIENE=false;
async function traerEventos(forzar){if(!GOOGLE_EN_VIENE)return;if(!conf.gcid&&!PRUEBA)return;if(gCargando)return;if(!forzar&&gHora&&Date.now()-gHora<5*60e3)return;if(!gTok()){pintarViene();return}
  gCargando=true;pintarViene();
  try{if(PRUEBA){eventos=eventosPrueba();gHora=Date.now();gEstado="";return}
    const desde=deClave(hoyK()),hasta=deClave(sumar(hoyK(),22));
    const cl=await gapi("https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader&maxResults=250");
    const cals=(cl.items||[]).filter(c=>c.selected&&!c.hidden&&!c.deleted);
    const out=[];
    await Promise.all(cals.map(async c=>{let page="";for(let n=0;n<4;n++){const u="https://www.googleapis.com/calendar/v3/calendars/"+encodeURIComponent(c.id)+"/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin="+encodeURIComponent(desde.toISOString())+"&timeMax="+encodeURIComponent(hasta.toISOString())+(page?"&pageToken="+encodeURIComponent(page):"");
      const r=await gapi(u);for(const ev of r.items||[]){const e=evento(ev,c);if(e)out.push(e)}page=r.nextPageToken;if(!page)break}}));
    eventos=out;gHora=Date.now();gEstado=""}
  catch(e){console.error(e);if(e.status===401){LSd("agenda_gtok");gEstado=""}else if(e.status===403)gEstado="Google no deja leer el calendario. ¿Activaste la «Google Calendar API» en el proyecto?";else gEstado="No pude traer los eventos de Google.";}
  finally{gCargando=false;pintarViene();pintarCab()}}
function evento(ev,c){if(!ev||ev.status==="cancelled")return null;if((ev.attendees||[]).some(a=>a.self&&a.responseStatus==="declined"))return null;
  const hoy=hoyK();let d,h="",hasta="";
  if(ev.start&&ev.start.date){d=ev.start.date;const fin=ev.end&&ev.end.date?sumar(ev.end.date,-1):d;if(fin>d)hasta=fin;if(fin<hoy)return null}
  else if(ev.start&&ev.start.dateTime){const s=new Date(ev.start.dateTime),f=ev.end&&ev.end.dateTime?new Date(ev.end.dateTime):s;d=claveDe(s);h=p2(s.getHours())+":"+p2(s.getMinutes());const df=claveDe(new Date(f.getTime()-1));if(df>d)hasta=df;if(df<hoy)return null}
  else return null;
  if(d<hoy){d=hoy;h=""} /* empezó antes y sigue: lo muestro hoy */
  return {d,h,t:ev.summary||"(sin título)",hasta,url:ev.htmlLink||"",c:ev.backgroundColor||c.backgroundColor||"#4f8fd6",cal:c.primary?"":(c.summaryOverride||c.summary||"")}}
function cajaGoogle(){const g=mk("div","ag-g");
  if(PRUEBA&&!gTok())return mk("span");
  if(conf.gcid&&gTok())return mk("span");
  if(conf.gcid){g.append(mk("b",null,"Tus eventos de Google, acá mezclados"));g.append(document.createTextNode(LSg("agenda_gok")?"Google pide confirmar cada tanto (dura una hora). Tocá y listo.":"Tocá para darle permiso a la web de leer tu calendario (solo leer)."));
    const f=mk("div","ag-fila");f.append(btn("ag-si",LSg("agenda_gok")?"Reconectar Google":"Conectar Google Calendar",()=>conectarGoogle(false)),btn("ag-no","Cambiar la clave",()=>{conf.gcid="";guardarConf();pintarViene()}));g.append(f);return g}
  if(!cajaGoogle.abierta){const b=btn("ag-link","Sumar acá los eventos de Google Calendar",()=>{cajaGoogle.abierta=true;pintarViene()});const w=mk("div","ag-pie");w.append(b);return w}
  g.append(mk("b",null,"Sumar los eventos de Google Calendar a esta lista"));
  g.append(document.createTextNode("Se hace una vez, en la compu (unos 5 minutos, gratis). La clave que pegás no es secreta y queda guardada en tu plancha."));
  const ol=mk("ol");const li=(...k)=>{const l=mk("li");l.append(...k);ol.append(l)};
  const a=(t,u)=>{const x=mk("a",null,t);x.href=u;x.target="_blank";x.rel="noopener";return x};const c=t=>mk("code",null,t);
  li("Entrá a ",a("Google Cloud","https://console.cloud.google.com/projectcreate")," y creá un proyecto (cualquier nombre).");
  li("Activá la ",a("Google Calendar API","https://console.cloud.google.com/apis/library/calendar-json.googleapis.com"),".");
  li("En ",a("Google Auth Platform","https://console.cloud.google.com/auth/overview")," tocá «Get started». Si te ofrece «Personal», elegilo; si no, «External» y sumate como test user.");
  li("En «Clients» → «Create client» → «Web application». En «Authorized JavaScript origins» poné ",c("https://imagenesdeltiempo.app"),".");
  li("Copiá el «Client ID» (termina en ",c(".apps.googleusercontent.com"),") y pegalo acá:");
  g.append(ol);const f=mk("div","ag-fila");const i=mk("input");i.type="text";i.placeholder="…apps.googleusercontent.com";i.setAttribute("aria-label","Client ID de Google");i.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter")ok.click()};
  const ok=btn("ag-si","Guardar",()=>{const v=i.value.trim();if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)){aviso("Eso no parece un Client ID: tiene que terminar en .apps.googleusercontent.com");return}conf.gcid=v;guardarConf();cajaGoogle.abierta=false;cargarGsi().catch(()=>{});pintarViene()});
  f.append(i,ok,btn("ag-no","Ahora no",()=>{cajaGoogle.abierta=false;pintarViene()}));g.append(f);return g}

/* ---------- Pendientes: listas comunes, las mismas de la plancha y el celu ---------- */
let formLista=null; /* "nueva" | "traer" | null */
const verHechasP=new Set(); /* listas en las que pediste ver las tachadas */
/* una tarea que tachás acá se desvanece y se va (las tachadas se esconden; «Ver las tachadas» las muestra) */
function tachoEnPend(e){const b=e.target.closest&&e.target.closest(".tr-ok");if(!b)return;const it=b.closest(".tr-item"),u=b.closest(".ag-una");if(!it||!u||it.classList.contains("hecha"))return;
  const kk=u.dataset.id+"|"+it.dataset.id;sale.set(kk,Date.now());clearTimeout(tachoEnPend.t);
  tachoEnPend.t=setTimeout(()=>{for(const n of cPend.querySelectorAll(".tr-item.ag-sale")){const k2=n.closest(".ag-una").dataset.id+"|"+n.dataset.id;if(!saliendo(k2)){n.classList.remove("ag-sale");n.style.animationDelay=""}}limpiarSale();pintarPend()},SALE_MS+50)}
const misListas=()=>{try{return listas}catch(_){return []}};
function pintarPend(foco){if(typeof foco!=="string")foco=null;if(!foco&&cPend.contains(document.activeElement)&&document.activeElement.matches("input,textarea,[contenteditable]")&&!document.activeElement.closest(".tareas")) return;
  let actP=document.activeElement&&cPend.contains(document.activeElement)?document.activeElement:null;const focoAhora=()=>actP;
  const ids=(conf.listas||[]).filter(id=>misListas().some(l=>l.id===id));
  /* lo que ya está armado y nadie está escribiendo se reusa (así no se pierde el foco al tachar) */
  const viejos=new Map([...cPend.querySelectorAll(".ag-una")].map(n=>[n.dataset.id,n]));
  const t=mk("div","ag-tit");t.append(mk("h2",null,"Pendientes"),btn("ag-chip","+ Lista",()=>{formLista=formLista==="nueva"?null:"nueva";pintarPend()},"Lista nueva"),btn("ag-chip","Traer una",()=>{formLista=formLista==="traer"?null:"traer";pintarPend()},"Traer una lista que ya tenés"));
  const caja=mk("div","ag-pend");
  if(formLista==="nueva")caja.append(formNueva());
  if(formLista==="traer")caja.append(formTraer(ids));
  for(const id of ids){const L=misListas().find(l=>l.id===id);let w=viejos.get(id),c;
    if(!w){w=mk("div","ag-una");w.dataset.id=id;c=mk("div","tareas en-hoja");const pie=mk("div","ag-una-pie");w.append(c,pie);
      const vt=btn("ag-sacar ag-vertach","",()=>{if(verHechasP.has(id))verHechasP.delete(id);else verHechasP.add(id);pintarPend()});
      pie.append(vt,btn("ag-sacar","Quitar del dashboard",()=>{conf.listas=conf.listas.filter(x=>x!==id);guardarConf();pintarPend();aviso("La saqué del dashboard. La lista sigue donde estaba.")},"Sacarla del dashboard (no se borra)"))}
    else c=w.querySelector(".tareas");
    try{if(foco===id){const a=document.activeElement,sel=a&&c.contains(a)?(a.classList.contains("tr-tit")?".tr-tit":".tr-nueva"):".tr-nueva";armarLista(c,L,"hoja");const n=c.querySelector(sel);if(n){n.focus({preventScroll:true});actP=n}}
      else{const enc=c.contains(document.activeElement);repasarLista(c,L,"hoja");if(enc)actP=document.activeElement}}catch(e){console.error(e)}
    {const nh=(L.lista||[]).filter(x=>x&&x.hecho).length,ver=verHechasP.has(id),vt=w.querySelector(".ag-vertach");w.classList.toggle("ver-hechas",ver);
      if(vt){vt.hidden=!nh&&!ver;vt.textContent=ver?"Ocultar las tachadas":"Ver las tachadas ("+nh+")";vt.title=ver?"Esconder lo que ya tachaste":"Mostrar lo que ya tachaste (para destacharlo)"}
      for(const n of c.querySelectorAll(".tr-item.hecha")){const kk=id+"|"+n.dataset.id;if(!ver&&saliendo(kk))conSale(n,kk);else{n.classList.remove("ag-sale");n.style.animationDelay=""}}
      /* escondidas no tienen alto: al mostrarlas se acomoda el renglón */
      if(ver)requestAnimationFrame(()=>{for(const v of c.querySelectorAll(".tr-item.hecha .tr-v"))try{autosize(v)}catch(_){}})}
    caja.append(w)}
  if(!ids.length&&!formLista){const h=mk("div","ag-hoja");h.append(mk("p","ag-vacio","Juntá acá las listas que querés tener a mano: armá una nueva o traé una que ya tengas en la plancha o adentro de un post-it. Son las mismas listas: lo que tachás acá se tacha allá y queda en el diario."));caja.append(h)}
  if(conf.llave&&(ids.length||conf.compartir)){const p=mk("div","ag-hoja ag-comparte"),b=btn("ag-tag",(conf.compartir?"✓ ":"")+"Que mi Claude vea estas listas",prenderCompartir);b.setAttribute("aria-pressed",String(!!conf.compartir));
    p.append(b,mk("p","ag-vacio",conf.compartir?"Lee lo que falta hacer, lo que tildás en «Hoy conviene» y lo que marcás en las convocatorias, para proponerte cosas. Queda en el servidor de la web. Tocá para dejar de compartir.":"Para que te proponga cosas de acá en «Hoy conviene». Se guardan en el servidor de la web."));caja.append(p)}
  const act=focoAhora(),pos=act&&"selectionStart" in act?[act.selectionStart,act.selectionEnd]:null;
  cPend.replaceChildren(t,caja);
  if(act&&act.isConnected&&cPend.contains(act)&&document.activeElement!==act){act.focus({preventScroll:true});if(pos)try{act.setSelectionRange(pos[0],pos[1])}catch(_){}}}
function formNueva(){const h=mk("div","ag-hoja");const f=mk("div","ag-form");h.append(f);
  const ti=mk("input");ti.type="text";ti.placeholder="Nombre de la lista";ti.setAttribute("aria-label","Nombre de la lista");
  const tx=mk("textarea");tx.rows=5;tx.placeholder="Un renglón por cosa (podés pegar varias juntas)";tx.setAttribute("aria-label","Cosas de la lista");
  for(const x of [ti,tx])x.addEventListener("keydown",e=>e.stopPropagation());
  ti.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();tx.focus()}};
  const crear=btn("ag-si","Crear",async()=>{const titulo=ti.value.trim(),items=tx.value.split(/\r?\n/).map(s=>s.replace(/^\s*(?:[-•*]|\[ ?\])\s*/,"").trim()).filter(Boolean);
    if(!titulo&&!items.length){ti.focus();return}crear.disabled=true;
    const id=await nuevaLista({enPlancha:false,titulo,lista:items.map(v=>({id:nid(),v,hecho:null}))});crear.disabled=false;if(!id)return;
    conf.listas=[id,...(conf.listas||[]).filter(x=>x!==id)];guardarConf();formLista=null;pintarPend()});
  const fila=mk("div","ag-fila");fila.append(btn("ag-no","Cancelar",()=>{formLista=null;pintarPend()}),crear);f.append(ti,tx,fila);setTimeout(()=>ti.focus(),30);return h}
function formTraer(ya){const h=mk("div","ag-hoja");const ls=misListas().filter(l=>!ya.includes(l.id)).sort((a,b)=>(b.mod||b.creado||0)-(a.mod||a.creado||0));
  if(!ls.length){h.append(mk("p","ag-vacio","No tenés otras listas. Armá una con «+ Lista»."));return h}
  const w=mk("div","ag-elegir");
  for(const l of ls){const pend=(l.lista||[]).filter(t=>!t.hecho).length;const nom=(l.titulo||"").trim()||"Lista sin nombre";
    const b=btn(null,null,()=>{conf.listas=[...(conf.listas||[]),l.id];guardarConf();formLista=null;pintarPend()});
    b.append(mk("span",null,pend+(pend===1?" pendiente":" pendientes")),document.createTextNode(nom+((l.lista||[]).length?" — "+(l.lista||[]).filter(t=>!t.hecho).slice(0,3).map(t=>(t.v||t.tt||"").trim()).filter(Boolean).join(", "):"")));w.append(b)}
  const fila=mk("div","ag-form");const c=mk("div","ag-fila");c.append(btn("ag-no","Cancelar",()=>{formLista=null;pintarPend()}));fila.append(c);h.append(w,fila);return h}

/* ---------- Calendario embebido (el mismo que se elige en ••• → Google Calendar) ---------- */
function urlCal(){const c=gcalConf;if(!c)return null;try{if(c.emb){const x=new URL(c.emb);x.searchParams.set("mode",modoCal);if(!x.searchParams.get("hl"))x.searchParams.set("hl","es");if(!x.searchParams.get("ctz"))x.searchParams.set("ctz",tz);for(const k of ["showTitle","showTz","showPrint","showCalendars","showTabs"])x.searchParams.set(k,"0");return x.href}
  if(c.src)return `https://calendar.google.com/calendar/embed?src=${encodeURIComponent(c.src)}&ctz=${encodeURIComponent(tz)}&mode=${modoCal}&wkst=2&hl=es&showTitle=0&showPrint=0&showCalendars=0&showTz=0&showTabs=0`}catch(_){}return null}
let calHecho="";
function pintarCal(){const u=urlCal(),firma=(u||"")+"|"+!!PRUEBA;if(calHecho===firma&&cCal.children.length)return;calHecho=firma;
  const t=mk("div","ag-tit");t.append(mk("h2",null,"Calendario"));
  if(u){const s=mk("div","ag-seg");for(const [m,x] of [["AGENDA","Agenda"],["WEEK","Semana"],["MONTH","Mes"]]){const b=btn("ag-chip",x,()=>{modoCal=m;LSs("agenda_cal",m);calHecho="";pintarCal()});b.setAttribute("aria-pressed",String(modoCal===m));s.append(b)}t.append(s)}
  const a=mk("a","ag-chip","↗");a.href="https://calendar.google.com/calendar/r";a.target="_blank";a.rel="noopener";a.title="Abrir Google Calendar";t.append(a);
  const h=mk("div","ag-hoja ag-cal");
  if(u){const f=mk("iframe");f.src=u;f.title="Google Calendar";f.loading="lazy";h.append(f)}
  else{h.classList.remove("ag-cal");const p=mk("p","ag-vacio",PRUEBA?"Acá va tu Google Calendar (en la prueba no se muestra).":"Todavía no elegiste qué calendario mostrar.");h.append(p);
    if(!PRUEBA){const w=mk("div","ag-pie");w.style.margin="0 0 6px";w.append(btn("ag-si","Elegir mi calendario",()=>{try{window.__gcal.abrir()}catch(_){aviso("Abrilo desde ••• → Google Calendar.")}}));h.append(w)}}
  cCal.replaceChildren(t,h)}

/* ---------- la plancha del dashboard: dónde va cada módulo ---------- */
/* conf.pos = {c:{hoy:{x,y,w},…}, m:{…}}: «c» es la compu, «m» el celu (pantallas de 720 o menos). Sin pos, el orden de siempre.
   Los módulos nunca se pisan: si uno crece o lo soltás encima de otro, el de más abajo se corre para abajo. */
const GAP=28,MINW=260,MAXW=2400;
const claveLay=()=>innerWidth<=720?"m":"c";
const margen=()=>innerWidth<=720?14:Math.round(Math.max(14,Math.min(44,innerWidth*.03)));
function porDefecto(){const vw=innerWidth;
  if(claveLay()==="m"){const W=Math.max(MINW,vw-28),o={cab:{x:0,y:0,w:W}};["hoy","viene","fest","mails","proy","pend","cal"].forEach((n,i)=>o[n]={x:0,y:i+1,w:W});return o}
  const W=Math.min(1500,Math.max(700,vw-2*margen()));
  if(vw>1180){const cw=(W-2*GAP)/3,c1=cw+GAP,c2=2*(cw+GAP);return {cab:{x:0,y:0,w:W},hoy:{x:0,y:1,w:cw},mails:{x:c1,y:1,w:cw},viene:{x:c2,y:1,w:cw},proy:{x:0,y:2,w:2*cw+GAP},fest:{x:0,y:3,w:2*cw+GAP},pend:{x:0,y:4,w:cw},cal:{x:c1,y:4,w:2*cw+GAP}}}
  const cw=(W-GAP)/2;return {cab:{x:0,y:0,w:W},hoy:{x:0,y:1,w:cw},viene:{x:cw+GAP,y:1,w:cw},mails:{x:0,y:2,w:cw},proy:{x:0,y:3,w:W},fest:{x:0,y:4,w:W},pend:{x:0,y:5,w:cw},cal:{x:cw+GAP,y:5,w:cw}}}
const okPos=v=>v&&isFinite(v.x)&&isFinite(v.y)&&isFinite(v.w);
function posActual(){const d=porDefecto(),g=conf.pos&&conf.pos[claveLay()];if(!g)return d;const o={};
  for(const k in MODS)o[k]=okPos(g[k])?{x:+g[k].x,y:+g[k].y,w:Math.min(MAXW,Math.max(k==="cab"?MINW:MINW,+g[k].w))}:d[k];
  /* un módulo nuevo en una plancha que ya acomodaste: va a la derecha de todo (en el celu, abajo), así no te corre nada */
  if(!okPos(g.fest)){const v=Object.keys(MODS).filter(k=>k!=="fest").map(k=>o[k]);o.fest=claveLay()==="m"?{...o.fest,y:Math.max(...v.map(e=>e.y))+1}:{x:Math.max(...v.map(e=>e.x+e.w))+GAP,y:o.hoy.y,w:720}}
  return o}
let efect={},arr=null,rafA=0,enCelu=false;
function ponerAncho(k){const a=ANCHOS[k],e=efect[k];if(!a||!e)return;a.style.left=(e.x+e.w)+"px";a.style.top=(e.y+44)+"px";a.style.height=Math.max(0,e.h-44)+"px"}
function acomodar(){rafA=0;if(!abierta)return;const P=posActual();
  if(enCelu){Object.keys(MODS).sort((a,b)=>P[a].y-P[b].y||P[a].x-P[b].x).forEach((k,i)=>{MODS[k].style.order=i});return}
  for(const k in MODS)MODS[k].style.order="";
  for(const k in MODS)if(!(arr&&arr.k===k))MODS[k].style.width=P[k].w+"px";
  const orden=Object.keys(MODS).sort((a,b)=>P[a].y-P[b].y||P[a].x-P[b].x),puestos=[];
  if(arr&&efect[arr.k])puestos.push(efect[arr.k]);
  for(const k of orden){if(arr&&arr.k===k)continue;if(MODS[k].hidden){delete efect[k];ANCHOS[k].hidden=true;continue}if(ANCHOS[k])ANCHOS[k].hidden=false;const m=MODS[k],p=P[k],h=m.offsetHeight;let y=p.y,n=0,choca=true;
    while(choca&&n++<60){choca=false;for(const q of puestos){if(p.x<q.x+q.w&&p.x+p.w>q.x&&y<q.y+q.h+GAP&&y+h+GAP>q.y){y=q.y+q.h+GAP;choca=true;break}}}
    const e={k,x:p.x,y,w:p.w,h};efect[k]=e;puestos.push(e);m.style.left=e.x+"px";m.style.top=e.y+"px";ponerAncho(k)}
  reac.hidden=!(conf.pos&&conf.pos[claveLay()])}
/* al arrastrar: se pega a los bordes de los otros módulos (para armar columnas sin pelearla) y una marca punteada muestra dónde va a quedar */
const fantasma=mk("div","ag-fantasma");fantasma.hidden=true;capaA.append(fantasma);
function imantar(k,x){const e=efect[k],tol=36/((lzA&&lzA.s)||1);let mejor=null;
  for(const j in efect){if(j===k)continue;const q=efect[j];for(const c of [q.x,q.x+q.w-e.w,q.x+q.w+GAP,q.x-e.w-GAP]){const d=Math.abs(c-x);if(d<tol&&(!mejor||d<mejor.d))mejor={d,c}}}
  if(mejor)return mejor.c;
  /* si apenas se mete en el módulo de al lado (menos de un tercio), se corre para quedar al costado en vez de caerse abajo */
  for(const j in efect){if(j===k)continue;const q=efect[j],ov=Math.min(x+e.w,q.x+q.w)-Math.max(x,q.x);
    if(ov>0&&ov<Math.min(e.w,q.w)/3&&e.y<q.y+q.h&&e.y+e.h>q.y)return x<q.x?q.x-e.w-GAP:q.x+q.w+GAP}
  return x}
function caida(k){const e=efect[k],otros=Object.values(efect).filter(q=>q.k!==k&&q.y<=e.y);let y=e.y,n=0,choca=true;
  while(choca&&n++<60){choca=false;for(const q of otros){if(e.x<q.x+q.w&&e.x+e.w>q.x&&y<q.y+q.h+GAP&&y+e.h+GAP>q.y){y=q.y+q.h+GAP;choca=true;break}}}return y}
const pedirAcomodar=()=>{if(!rafA)rafA=requestAnimationFrame(acomodar)};
try{const ro=new ResizeObserver(pedirAcomodar);for(const k in MODS)ro.observe(MODS[k])}catch(_){}
addEventListener("resize",()=>{if(abierta)pedirAcomodar()});
function limitesA(){const v=Object.values(efect);if(!v.length)return null;const x=Math.min(...v.map(e=>e.x)),y=Math.min(...v.map(e=>e.y)),R=Math.max(...v.map(e=>e.x+e.w)),B=Math.max(...v.map(e=>e.y+e.h));return {x,y,w:R-x,h:B-y}}
function vistaInicial(){if(!lzA)return;lzA.s=1;lzA.tx=margen();lzA.ty=innerWidth<=720?70:78;lzA.apply()}
function guardarPos(k,cambio){const g={};for(const j in MODS){const e=efect[j];if(e)g[j]={x:Math.round(e.x),y:Math.round(e.y),w:Math.round(e.w)};else if(conf.pos&&conf.pos[claveLay()]&&conf.pos[claveLay()][j])g[j]=conf.pos[claveLay()][j]}
  g[k]={...g[k],...cambio};conf.pos={...(conf.pos||{}),[claveLay()]:g};guardarConf()}
const NOARR="button,a,input,select,textarea,label,[contenteditable],iframe,.ag-seg";
function armarPlancha(){if(lzA||typeof Lienzo!=="function")return;
  lzA=new Lienzo(vpA,capaA,zoomA);lzA.limites=limitesA;
  const vb=btn("btn oscuro volver-centro","↩ Volver al dashboard",()=>lzA.encuadrar(limitesA()));vb.hidden=true;raiz.append(vb);lzA.volverBtn=vb;
  if(!lzA.usar("agenda"))vistaInicial();
  /* agarrar un módulo del título (o la fecha de arriba) para moverlo; la manija del costado lo ensancha */
  capaA.addEventListener("pointerdown",e=>{if(enCelu||arr||(e.pointerType==="mouse"&&e.button!==0))return;if(lzA.ptrs.size>1)return;
    const an=e.target.closest(".ag-ancho"),m=an?MODS[an.dataset.k]:e.target.closest(".ag-mod");if(!m)return;
    if(!an){const agarre=e.target.closest(".ag-tit")||(m===cab?cab:null);if(!agarre||!m.contains(agarre)||e.target.closest(NOARR))return}
    const k=m.dataset.k,ef=efect[k];if(!ef)return;e.preventDefault();e.stopPropagation();
    try{if(document.activeElement&&document.activeElement!==document.body&&!m.contains(document.activeElement))document.activeElement.blur()}catch(_){}
    arr={k,id:e.pointerId,x0:e.clientX,y0:e.clientY,ex:ef.x,ey:ef.y,ew:ef.w,ancho:!!an,mov:false,el:an||m};try{arr.el.setPointerCapture(e.pointerId)}catch(_){}});
  capaA.addEventListener("pointermove",e=>{if(!arr||e.pointerId!==arr.id)return;if(lzA.ptrs.size>1){soltar(e,true);return}
    const dx=(e.clientX-arr.x0)/lzA.s,dy=(e.clientY-arr.y0)/lzA.s;if(!arr.mov&&Math.abs(dx)+Math.abs(dy)<4/lzA.s)return;
    const m=MODS[arr.k],ef=efect[arr.k];if(!arr.mov){arr.mov=true;if(arr.ancho)arr.el.classList.add("activo");else m.classList.add("moviendo")}
    if(arr.ancho){ef.w=Math.min(MAXW,Math.max(MINW,arr.ew+dx));m.style.width=ef.w+"px";ef.h=m.offsetHeight}else{ef.y=arr.ey+dy;ef.x=imantar(arr.k,arr.ex+dx);m.style.left=ef.x+"px";m.style.top=ef.y+"px"}
    ponerAncho(arr.k);if(!arr.ancho){const y=caida(arr.k);Object.assign(fantasma.style,{left:ef.x+"px",top:y+"px",width:ef.w+"px",height:ef.h+"px"});fantasma.hidden=Math.abs(y-ef.y)<8}});
  const soltar=(e,cancel)=>{if(!arr||e.pointerId!==arr.id)return;const a=arr;arr=null;fantasma.hidden=true;const m=MODS[a.k],ef=efect[a.k];m.classList.remove("moviendo");if(a.ancho)a.el.classList.remove("activo");
    if(a.mov&&!cancel)guardarPos(a.k,a.ancho?{w:Math.round(ef.w)}:{x:Math.round(ef.x),y:Math.round(ef.y)});acomodar()};
  capaA.addEventListener("pointerup",e=>soltar(e,false));capaA.addEventListener("pointercancel",e=>soltar(e,true));
  /* en el celu o la tablet, el dedo arrastra la plancha también desde adentro de un módulo (menos en botones, casillas y textos que se editan) */
  vpA.addEventListener("pointerdown",e=>{if(enCelu||e.pointerType==="mouse"||arr||e.target===vpA||e.target===capaA)return;if(lzA.ptrs.size>1||e.target.closest(NOARR+",.ag-tit,.ag-c-cab,.ag-ancho"))return;
    lzA.pan={x:e.clientX,y:e.clientY,tx:lzA.tx,ty:lzA.ty,mov:false}})}

/* ---------- entrar y salir ---------- */
function pintarTodo(){if(!abierta)return;pintarCab();pintarHoy();pintarViene();pintarFest();pintarMails();pintarProy();pintarPend();pintarCal();acomodar()}
/* cierra lo que haya abierto (guion, post-it, diario, línea de tiempo, menús) */
function despejar(){
  try{if(document.body.classList.contains("en-guion")&&window.ocultarGuion)window.ocultarGuion()}catch(_){}
  try{if(typeof abierto!=="undefined"&&abierto)cerrar()}catch(_){}
  try{if(typeof enDiario!=="undefined"&&enDiario)salirDiario()}catch(_){}
  try{const ti=document.getElementById("tiempo");if(ti&&!ti.hidden)ti.hidden=true}catch(_){}
  for(const id of ["panel-menu","mas-menu","panel-cal","panel-mezcla","panel-cats"]){const n=document.getElementById(id);if(n)n.hidden=true}}
function entrar(op){const celu=!!(op&&op.celu===true);if(celu!==enCelu){enCelu=celu;raiz.classList.toggle("ag-celu",celu);raiz.classList.remove("ag-tapado");if(abierta){pintarProy(true);acomodar()}}
  if(abierta)return;
  cerrarSec();despejar();
  abierta=true;document.body.classList.add("en-agenda");raiz.hidden=false;
  if(enCelu)enRuta=false;else{marcarTabs();LSs("pestana","agenda")}
  verRuta();pintarTodo();traerPanel(false);
  /* el toque en la pestaña sirve para renovar el permiso de Google sin otro clic */
  if(GOOGLE_EN_VIENE){if(conf.gcid&&!gTok()&&LSg("agenda_gok"))conectarGoogle(true);else traerEventos(false)}}
function salir(){if(!abierta)return;abierta=false;if(ruta)ruta.ver(false,enCelu);document.body.classList.remove("en-agenda");raiz.hidden=true;raiz.classList.remove("ag-tapado");if(enCelu){enCelu=false;raiz.classList.remove("ag-celu");return}if(tab)tab.setAttribute("aria-selected","false");if(tabR)tabR.setAttribute("aria-selected","false");if(LSg("pestana")==="agenda")LSs("pestana","")}
window.__agenda={entrar,salir,leerFecha,montado:false,abierta:()=>abierta,celu:()=>enCelu,secciones:()=>MIOS?Object.keys(SECS).map(k=>[k,SECS[k][0]]):[],abrirSec,cerrarSec,enSec:()=>!!seccion};

/* ---------- datos de mentira para ?agenda#muestra ---------- */
function eventosPrueba(){const k=n=>sumar(hoyK(),n);return [
  {d:k(0),h:"11:00",t:"Reunión de preproducción",c:"#4f8fd6",cal:""},{d:k(0),h:"19:30",t:"Cena con amigos",c:"#3fae8c",cal:"Personal"},
  {d:k(1),h:"",t:"Entrega de equipos",c:"#e8890c",cal:"Rental"},{d:k(3),h:"09:00",t:"Rodaje día 1",c:"#d64545",cal:"",hasta:k(4)},
  {d:k(6),h:"16:00",t:"Turno médico",c:"#4f8fd6",cal:""},{d:k(12),h:"",t:"Feriado",c:"#8a4fbf",cal:"Feriados"}]}
function resumenPrueba(){const k=n=>sumar(hoyK(),n);return {fecha:hoyK(),hecho:Date.now(),saludo:"Hoy pesa la entrega del corte: el resto puede esperar.",
  hoy:[{t:"Mandar el corte corregido",proy:"Adentro de una idea",urg:true,sub:["Corregir las erratas de los títulos","Exportar en baja","Subirlo al Drive y mandar el link"]},{t:"Confirmar la locación del sábado",proy:"Adentro de una idea"},{t:"Pagar el alquiler"}],
  proyectos:[{nombre:"Adentro de una idea",titulo:"Adentro de una idea (largo)",act:corta(hoyK()).replace(/^\S+ /,""),estado:"Montaje casi cerrado; falta el color y la mezcla.",pend:["Mandar el corte corregido","Pedir presupuesto de color","Elegir la música de los créditos","Confirmar la locación del sábado","Mandar la carpeta"],prox:{d:k(5),h:"18:00",t:"Cierra la convocatoria"}},
    {nombre:"Rental",estado:"Dos alquileres esta semana.",pend:["Revisar la cámara que volvió"],act:"8/12",viejo:true}],
  fechas:[{d:k(5),h:"18:00",t:"Cierra la convocatoria del laboratorio",proy:"Adentro de una idea"},{d:k(4),h:"",t:"Entrega de la carpeta",proy:"Adentro de una idea"}],
  mails:[{de:"Productora",asunto:"Re: presupuesto",pide:"Confirmar el presupuesto antes del viernes",hasta:k(1),url:"https://mail.google.com/mail/u/0/#inbox",proy:"Adentro de una idea",urg:true},{de:"Ana",asunto:"Cumple",pide:"Responder si vas al cumple"}],
  avisos:["La sección «Rental» del doc tiene 2 días sin actualizar."]}}
function fechasPrueba(){const k=n=>sumar(hoyK(),n);return [
  {t:"Cierra la convocatoria del laboratorio",d:k(5),h:"18:00"},{t:"Mandar el guion corregido",d:k(2),h:""},{t:"Cumpleaños de una amiga",d:k(9),h:""},
  {t:"Pagar el alquiler",d:k(0),h:""},{t:"Cierra el concurso de desarrollo",d:k(13),h:"14:00"},{t:"Algo que ya pasó",d:k(-3),h:""}]}

function festPrueba(){const k=n=>sumar(hoyK(),n),P="Adentro de una idea",c=(id,n,d,cc,est,pri,a,b,x)=>({id,n,pn:P,proy:P,d:k(d),c:k(cc),est,pri,ea:k(a),eb:k(b),ev:"Del "+diaCorto(k(a))+" al "+diaCorto(k(b)),ok:true,...x});return {act:hoyK(),
  conv:[c("a","Festival de la Ciudad",-3,-3,"Enviada","A",107,118,{eje:true,nota:"Es el estreno: todo lo demás se acomoda alrededor."}),c("b","Festival del Río",15,41,"Por mandar","A",155,160,{costo:"EUR 19",nota:"Hasta 30 minutos. No pide estreno."}),c("c","Cortos del Norte",21,28,"Por mandar","A",127,132,{costo:"Gratis"}),c("d","Festival de las Sierras",35,40,"Por mandar","A",129,132),
    c("e","Muestra del Puerto",46,46,"Por decidir","B",200,209,{ok:false}),c("f","Semana del Documental",131,140,"Por decidir","C",239,244,{ok:false,apx:true}),{id:"g",n:"Fondo de desarrollo",pn:"Rental",proy:"Rental",d:k(5),c:k(5),est:"Por mandar",pri:"A",ok:true},{id:"h",n:"Festival que ya cerró",pn:P,proy:P,est:"Descartada",nota:"Cerró en septiembre."}],
  rec:{titulo:"El recorrido",bajada:"Pensado para que ningún festival te bloquee otro mejor.",sec:[{t:"Regla de oro",filas:[["Hasta el estreno","No mostrarlo en público.","Una función previa lo deja afuera."]]},{t:"Según el estreno",filas:[["Si queda","Estreno, después las Sierras.",""],["Si no queda","Estrenar en las Sierras.",""]]}]}}}

function rutaPrueba(){return {anio:new Date().getFullYear()+1,frase:"Terminar el largo y empezar a mostrarlo.",lineas:[{id:"a",n:"El largo",c:"#b5382a"},{id:"b",n:"El corto",c:"#2f7d4f"},{id:"c",n:"Rental",c:"#2563ab"}],
  paradas:[{id:"1",l:"a",m:1,h:4,t:"Montaje",e:"firme"},{id:"2",l:"a",m:6,d:15,t:"Corte final",e:"definir"},{id:"3",l:"a",m:13,t:"Estreno",e:"definir"},{id:"4",l:"b",m:2,d:9,t:"Mandarlo al Festival del Río",x:"Cierra el 20/2",e:"firme"},{id:"5",l:"b",m:7,t:"Gira por las provincias",h:9,e:"definir"},{id:"6",l:"c",m:3,t:"Web nueva",e:"firme"},{id:"7",l:"c",m:0,t:"Comprar otra cámara",e:"definir"}]}}

function gastosPrueba(){const d=n=>{const k=sumar(hoyK(),-n);return k.slice(0,7)===hoyK().slice(0,7)?k:hoyK()};return {items:[["Supermercado",48200,"Comida",0],["Café",5400,"Salidas",0],["Carga SUBE",12000,"Transporte",1],["Cena",36500,"Salidas",2],["Farmacia",18750.5,"Salud",3],["Ferretería",9800,"Casa",4],["Verdulería",14300,"Comida",5],["Taxi",8900,"Transporte",6],["Cine",11000,"Salidas",6],["Programa de edición",20,"Suscripciones",2,true]].map(([t,m,c,n,usd],i)=>({id:"g"+i,d:d(n),t,m,c,creado:i,...(usd?{usd}:{})}))}}
const pesosPrueba=()=>[[40,71.2],[33,70.9],[27,71.4],[20,70.6],[13,70.8],[6,70.1],[1,70.3]].map(([n,k])=>[sumar(hoyK(),-n),k]);

/* ---------- el resumen: panel/hoy.json de la plancha, o lo que su Claude mandó al Worker con su llave (gana el más nuevo) ---------- */
let resDb=null,resW=null,tPanel=0,fesDb=null,fesW=null;
function elegirFest(){const a=fesDb,b=fesW;festD=!a?b:!b?a:(((b.act||"")>(a.act||""))||((b.act||"")===(a.act||"")&&(+b.hecho||0)>(+a.hecho||0))?b:a);if(abierta)pintarFest()}
function elegirRes(){const a=resDb,b=resW;hoyRes=!a?b:!b?a:(((b.fecha||"")>(a.fecha||""))||((b.fecha||"")===(a.fecha||"")&&(+b.hecho||0)>(+a.hecho||0))?b:a)}
async function traerPanel(forzar){if(PRUEBA||!conf.llave)return;if(!forzar&&Date.now()-tPanel<60e3)return;tPanel=Date.now();traerFest();
  try{const r=await fetch(WORKER+"/panel",{headers:{"X-Llave":conf.llave},cache:"no-store"});if(!r.ok)return;const j=await r.json();
    if(j&&typeof j==="object"&&!Array.isArray(j)){resW=j;elegirRes();hoyCargado=true;if(abierta){pintarCab();pintarHoy();pintarMails();pintarProy();pintarViene()}}}catch(_){}}

async function traerFest(){try{const r=await fetch(WORKER+"/panel?que=festivales",{headers:{"X-Llave":conf.llave},cache:"no-store"});if(!r.ok)return;const j=await r.json();
  /* si no cambió, no se repinta (no molesta si estás escribiendo o mirando una) */
  if(j&&Array.isArray(j.conv)&&JSON.stringify(j)!==JSON.stringify(fesW)){fesW=j;elegirFest()}}catch(_){}}

/* ---------- lo que la web le cuenta a su Claude (solo con llave y si lo prendió en Pendientes): los pendientes de las listas que eligió ver acá,
   lo que tildó en «Hoy conviene» y lo que marcó en las convocatorias. Va al Worker (POST /panel?que=web); si lo apaga, se pisa con un vacío. ---------- */
let listasListas=false,festMioListo=false,contado="",tContar=null;
const nomEtq=id=>{try{return (etqDe(id)||{}).nombre||""}catch(_){return ""}};
function loQueVe(){return {listas:(conf.listas||[]).map(id=>misListas().find(l=>l.id===id)).filter(Boolean).map(l=>({titulo:(l.titulo||"").trim(),pendientes:(l.lista||[]).filter(t=>t&&!t.hecho).map(t=>{const e=(t.tags||[]).map(nomEtq).filter(Boolean);return {t:(t.v||t.tt||"").trim(),...(e.length?{etiquetas:e}:{})}}).filter(x=>x.t)})),
  tildado:conf.hechos?{fecha:conf.hechos.fecha,cosas:(conf.hechos.k||[]).filter(k=>/^h:/.test(k)).map(k=>k.slice(2))}:null,
  convocatorias:{estados:Object.fromEntries(Object.entries(festMio.e||{}).filter(([,x])=>x&&x.e).map(([id,x])=>[id,x.e])),mias:(festMio.mias||[]).map(m=>({id:m.id,n:m.n,pn:m.pn||"",d:m.d}))}}}
async function mandarWeb(o){const r=await fetch(WORKER+"/panel?que=web",{method:"POST",headers:{"X-Llave":conf.llave,"Content-Type":"application/json"},body:JSON.stringify({hecho:Date.now(),...o})});if(!r.ok)throw new Error("panel "+r.status)}
function contarle(){if(PRUEBA||!conf.llave||!conf.compartir||!listasListas||!festMioListo)return;clearTimeout(tContar);
  tContar=setTimeout(async()=>{if(!conf.llave||!conf.compartir)return;const o=loQueVe(),k=JSON.stringify(o);if(k===contado)return;contado=k;try{await mandarWeb(o)}catch(_){contado=""}},2500)}
async function prenderCompartir(){const si=!conf.compartir;clearTimeout(tContar);
  try{if(si)await mandarWeb(loQueVe());else await mandarWeb({apagado:true})}catch(_){aviso(si?"No pude pasárselas a tu Claude. Probá de nuevo.":"No pude borrar lo compartido. Probá de nuevo.");return}
  contado="";conf.compartir=si;guardarConf();pintarPend();aviso(si?"Listo: tu Claude ya puede ver estas listas.":"Listo: tu Claude ya no las ve.")}

/* ---------- arranque: espera al db de la web ---------- */
async function arrancar(){
  try{db=await window.claude.use("db")}catch(_){db=null}
  if(!db)return;
  if(PRUEBA){/* en la muestra todo es en memoria */
    try{for(const f of fechasPrueba())await db.collection("agenda").add({...f,hecho:null,creado:Date.now()})}catch(e){console.error(e)}
    try{await db.doc("panel/hoy").set(resumenPrueba());await db.doc("panel/festivales").set(festPrueba());await db.doc("config/ruta").set(rutaPrueba());await db.doc("gastos/"+hoyK().slice(0,7)).set(gastosPrueba());for(const [d,k] of pesosPrueba())await db.doc("peso/"+d).set({k,creado:1})}catch(e){console.error(e)}}
  db.collection("agenda").onSnapshot(s=>{fechas=s.docs.map(d=>({id:d.id,...d.data()})).filter(f=>f&&typeof f.d==="string");confCargada=true;if(abierta){pintarCab();pintarViene()}},()=>{});
  db.doc("config/agenda").onSnapshot(s=>{const d=s.exists?s.data():null;conf={listas:Array.isArray(d&&d.listas)?d.listas.slice():[],gcid:(d&&d.gcid)||"",proy:(d&&d.proy&&typeof d.proy==="object")?{...d.proy}:{},activo:!!(d&&d.activo===true),llave:(d&&typeof d.llave==="string")?d.llave:"",compartir:!!(d&&d.compartir===true),hechos:(d&&d.hechos)||null,cambios:(d&&d.cambios&&typeof d.cambios==="object")?d.cambios:null,pos:(d&&d.pos&&typeof d.pos==="object")?d.pos:null};confCargada=true;if(abierta&&!arr)pedirAcomodar();traerPanel(false);contarle();
    if(conf.gcid&&!PRUEBA)cargarGsi().catch(()=>{});if(abierta){pintarViene();pintarPend();pintarHoy();pintarMails();pintarProy();traerEventos(false)}},()=>{});
  db.doc("panel/hoy").onSnapshot(s=>{resDb=s.exists?s.data():null;elegirRes();hoyCargado=true;if(abierta){pintarCab();pintarHoy();pintarMails();pintarProy();pintarViene()}},()=>{hoyCargado=true});
  db.doc("panel/festivales").onSnapshot(s=>{fesDb=s.exists?s.data():null;elegirFest()},()=>{});
  db.doc("config/festivales").onSnapshot(s=>{const d=s.exists?s.data():null;festMio={e:(d&&d.e&&typeof d.e==="object")?d.e:{},mias:Array.isArray(d&&d.mias)?d.mias:[]};festMioListo=true;contarle();if(abierta)pintarFest()},()=>{});
  if(MIOS){db.collection("gastos").onSnapshot(s=>{gastos=new Map(s.docs.filter(d=>/^\d{4}-\d\d$/.test(d.id)).map(d=>[d.id,((d.data()||{}).items||[]).filter(x=>x&&isFinite(x.m)&&/^\d{4}-\d\d-\d\d$/.test(x.d)).map(x=>({...x,m:+x.m}))]));if(seccion==="gastos")pintarGastos()},()=>{});
    db.collection("peso").onSnapshot(s=>{pesos=s.docs.map(d=>({d:d.id,k:+(d.data()||{}).k})).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x.d)&&x.k>0).sort((a,b)=>a.d<b.d?-1:1);if(seccion==="peso")pintarPeso()},()=>{})}
  db.collection("guiones").onSnapshot(s=>{guionesL=s.docs.map(d=>({id:d.id,postit:d.data().postit,editado:d.data().editado}));if(abierta)pintarProy()},()=>{});
  {let tI=null;db.collection("ideas").onSnapshot(()=>{if(!abierta)return;clearTimeout(tI);tI=setTimeout(()=>{pintarProy();pintarHoy();pintarMails();pintarFest()},400)},()=>{})}
  if(ruta)db.doc("config/ruta").onSnapshot(s=>llegoRuta(s.exists?s.data():null),()=>{});
  db.doc("config/gcal").onSnapshot(s=>{gcalConf=s.exists?s.data():null;if(abierta)pintarCal()},()=>{});
  db.collection("tareas").onSnapshot(()=>{listasListas=true;contarle();if(abierta)setTimeout(()=>{pintarPend();if(enRuta&&ruta)ruta.pintar()},0)},()=>{});
  if(PRUEBA){setTimeout(()=>{const ls=misListas();if(ls.length&&!(conf.listas||[]).length){conf.listas=ls.slice(0,2).map(l=>l.id);guardarConf()}if(gTok())traerEventos(true)},600)}
  setInterval(()=>{if(abierta&&!document.hidden){pintarCab();traerEventos(false);traerPanel(true);contarle();if(!editando&&!(document.activeElement&&cViene.contains(document.activeElement)))pintarViene()}},5*60e3);
}
function montar(){if(tab)return;
  const g=document.querySelector(".barra .grupo[role=tablist]"),mas=document.getElementById("tab-mas");if(!g)return;
  tab=mk("button","tab");tab.id="tab-agenda";tab.type="button";tab.setAttribute("role","tab");tab.setAttribute("aria-selected","false");tab.textContent="Dashboard";tab.title="Todo de un vistazo: hoy, proyectos, mails, fechas, festivales, pendientes y calendario";tab.onclick=()=>irRuta(false);
  if(mas)g.insertBefore(tab,mas);else g.append(tab);
  /* cualquier otra pestaña (o la flechita de «Más») te saca de la agenda */
  g.addEventListener("click",e=>{const b=e.target.closest(".tab");if(b&&b!==tab&&b!==tabR&&b!==tabS&&b.id!=="tab-mas"){salir();cerrarSec()}},true);
  const mm=document.getElementById("mas-menu");if(mm)mm.addEventListener("click",e=>{if(e.target.closest("button")){salir();cerrarSec()}},true);
  document.body.append(raiz);armarPlancha();montarSecs();
  /* la web repinta sus listas con pintarTareas(id) después de cada cambio: que la agenda también (y deje el cursor donde estaba) */
  try{const orig=window.pintarTareas;if(typeof orig==="function"&&!orig.__agenda){const w=function(foco){const r=orig.apply(this,arguments);try{if(abierta)pintarPend(foco)}catch(e){console.error(e)}return r};w.__agenda=true;window.pintarTareas=w}}catch(e){console.error(e)}
  arrancar();
  window.__agenda.montado=true;try{dispatchEvent(new Event("agenda-lista"))}catch(_){}
  /* en la app del celu el dashboard lo abre la app (con su pestaña), no la web */
  if(!PRUEBA&&LSg("agenda_ruta"))enRuta=true;
  if(MIOS&&!PRUEBA&&SECS[LSg("pestana")]){const k=LSg("pestana");setTimeout(()=>{if(!document.documentElement.classList.contains("celu-on"))abrirSec(k)},300)}
  if(PRUEBA||LSg("pestana")==="agenda")setTimeout(()=>{if(!document.documentElement.classList.contains("celu-on"))entrar()},PRUEBA?900:300)}
/* espera a que la web se conecte; recién ahí se sabe de quién es la plancha */
let n=0;const t=setInterval(()=>{n++;if(n>120){clearInterval(t);return}
  if(PRUEBA){if(document.querySelector(".barra .grupo[role=tablist]")){clearInterval(t);montar()}return}
  if(typeof dbRef==="undefined"||!dbRef)return;clearInterval(t);if(esLenny()){montar();return}
  /* otra plancha: solo si su config/agenda.json dice activo:true, o si abrió su link de activación */
  Promise.resolve(window.claude.use("db")).then(async d=>{let listo=false;
    const k=LSg("agenda_activar");if(k){LSd("agenda_activar");
      if(LLAVES_OK.includes(await huella(k))){try{const s=await d.doc("config/agenda").get();const x=(s.exists&&s.data())||{};await d.doc("config/agenda").set({...x,activo:true,llave:k});aviso("¡Listo! Se activó el Dashboard en tu plancha. Lo ves en la pestaña «Dashboard».");setTimeout(()=>{try{entrar()}catch(_){}},1200)}catch(e){console.error(e);aviso("No pude activar el Dashboard. Probá de nuevo con el link.")}}
      else aviso("Ese link de activación no es válido.")}
    d.doc("config/agenda").onSnapshot(s=>{const x=s.exists?s.data():null;if(!listo&&x&&x.activo===true){listo=true;montar()}},()=>{})}).catch(()=>{})},500);
})();
