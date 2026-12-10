/* ===== Agenda: el panel de Lenny para ver todo de un vistazo (fechas, pendientes y Google Calendar).
   Solo se prende en la plancha de Lenny. Ojo: este código es público; acá no va ningún dato personal.
   Todo lo suyo se lee en el momento de su repo privado, con el mismo db de la web:
     agenda/<id>.json   una fecha: {t, d:"AAAA-MM-DD", h:"HH:MM" o "", hecho:ms|null, creado}
     config/agenda.json {listas:[ids de tareas/ que se ven en la agenda], gcid:"client id de Google"}
   Los pendientes son listas comunes (tareas/): se tachan, quedan en el diario, se ven en el celu.
   ?agenda#muestra la abre con datos de mentira, en memoria, para probar sin tocar nada. ===== */
(function(){
"use strict";
const qs=new URLSearchParams(location.search);
const PRUEBA=qs.has("agenda")&&!!window.__muestra;
if(window.__invitado||window.__guionInv||window.__lado)return;
if(window.__demo&&!PRUEBA)return;
const LSg=k=>{try{return localStorage.getItem(k)}catch(_){return null}},LSs=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}},LSd=k=>{try{localStorage.removeItem(k)}catch(_){}};
const esLenny=()=>LSg("plancha_modo")!=="nube"&&LSg("gh_repo")==="banco-de-ideas-datos";
if(!PRUEBA&&LSg("plancha_modo")==="nube")return;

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
function leerFecha(s){s=String(s||"").replace(/\s+/g," ").trim().replace(/^(?:[-–•*]|\[ ?\])\s*/,"");if(!s)return null;const hoy=new Date();let d=null,resto=s,m;
  if((m=/^(hoy|mañana|manana|pasado mañana|pasado manana)\b[\s,:-]*/i.exec(resto))){const w=m[1].toLowerCase();d=sumar(hoyK(),w.startsWith("pasado")?2:w==="hoy"?0:1);resto=resto.slice(m[0].length)}
  else if((m=/^(?:(?:lun|mar|mi[eé]|jue|vie|s[aá]b|dom)[a-záéíóú]*\.?,?\s+)?(\d{1,2})\s*[\/.-]\s*(\d{1,2})(?:\s*[\/.-]\s*(\d{2,4}))?\b[\s,]*/i.exec(resto))){
    const dd=+m[1],mm=+m[2];let yy=m[3]?+m[3]:hoy.getFullYear();if(yy<100)yy+=2000;if(mm<1||mm>12||dd<1||dd>31)return null;
    let f=new Date(yy,mm-1,dd);if(f.getMonth()!==mm-1)return null;
    if(!m[3]&&entre(hoyK(),claveDe(f))<-60)f=new Date(yy+1,mm-1,dd); /* «10/1» en diciembre es el año que viene */
    d=claveDe(f);resto=resto.slice(m[0].length)}
  if(!d)return null;let h="";
  if((m=/^(?:a las\s*)?(\d{1,2})(?:[:.](\d{2})\s*(?:hs?|hrs?\.?)?|\s*(?:hs?|hrs?)\.?)(?=\s|$|[,:-])[\s,:-]*/i.exec(resto))){const H=+m[1],M=m[2]?+m[2]:0;if(H<24&&M<60){h=p2(H)+":"+p2(M);resto=resto.slice(m[0].length)}}
  resto=resto.replace(/^[-–—·:,\s]+/,"").trim();if(!resto)return null;return {d,h,t:resto}}

/* ---------- estado ---------- */
let db=null,fechas=[],conf={listas:[]},confCargada=false,gcalConf=null,modoCal=LSg("agenda_cal")||"AGENDA";
let eventos=[],gEstado="",gHora=0,gCargando=false,verPasadas=false,abierta=false,editando=null;
const tz=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Argentina/Buenos_Aires"}catch(_){return "America/Argentina/Buenos_Aires"}})();

/* ---------- estilos ---------- */
const est=mk("style");est.id="agenda-css";est.textContent=`
#agenda{position:fixed;inset:0;z-index:9;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;color:var(--ink);
  padding:calc(env(safe-area-inset-top,0px) + 78px) clamp(14px,3vw,44px) 70px;background-color:var(--mat);
  background-image:linear-gradient(45deg,transparent calc(50% - .5px),var(--mat-diag) calc(50% - .5px),var(--mat-diag) calc(50% + .5px),transparent calc(50% + .5px)),linear-gradient(-45deg,transparent calc(50% - .5px),var(--mat-diag) calc(50% - .5px),var(--mat-diag) calc(50% + .5px),transparent calc(50% + .5px)),linear-gradient(var(--mat-major) 1.5px,transparent 1.5px),linear-gradient(90deg,var(--mat-major) 1.5px,transparent 1.5px),linear-gradient(var(--mat-minor) 1px,transparent 1px),linear-gradient(90deg,var(--mat-minor) 1px,transparent 1px),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .1 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  background-size:400px 400px,400px 400px,100px 100px,100px 100px,20px 20px,20px 20px,180px 180px;background-attachment:local}
#agenda[hidden]{display:none}
body.en-agenda .barra>:not(.grupo):not(.mas-menu){display:none!important}
body.en-agenda #vp-main,body.en-agenda #lista-plana,body.en-agenda #zoom-main,body.en-agenda .lateral,body.en-agenda .composer,body.en-agenda .gcal-p{visibility:hidden!important}
.ag-cab{max-width:1500px;margin:0 auto 22px;color:var(--paper)}
.ag-cab h1{margin:0;font:800 clamp(30px,4vw,46px)/1.02 var(--hand);letter-spacing:-.01em}
.ag-cab p{margin:6px 0 0;font:500 15px var(--ui);color:rgba(255,253,246,.78)}
.ag-grilla{max-width:1500px;margin:0 auto;display:grid;grid-template-columns:minmax(300px,1fr) minmax(280px,.95fr) minmax(360px,1.25fr);gap:28px;align-items:start}
@media (max-width:1180px){.ag-grilla{grid-template-columns:1fr 1fr}.ag-c-cal{grid-column:1/-1}}
@media (max-width:720px){.ag-grilla{grid-template-columns:1fr;gap:22px}#agenda{padding-top:calc(env(safe-area-inset-top,0px) + 70px)}}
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
/* Calendario */
.ag-cal{padding:0;overflow:hidden;display:flex;flex-direction:column;height:min(760px,calc(100vh - 250px));min-height:460px}
.ag-cal iframe{flex:1;border:0;width:100%;background:#fff}
.ag-cal .ag-vacio{margin:18px}
`;
document.head.append(est);

/* ---------- la vista ---------- */
const raiz=mk("section");raiz.id="agenda";raiz.hidden=true;raiz.setAttribute("aria-label","Agenda");
const cab=mk("div","ag-cab"),h1=mk("h1"),sub=mk("p");cab.append(h1,sub);
const grilla=mk("div","ag-grilla");
const cViene=mk("section","ag-c-viene"),cPend=mk("section","ag-c-pend"),cCal=mk("section","ag-c-cal");grilla.append(cViene,cPend,cCal);
raiz.append(cab,grilla);
let tab=null;

function pintarCab(){const d=new Date();h1.textContent=DIAS_L[d.getDay()]+" "+d.getDate()+" de "+MESES[d.getMonth()];
  const fin=new Date(d.getFullYear(),11,31),n=Math.round((new Date(fin.getFullYear(),fin.getMonth(),fin.getDate())-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);
  const pend=pendientesHoy();
  sub.textContent=[pend?pend+(pend===1?" cosa para hoy":" cosas para hoy"):"Nada anotado para hoy",n>0&&n<=31?(n===1?"Mañana termina el año":"Faltan "+n+" días para fin de año"):""].filter(Boolean).join(" · ")}
const pendientesHoy=()=>fechas.filter(f=>!f.hecho&&f.d===hoyK()).length+eventos.filter(e=>e.d===hoyK()).length;

/* ---------- Se viene: fechas propias + eventos de Google, por día ---------- */
function pintarViene(){const foco=document.activeElement&&cViene.contains(document.activeElement)?document.activeElement:null;
  if(foco&&foco.isContentEditable)return; /* está cambiando una fecha: no se la piso */
  const previo=foco&&foco.classList.contains("ag-nueva")?{v:foco.value,a:foco.selectionStart,b:foco.selectionEnd}:null;
  cViene.replaceChildren();const t=mk("div","ag-tit");t.append(mk("h2",null,"Se viene"));
  if(conf.gcid&&gTok())t.append(btn("ag-chip",gCargando?"Actualizando…":"↻ Google",()=>traerEventos(true),"Volver a traer los eventos de Google Calendar"));
  cViene.append(t);const hoja=mk("div","ag-hoja");cViene.append(hoja);
  const hoy=hoyK(),HASTA=sumar(hoy,21);
  const items=[...fechas.filter(f=>!f.hecho&&f.d>=hoy).map(f=>({k:"f",d:f.d,h:f.h||"",f})),...eventos.filter(e=>e.d>=hoy&&e.d<=HASTA).map(e=>({k:"e",d:e.d,h:e.h||"",e}))];
  items.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:(a.h||"")<(b.h||"")?-1:(a.h||"")>(b.h||"")?1:a.k===b.k?0:a.k==="f"?-1:1);
  if(!items.length)hoja.append(mk("p","ag-vacio",confCargada?"No hay nada anotado para las próximas semanas. Sumá una fecha acá abajo.":"Cargando…"));
  let dia=null,caja=null;
  for(const it of items){if(it.d!==dia){dia=it.d;caja=mk("div","ag-dia"+(it.d===hoy?" hoy":""));const c=mk("div","ag-dia-cab");const n=entre(hoy,it.d);c.append(mk("b",null,n<=1?cuando(it.d):corta(it.d)),mk("span",null,n<=1?corta(it.d):cuando(it.d)));caja.append(c);hoja.append(caja)}
    caja.append(it.k==="f"?filaFecha(it.f):filaEvento(it.e))}
  /* sumar fechas */
  const nu=mk("input","ag-nueva");nu.type="text";nu.placeholder="+ fecha (ej.: 15/12 18:00 Cierra el JIIFF)";nu.setAttribute("aria-label","Sumar una fecha");nu.enterKeyHint="done";
  nu.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();const v=nu.value.trim();if(!v)return;const f=leerFecha(v);if(!f){aviso("Poné la fecha al principio, tipo «15/12 18:00 Cierra el JIIFF» o «mañana 10hs llamar».");return}nu.value="";sumarFechas([f])}};
  nu.addEventListener("paste",e=>{const tx=(e.clipboardData&&e.clipboardData.getData("text/plain"))||"";const ls=tx.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(ls.length<2||nu.value.trim())return;e.preventDefault();e.stopPropagation();
    const ok=[],mal=[];for(const l of ls){const f=leerFecha(l.replace(/^[-•*]\s*/,""));if(f)ok.push(f);else mal.push(l)}if(ok.length)sumarFechas(ok);
    if(mal.length){nu.value=mal.join(" / ");aviso(ok.length?`Sumé ${ok.length}. ${mal.length===1?"Una no la entendí":mal.length+" no las entendí"}: quedó acá para que la corrijas.`:"No entendí las fechas. Ponelas al principio de cada renglón.")}else aviso(ok.length===1?"Sumé 1 fecha.":`Sumé ${ok.length} fechas.`)});
  hoja.append(nu);
  /* pie: Google y lo que ya pasó */
  const pie=mk("div","ag-pie");
  const viejas=fechas.filter(f=>f.hecho||f.d<hoy).sort((a,b)=>a.d<b.d?1:-1);
  if(viejas.length)pie.append(btn("ag-link",(verPasadas?"Ocultar":"Ver")+" las que pasaron o tachaste ("+viejas.length+")",()=>{verPasadas=!verPasadas;pintarViene()}));
  if(conf.gcid&&gTok()&&gHora)pie.append(mk("span",null,"Google: "+new Date(gHora).toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit",hour12:false})));
  if(gEstado)pie.append(mk("span",null,gEstado));
  if(pie.children.length)hoja.append(pie);
  if(verPasadas&&viejas.length){const pz=mk("div","ag-pasadas");for(const f of viejas.slice(0,60)){const r=filaFecha(f);r.querySelector(".ag-hora").textContent=corta(f.d).replace(/^\S+ /,"");pz.append(r)}hoja.append(pz)}
  hoja.append(cajaGoogle());
  if(previo){nu.value=previo.v;nu.focus();try{nu.setSelectionRange(previo.a,previo.b)}catch(_){}}}
function filaFecha(f){const r=mk("div","ag-it fecha"+(f.hecho?" hecha":""));r.append(mk("span","ag-hora",f.h||""),mk("span","ag-punto"));
  const tx=mk("div","ag-txt",f.t||"");tx.title="Tocá para cambiarla";tx.tabIndex=0;
  tx.onclick=()=>{if(tx.isContentEditable)return;editando=f.id;tx.contentEditable="true";tx.textContent=(f.d?corta(f.d).replace(/^\S+ /,""):"")+(f.h?" "+f.h:"")+" "+(f.t||"");tx.focus();const s=getSelection(),rg=document.createRange();rg.selectNodeContents(tx);rg.collapse(false);s.removeAllRanges();s.addRange(rg)};
  tx.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"&&tx.isContentEditable){e.preventDefault();tx.blur()}else if(e.key==="Escape"&&tx.isContentEditable){editando=null;tx.contentEditable="false";pintarViene()}else if(e.key==="Enter")tx.click()};
  tx.onblur=()=>{if(!tx.isContentEditable)return;tx.contentEditable="false";editando=null;const v=tx.textContent.trim();if(!v){pintarViene();return}
    const n=leerFecha(v)||{d:f.d,h:f.h,t:v};if(n.d!==f.d||n.h!==(f.h||"")||n.t!==f.t)guardarFecha(f.id,{d:n.d,h:n.h,t:n.t});else pintarViene()};
  const acc=mk("div","ag-acc");
  acc.append(btn(null,f.hecho?"↺":"✓",()=>guardarFecha(f.id,{hecho:f.hecho?null:Date.now()}),f.hecho?"Destachar":"Tachar (ya está)"));
  const x=btn(null,"×",()=>{if(!x.classList.contains("sure")){x.classList.add("sure");x.textContent="¿?";x.title="Tocá de nuevo para borrarla";clearTimeout(x._t);x._t=setTimeout(()=>{x.classList.remove("sure");x.textContent="×"},3000);return}borrarFecha(f.id)},"Borrar la fecha");
  acc.append(x);r.append(tx,acc);return r}
function filaEvento(e){const r=mk("div","ag-it evento");const pt=mk("span","ag-punto");if(e.c)pt.style.setProperty("--c",e.c);r.append(mk("span","ag-hora",e.h||""),pt);
  const tx=mk("div","ag-txt");if(e.url){const a=mk("a",null,e.t||"(sin título)");a.href=e.url;a.target="_blank";a.rel="noopener noreferrer";a.title="Abrir en Google Calendar";tx.append(a)}else tx.append(e.t||"(sin título)");
  const ex=[e.hasta?"hasta el "+corta(e.hasta):"",e.cal||""].filter(Boolean).join(" · ");if(ex)tx.append(mk("small",null,ex));r.append(tx,mk("span"));return r}

/* ---------- datos: fechas ---------- */
function sumarFechas(lista){if(!db)return;const col=db.collection("agenda");for(const f of lista)col.add({t:f.t,d:f.d,h:f.h||"",hecho:null,creado:Date.now()}).catch(()=>aviso("No se pudo guardar la fecha. Revisá la conexión."))}
function guardarFecha(id,cambios){if(!db)return;const f=fechas.find(x=>x.id===id);if(!f)return;const o={t:f.t||"",d:f.d,h:f.h||"",hecho:f.hecho||null,creado:f.creado||Date.now(),...cambios};
  db.collection("agenda").doc(id).set(o).catch(()=>aviso("No se pudo guardar. Revisá la conexión."))}
function borrarFecha(id){if(!db)return;db.collection("agenda").doc(id).delete().catch(()=>aviso("No se pudo borrar."))}
function guardarConf(){if(!db)return;const o={listas:(conf.listas||[]).filter(Boolean)};if(conf.gcid)o.gcid=conf.gcid;db.doc("config/agenda").set(o).catch(()=>aviso("No se pudo guardar la agenda. Revisá la conexión."))}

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
async function traerEventos(forzar){if(!conf.gcid&&!PRUEBA)return;if(gCargando)return;if(!forzar&&gHora&&Date.now()-gHora<5*60e3)return;if(!gTok()){pintarViene();return}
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
    if(!w){w=mk("div","ag-una");w.dataset.id=id;c=mk("div","tareas en-hoja");w.append(c,btn("ag-sacar","Quitar de la agenda",()=>{conf.listas=conf.listas.filter(x=>x!==id);guardarConf();pintarPend();aviso("La saqué de la agenda. La lista sigue existiendo donde estaba.")},"Sacarla de la agenda (no se borra)"))}
    else c=w.querySelector(".tareas");
    try{if(foco===id){const a=document.activeElement,sel=a&&c.contains(a)?(a.classList.contains("tr-tit")?".tr-tit":".tr-nueva"):".tr-nueva";armarLista(c,L,"hoja");const n=c.querySelector(sel);if(n){n.focus({preventScroll:true});actP=n}}
      else if(!tecleaEn(c)&&c._f!==firmaLista(L,"hoja"))armarLista(c,L,"hoja")}catch(e){console.error(e)}
    caja.append(w)}
  if(!ids.length&&!formLista){const h=mk("div","ag-hoja");h.append(mk("p","ag-vacio","Juntá acá las listas que querés tener a mano: armá una nueva o traé una que ya tengas en la plancha o adentro de un post-it. Son las mismas listas: lo que tachás acá se tacha allá y queda en el diario."));caja.append(h)}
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
function urlCal(){const c=gcalConf;if(!c)return null;try{if(c.emb){const x=new URL(c.emb);x.searchParams.set("mode",modoCal);if(!x.searchParams.get("hl"))x.searchParams.set("hl","es");if(!x.searchParams.get("ctz"))x.searchParams.set("ctz",tz);return x.href}
  if(c.src)return `https://calendar.google.com/calendar/embed?src=${encodeURIComponent(c.src)}&ctz=${encodeURIComponent(tz)}&mode=${modoCal}&wkst=2&hl=es&showTitle=0&showPrint=0&showCalendars=0&showTz=0`}catch(_){}return null}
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

/* ---------- entrar y salir ---------- */
function pintarTodo(){if(!abierta)return;pintarCab();pintarViene();pintarPend();pintarCal()}
function entrar(){if(abierta)return;
  try{if(document.body.classList.contains("en-guion")&&window.ocultarGuion)window.ocultarGuion()}catch(_){}
  try{if(typeof abierto!=="undefined"&&abierto)cerrar()}catch(_){}
  try{if(typeof enDiario!=="undefined"&&enDiario)salirDiario()}catch(_){}
  try{const ti=document.getElementById("tiempo");if(ti&&!ti.hidden)ti.hidden=true}catch(_){}
  for(const id of ["panel-menu","mas-menu","panel-cal","panel-mezcla","panel-cats"]){const n=document.getElementById(id);if(n)n.hidden=true}
  abierta=true;document.body.classList.add("en-agenda");raiz.hidden=false;
  document.querySelectorAll(".barra .grupo .tab[role=tab]").forEach(b=>b.setAttribute("aria-selected",String(b===tab)));
  LSs("pestana","agenda");pintarTodo();
  /* el toque en la pestaña sirve para renovar el permiso de Google sin otro clic */
  if(conf.gcid&&!gTok()&&LSg("agenda_gok"))conectarGoogle(true);else traerEventos(false)}
function salir(){if(!abierta)return;abierta=false;document.body.classList.remove("en-agenda");raiz.hidden=true;if(tab)tab.setAttribute("aria-selected","false");if(LSg("pestana")==="agenda")LSs("pestana","")}
window.__agenda={entrar,salir,leerFecha};

/* ---------- datos de mentira para ?agenda#muestra ---------- */
function eventosPrueba(){const k=n=>sumar(hoyK(),n);return [
  {d:k(0),h:"11:00",t:"Reunión de preproducción",c:"#4f8fd6",cal:""},{d:k(0),h:"19:30",t:"Cena con amigos",c:"#3fae8c",cal:"Personal"},
  {d:k(1),h:"",t:"Entrega de equipos",c:"#e8890c",cal:"Rental"},{d:k(3),h:"09:00",t:"Rodaje día 1",c:"#d64545",cal:"",hasta:k(4)},
  {d:k(6),h:"16:00",t:"Turno médico",c:"#4f8fd6",cal:""},{d:k(12),h:"",t:"Feriado",c:"#8a4fbf",cal:"Feriados"}]}
function fechasPrueba(){const k=n=>sumar(hoyK(),n);return [
  {t:"Cierra la convocatoria del laboratorio",d:k(5),h:"18:00"},{t:"Mandar el guion corregido",d:k(2),h:""},{t:"Cumpleaños de una amiga",d:k(9),h:""},
  {t:"Pagar el alquiler",d:k(0),h:""},{t:"Cierra el concurso de desarrollo",d:k(13),h:"14:00"},{t:"Algo que ya pasó",d:k(-3),h:""}]}

/* ---------- arranque: espera al db de la web ---------- */
async function arrancar(){
  try{db=await window.claude.use("db")}catch(_){db=null}
  if(!db)return;
  if(PRUEBA){/* en la muestra todo es en memoria */
    try{for(const f of fechasPrueba())await db.collection("agenda").add({...f,hecho:null,creado:Date.now()})}catch(e){console.error(e)}}
  db.collection("agenda").onSnapshot(s=>{fechas=s.docs.map(d=>({id:d.id,...d.data()})).filter(f=>f&&typeof f.d==="string");confCargada=true;if(abierta){pintarCab();pintarViene()}},()=>{});
  db.doc("config/agenda").onSnapshot(s=>{const d=s.exists?s.data():null;conf={listas:Array.isArray(d&&d.listas)?d.listas.slice():[],gcid:(d&&d.gcid)||""};confCargada=true;
    if(conf.gcid&&!PRUEBA)cargarGsi().catch(()=>{});if(abierta){pintarViene();pintarPend();traerEventos(false)}},()=>{});
  db.doc("config/gcal").onSnapshot(s=>{gcalConf=s.exists?s.data():null;if(abierta)pintarCal()},()=>{});
  db.collection("tareas").onSnapshot(()=>{if(abierta)setTimeout(pintarPend,0)},()=>{});
  if(PRUEBA){setTimeout(()=>{const ls=misListas();if(ls.length&&!(conf.listas||[]).length){conf.listas=ls.slice(0,2).map(l=>l.id);guardarConf()}if(gTok())traerEventos(true)},600)}
  setInterval(()=>{if(abierta&&!document.hidden){pintarCab();traerEventos(false);if(!editando&&!(document.activeElement&&cViene.contains(document.activeElement)))pintarViene()}},5*60e3);
}
function montar(){if(tab)return;
  const g=document.querySelector(".barra .grupo[role=tablist]"),mas=document.getElementById("tab-mas");if(!g)return;
  tab=mk("button","tab");tab.id="tab-agenda";tab.type="button";tab.setAttribute("role","tab");tab.setAttribute("aria-selected","false");tab.textContent="Agenda";tab.title="Tu agenda: fechas, pendientes y calendario";tab.onclick=entrar;
  if(mas)g.insertBefore(tab,mas);else g.append(tab);
  /* cualquier otra pestaña (o la flechita de «Más») te saca de la agenda */
  g.addEventListener("click",e=>{const b=e.target.closest(".tab");if(b&&b!==tab&&b.id!=="tab-mas")salir()},true);
  const mm=document.getElementById("mas-menu");if(mm)mm.addEventListener("click",e=>{if(e.target.closest("button"))salir()},true);
  document.body.append(raiz);
  /* la web repinta sus listas con pintarTareas(id) después de cada cambio: que la agenda también (y deje el cursor donde estaba) */
  try{const orig=window.pintarTareas;if(typeof orig==="function"&&!orig.__agenda){const w=function(foco){const r=orig.apply(this,arguments);try{if(abierta)pintarPend(foco)}catch(e){console.error(e)}return r};w.__agenda=true;window.pintarTareas=w}}catch(e){console.error(e)}
  arrancar();
  if(PRUEBA||LSg("pestana")==="agenda")setTimeout(entrar,PRUEBA?900:300)}
/* espera a que la web se conecte; recién ahí se sabe de quién es la plancha */
let n=0;const t=setInterval(()=>{n++;if(n>120){clearInterval(t);return}
  if(PRUEBA){if(document.querySelector(".barra .grupo[role=tablist]")){clearInterval(t);montar()}return}
  if(typeof dbRef==="undefined"||!dbRef)return;clearInterval(t);if(esLenny())montar()},500);
})();
