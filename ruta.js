/* ===== Hoja de ruta: el año a grandes rasgos, dibujado como un mapa de subte. Cada proyecto es una línea, cada cosa importante es una parada en su mes.
   La usa agenda.js (es una vista más del Dashboard, con su propia pestaña) y solo aparece si la plancha tiene config/ruta.json. Este código es público: nada personal acá.
     config/ruta.json {anio, frase, lista:"id de tareas/ con lo que querés del año" (opcional), lineas:[{id,n:nombre,c:"#color"}],
                       paradas:[{id, l:línea, m:mes 1–12 | 13 = después de este año | 0 = sin fecha, h:mes hasta el que dura (opcional), d:día (opcional), t:texto, x:detalle (opcional), e:"firme"|"definir"|"hecho"}]}
   Todo se cambia desde la web: tocar una parada la abre, arrastrarla la cambia de mes o de línea, tocar un lugar vacío de una línea suma una. */
window.__ruta=function(X){
"use strict";
const {mk,btn,nid,aviso,MESES,guardar,lista,volver}=X;
const CORTOS=MESES.map(m=>m.slice(0,3)),May=s=>s[0].toUpperCase()+s.slice(1);
const COLORES=["#b5382a","#b86200","#2f7d4f","#c4327a","#2563ab","#6b46a8","#0f7f86","#5b4a3a"];
const NOM_E={firme:"Firme",definir:"Por definir",hecho:"Ya está"};
let R=null,celu=false,visible=false,entro=false,arr=null,modal=null;

const est=mk("style");est.id="ruta-css";est.textContent=`
#ag-ruta{position:absolute;inset:0;overflow:auto;overscroll-behavior:contain;padding:78px max(14px,min(44px,3vw)) 60px;display:none;background-color:var(--mat);
 background-image:linear-gradient(45deg,transparent calc(50% - .5px),var(--mat-diag) calc(50% - .5px),var(--mat-diag) calc(50% + .5px),transparent calc(50% + .5px)),linear-gradient(-45deg,transparent calc(50% - .5px),var(--mat-diag) calc(50% - .5px),var(--mat-diag) calc(50% + .5px),transparent calc(50% + .5px)),linear-gradient(var(--mat-major) 1.5px,transparent 1.5px),linear-gradient(90deg,var(--mat-major) 1.5px,transparent 1.5px),linear-gradient(var(--mat-minor) 1px,transparent 1px),linear-gradient(90deg,var(--mat-minor) 1px,transparent 1px);
 background-size:200px 200px,200px 200px,100px 100px,100px 100px,20px 20px,20px 20px}
#agenda.ag-en-ruta #ag-ruta{display:block}
#agenda.ag-en-ruta>#ag-vp,#agenda.ag-en-ruta>#ag-zoom,#agenda.ag-en-ruta>.volver-centro{display:none!important}
#agenda.ag-celu #ag-ruta{padding:calc(env(safe-area-inset-top,0px) + 16px) 14px 28px}
.ru-todo{max-width:1760px;margin:0 auto}
.ru-cab{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px 28px;color:var(--paper);margin:0 0 18px}
.ru-cab>div:first-child{flex:1 1 420px;min-width:0}
.ru-cab h1{margin:0;font:800 clamp(30px,4vw,46px)/1.02 var(--hand);letter-spacing:-.01em}
.ru-frase{margin:6px 0 0;font:500 16px/1.4 var(--ui);color:rgba(255,253,246,.85);max-width:64ch;cursor:text;border-radius:3px}
.ru-frase[contenteditable="true"]{outline:0;background:rgba(255,253,246,.14)}
.ru-ref{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;font:500 13px var(--ui);color:rgba(255,253,246,.9)}
.ru-ref span{display:inline-flex;align-items:center;gap:7px}
.ru-ref .ru-pto{position:relative;margin:0;--c:#5b4a3a}
.ru-hoja{background:var(--paper);border-radius:4px;box-shadow:0 1px 1px rgba(0,0,0,.12),0 12px 18px -10px rgba(20,10,0,.55)}
.ru-mapa{overflow-x:auto;overflow-y:hidden}
.ru-lienzo{position:relative}
.ru-meses{position:relative;height:42px;border-bottom:1px solid rgba(43,37,32,.16)}
.ru-meses span{position:absolute;top:0;line-height:42px;font:700 15px/42px var(--hand);color:var(--ink);padding-left:8px;white-space:nowrap}
.ru-meses span.ya{color:var(--soft);font-weight:500}
.ru-rayas i{position:absolute;top:42px;bottom:0;width:0;border-left:1px solid rgba(43,37,32,.09)}
.ru-rayas i.fin{border-left:1.5px solid rgba(43,37,32,.3)}
.ru-hoy{position:absolute;top:30px;bottom:0;width:0;border-left:2px dashed var(--danger);z-index:1;pointer-events:none}
.ru-linea{position:relative;border-top:1px solid rgba(43,37,32,.07)}
.ru-linea:first-of-type{border-top:0}
.ru-linea.cae{background:rgba(43,37,32,.05)}
.ru-nom{position:absolute;left:14px;top:14px;border:0;border-radius:999px;background:var(--c);color:#fff;font:700 14px/1.15 var(--hand);padding:7px 12px;cursor:pointer;text-align:left;z-index:3}
.ru-nom:hover{filter:brightness(1.1)}
.ru-via{position:absolute;top:26px;height:8px;border-radius:4px;background:var(--c);transform-origin:0 50%}
.ru-via.sigue{border-radius:4px 0 0 4px}
.ru-via.sigue::after{content:"";position:absolute;right:-11px;top:-5px;border:9px solid transparent;border-right:0;border-left:12px solid var(--c)}
.ru-via.nada{height:0;top:29px;background:none;border-top:2px dashed var(--c);opacity:.45;border-radius:0}
.ru-tramo{position:absolute;top:29px;height:2px;background:var(--paper);pointer-events:none}
.ru-tramo.definir{background:repeating-linear-gradient(to right,var(--paper) 0 6px,transparent 6px 11px)}
.ru-tope{position:absolute;top:22px;width:4px;height:16px;border-radius:2px;background:var(--c);margin-left:-4px;pointer-events:none}
.ru-palo{position:absolute;top:34px;width:2px;margin-left:-1px;background:var(--c);opacity:.5;pointer-events:none}
.ru-pto{position:absolute;box-sizing:border-box;width:18px;height:18px;border-radius:50%;background:var(--paper);border:4px solid var(--c);flex:none}
.ru-pto.definir{border:2.5px dashed var(--c)}
.ru-pto.hecho{background:var(--c)}
.ru-pto.hecho::after{content:"";position:absolute;left:3px;top:0;width:3px;height:6px;border:solid var(--paper);border-width:0 2px 2px 0;transform:rotate(45deg)}
.ru-par{position:absolute;border:0;background:none;padding:0 0 8px 10px;margin:0;text-align:left;color:var(--ink);cursor:pointer;font:600 13.5px/1.28 var(--ui);overflow-wrap:break-word;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.ru-par .ru-pto{left:-9px;z-index:2}
.ru-par:hover b,.ru-suelta:hover b,.ru-fila:hover b{text-decoration:underline;text-underline-offset:2px}
.ru-par b,.ru-suelta b,.ru-fila b{font-weight:600}
.ru-par small,.ru-fila small,.ru-suelta small{display:block;font:500 12px/1.35 var(--ui);color:var(--soft)}
.ru-par em,.ru-fila em{font:600 11.5px/1.35 var(--mono);font-style:normal;color:var(--c);display:block}
.definir>b,.definir>span>b{color:var(--muted);font-weight:500}
.hecho>b,.hecho>span>b{text-decoration:line-through;color:var(--soft)}
.ru-par.moviendo{opacity:.35}
.ru-fant{position:fixed;z-index:60;pointer-events:none;max-width:200px;background:var(--paper);border-radius:6px;padding:7px 11px;font:600 13.5px/1.28 var(--ui);box-shadow:0 10px 24px rgba(0,0,0,.35);border-left:5px solid var(--c)}
.ru-mas{position:absolute;top:21px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:var(--c);color:#fff;font:700 14px/17px var(--ui);text-align:center;pointer-events:none;opacity:.75}
.ru-aire{position:absolute;top:8px;height:40px;cursor:copy}
.ru-abajo{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:28px;align-items:start}
.ru-abajo.una{grid-template-columns:1fr}
.ru-abajo h2{margin:0 0 10px;font:800 22px var(--hand);color:var(--paper)}
.ru-sin{padding:8px 16px;min-height:52px}
.ru-sin.cae{background:#fff3c4}
.ru-suelta{display:grid;grid-template-columns:18px 1fr auto;gap:0 10px;align-items:start;width:100%;border:0;border-top:1px solid rgba(43,37,32,.07);background:none;padding:9px 0;text-align:left;color:var(--ink);font:600 14.5px/1.35 var(--ui);cursor:pointer;user-select:none;-webkit-user-select:none}
.ru-suelta:first-child{border-top:0}
.ru-suelta .ru-pto{position:relative;margin-top:1px}
.ru-suelta i{font:600 12px/20px var(--ui);color:var(--c);white-space:nowrap}
.ru-quiero{padding:16px 18px 18px;font:700 19px/1.42 var(--hand)}
.ru-quiero span{color:var(--c)}
.ru-quiero s{color:var(--soft)}
.ru-vacio{margin:8px 0;font:500 14px/1.45 var(--ui);color:var(--soft)}
/* celu: el mismo mapa, de arriba para abajo */
.ru-vert{position:relative;padding:4px 14px 14px 0}
.ru-vert .ru-vvia{position:absolute;width:6px;margin-left:-3px;border-radius:3px;background:var(--c)}
.ru-vert .ru-vvia.sigue{border-radius:3px 3px 0 0}
.ru-vert .ru-vvia.sigue::after{content:"";position:absolute;bottom:-9px;left:-4px;border:7px solid transparent;border-bottom:0;border-top:9px solid var(--c)}
.ru-vmes{position:relative;padding:16px 0 4px;font:800 19px var(--hand)}
.ru-vmes.ya{color:var(--soft)}
.ru-fila{position:relative;display:block;width:100%;border:0;background:none;text-align:left;color:var(--ink);padding:7px 0;font:600 14.5px/1.32 var(--ui);cursor:pointer}
.ru-fila .ru-pto{top:8px;margin-left:-9px;z-index:2}
.ru-fila .ru-hilo{position:absolute;top:16px;height:2px;background:var(--c);opacity:.35}
.ru-fila em{display:inline}
.ru-nombres{display:flex;flex-wrap:wrap;gap:6px;padding:14px 14px 6px}
.ru-nombres .ru-nom{position:static;font-size:13px;padding:6px 10px}
/* la ficha para cambiar una parada o una línea */
.ru-velo{position:fixed;inset:0;z-index:70;background:rgba(20,14,10,.5);display:flex;align-items:center;justify-content:center;padding:16px}
.ru-ficha{width:min(440px,100%);max-height:100%;overflow:auto;background:var(--paper);border-radius:10px;border-top:8px solid var(--c);padding:16px 18px 16px;display:grid;gap:12px;font:500 14px var(--ui);color:var(--ink);box-shadow:0 24px 60px rgba(0,0,0,.4)}
.ru-ficha:focus{outline:0}
.ru-ficha label,.ru-ficha .ru-campo{display:grid;gap:5px;font:600 12px var(--ui);color:var(--soft);min-width:0}
.ru-ficha input,.ru-ficha textarea,.ru-ficha select{width:100%;border:1px solid rgba(43,37,32,.22);border-radius:8px;padding:9px 10px;font:500 16px/1.35 var(--ui);background:#fff;color:var(--ink);resize:none;min-width:0}
.ru-ficha textarea{font:700 18px/1.25 var(--hand)}
.ru-tres{display:grid;grid-template-columns:1.5fr .8fr 1.5fr;gap:10px}
.ru-ops{display:flex;flex-wrap:wrap;gap:6px}
.ru-ops button{border:0;border-radius:999px;background:rgba(43,37,32,.07);color:var(--ink);font:600 13px var(--ui);padding:8px 12px;cursor:pointer}
.ru-ops button[aria-pressed="true"]{background:var(--b,var(--ink));color:#fff}
.ru-ops .ru-color{width:32px;height:32px;padding:0;background:var(--b)}
.ru-ops .ru-color[aria-pressed="true"]{box-shadow:0 0 0 2px var(--paper),0 0 0 4px var(--b)}
.ru-pie{display:flex;gap:8px;align-items:center;margin-top:2px}.ru-pie .ag-link{margin-right:auto;color:var(--danger)}
@media (max-width:900px){.ru-abajo{grid-template-columns:1fr}}
@media (prefers-reduced-motion:no-preference){
 .ru-entra .ru-via{animation:ru-via .9s cubic-bezier(.3,.7,.2,1) backwards;animation-delay:calc(var(--i)*70ms)}
 .ru-entra .ru-par,.ru-entra .ru-tramo,.ru-entra .ru-tope,.ru-entra .ru-palo{animation:ru-ap .35s ease-out backwards;animation-delay:calc(var(--i)*70ms + 480ms)}
}
@keyframes ru-via{from{transform:scaleX(0)}}
@keyframes ru-ap{from{opacity:0}}
`;
document.head.append(est);

const el=mk("div");el.id="ag-ruta";el.setAttribute("aria-label","Hoja de ruta");
const lineas=()=>(R&&Array.isArray(R.lineas)?R.lineas:[]).filter(l=>l&&l.id);
const paradas=()=>(R&&Array.isArray(R.paradas)?R.paradas:[]).filter(p=>p&&p.id&&p.t);
const lin=id=>lineas().find(l=>l.id===id)||lineas()[0]||{id:"",n:"",c:COLORES[7]};
const color=l=>/^#[0-9a-f]{6}$/i.test(l&&l.c||"")?l.c:COLORES[7];
const anio=()=>+(R&&R.anio)||new Date().getFullYear();
const mesN=v=>{v=Math.round(+v||0);return v<0?0:v>13?13:v};
const dura=p=>{const m=mesN(p.m),h=mesN(p.h);return m>0&&m<13&&h>m?Math.min(h,13):m};
const diasMes=m=>new Date(anio(),m,0).getDate();
const estado=p=>NOM_E[p.e]?p.e:"definir";
const orden=(a,b)=>mesN(a.m)-mesN(b.m)||(+a.d||0)-(+b.d||0);
/* qué dice la fecha: «11/1», «hasta agosto» */
function cuandoTx(p,largo){const m=mesN(p.m),h=dura(p);const a=m>0&&m<13&&+p.d?+p.d+"/"+m:"";const b=h>m?(h===13?"y sigue":"hasta "+(largo?MESES[h-1]:CORTOS[h-1])):"";return [a,b].filter(Boolean).join(" · ")}
function cambiar(fn){if(!R)return;const n={...R,lineas:lineas().map(l=>({...l})),paradas:paradas().map(p=>({...p}))};fn(n);R=n;guardar(n);pintar()}
const mesHoy=()=>{const d=new Date(),y=d.getFullYear();return y<anio()?0:y>anio()?13:d.getMonth()+1};
function subt(){const d=new Date(),y=anio();if(d.getFullYear()!==y-1)return "";const n=Math.round((new Date(y,0,1)-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return n>31?"":n===1?"Arranca mañana.":"Arranca en "+n+" días."}

function cabecera(){const c=mk("header","ru-cab"),a=mk("div");
  if(celu){const v=btn("ag-chip","← Dashboard",volver);v.style.marginBottom="12px";a.append(v)}
  a.append(mk("h1",null,"Hoja de ruta "+anio()));
  const f=mk("p","ru-frase",R.frase||"Escribí acá la idea del año en una frase");f.tabIndex=0;f.title="Tocá para cambiarla";
  f.onclick=()=>{if(f.isContentEditable)return;f.contentEditable="true";if(!R.frase)f.textContent="";f.focus();const s=getSelection(),g=document.createRange();g.selectNodeContents(f);g.collapse(false);s.removeAllRanges();s.addRange(g)};
  f.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();if(f.isContentEditable)f.blur();else f.click()}else if(e.key==="Escape"&&f.isContentEditable){f.textContent=R.frase||"";f.blur()}};
  f.onblur=()=>{if(!f.isContentEditable)return;f.contentEditable="false";const v=f.textContent.replace(/\s+/g," ").trim();if(v!==(R.frase||""))cambiar(n=>{n.frase=v});else pintar()};
  a.append(f);const s=subt();if(s){const p=mk("p","ru-frase",s);p.style.cssText="cursor:auto;opacity:.75;font-size:14px;margin-top:4px";a.append(p)}
  const r=mk("div","ru-ref");for(const k of ["firme","definir","hecho"]){const x=mk("span");x.append(mk("i","ru-pto "+k),NOM_E[k]);r.append(x)}
  r.append(btn("ag-chip","+ Parada",()=>ficha({l:(lineas()[0]||{}).id,m:Math.min(12,Math.max(1,mesHoy())),e:"definir"},true)),btn("ag-chip","+ Línea",()=>fichaLinea(null)));
  c.append(a,r);return c}

/* ---------- compu: de izquierda a derecha ---------- */
const IZQ=168,DER=26;let CW=90,DW=130;
const xMes=m=>IZQ+(m-1)*CW;
const xPar=p=>{const m=mesN(p.m);if(m===13)return xMes(13)+18;return xMes(m)+(+p.d?(Math.min(+p.d,diasMes(m))-1)/diasMes(m)*(CW-12)+8:14)};
function horizontal(){const hoja=mk("div","ru-hoja ru-mapa");el.querySelector(".ru-todo").append(hoja);
  const W=Math.max(1080,hoja.clientWidth);CW=(W-IZQ-DER)/(12+1.75);DW=CW*1.75;
  const L=mk("div","ru-lienzo");L.style.width=W+"px";hoja.append(L);
  const ms=mk("div","ru-meses"),ry=mk("div","ru-rayas"),hm=mesHoy();
  for(let m=1;m<=13;m++){const s=mk("span",m<hm?"ya":"",m===13?"Después":May(CW>104?MESES[m-1]:CORTOS[m-1]));s.style.left=xMes(m)+"px";ms.append(s);const i=mk("i",m===13?"fin":"");i.style.left=xMes(m)+"px";ry.append(i)}
  L.append(ry,ms);
  if(hm>0&&hm<13){const h=mk("i","ru-hoy");h.title="Hoy";h.style.left=xPar({m:hm,d:new Date().getDate()})+"px";L.append(h)}
  lineas().forEach((l,i)=>L.append(filaLinea(l,i,W)));
  if(!lineas().length)hoja.append(mk("p","ru-vacio","Todavía no hay líneas. Sumá la primera con «+ Línea»."))}
function filaLinea(l,i,W){const f=mk("section","ru-linea");f.dataset.l=l.id;f.style.setProperty("--c",color(l));f.style.setProperty("--i",i);f.setAttribute("aria-label",l.n||"Línea");
  const nom=btn("ru-nom",l.n||"(sin nombre)",()=>fichaLinea(l),"Cambiar el nombre o el color de la línea");nom.style.maxWidth=(IZQ-26)+"px";f.append(nom);
  const ps=paradas().filter(p=>lin(p.l).id===l.id&&mesN(p.m)>0).sort(orden);
  /* los puntos no se amontonan: cada uno queda al menos a 20 px del anterior */
  let ant=-1e9;const cs=ps.map(p=>{const x=Math.max(xPar(p),ant+20);ant=x;return {p,x}});
  const aire=mk("div","ru-aire");aire.style.left=xMes(1)+"px";aire.style.width=(CW*12+DW)+"px";f.append(aire);
  const via=mk("div","ru-via");f.append(via);
  if(cs.length){const finTr=Math.max(...cs.map(c=>dura(c.p)>mesN(c.p.m)?(dura(c.p)===13?1e6:xMes(dura(c.p)+1)-6):c.x));const sigue=cs.some(c=>mesN(c.p.m)===13||dura(c.p)===13);
    const a=cs[0].x,z=sigue?xMes(13)+DW-4:finTr;via.classList.toggle("sigue",sigue);via.style.left=a+"px";via.style.width=Math.max(8,z-a)+"px"}
  else{via.className="ru-via nada";via.style.left=xMes(1)+14+"px";via.style.width=CW*12+"px"}
  for(const {p,x} of cs){const h=dura(p);if(h>mesN(p.m)){const z=h===13?xMes(13)+DW-10:xMes(h+1)-6,t=mk("i","ru-tramo "+estado(p));t.style.left=x+"px";t.style.width=(z-x)+"px";f.append(t);if(h<13){const k=mk("i","ru-tope");k.style.left=z+"px";f.append(k)}}}
  f._cs=cs.map(({p,x})=>{const b=btn("ru-par "+estado(p),null,()=>{if(b._no){b._no=false;return}ficha(p)});b.append(mk("i","ru-pto "+estado(p)));const cu=cuandoTx(p);if(cu)b.append(mk("em",null,cu));b.append(mk("b",null,p.t));if(p.x)b.append(mk("small",null,p.x));
    b.setAttribute("aria-label",[p.t,mesN(p.m)===13?"después de "+anio():MESES[mesN(p.m)-1],NOM_E[estado(p)]].join(", "));
    const w=Math.min(Math.max(150,CW*1.9),W-x-4);b.style.left=x+"px";b.style.width=w+"px";arrastrable(b,p);const palo=mk("i","ru-palo");palo.style.left=x+"px";f.append(palo,b);return {b,palo,x,w}});
  /* tocar un lugar vacío de la línea suma una parada en ese mes */
  let mas=null;const mesDe=e=>{const r=f.getBoundingClientRect();return Math.max(1,Math.min(13,Math.floor((e.clientX-r.left-IZQ)/CW)+1))};
  aire.onpointermove=e=>{if(arr||e.pointerType!=="mouse")return;if(!mas){mas=mk("i","ru-mas","+");f.append(mas)}mas.style.left=(e.clientX-f.getBoundingClientRect().left)+"px"};
  aire.onpointerleave=()=>{if(mas){mas.remove();mas=null}};
  aire.onclick=e=>ficha({l:l.id,m:mesDe(e),e:"definir"},true);
  return f}
/* de derecha a izquierda: cada texto va más abajo que todos los de su derecha con los que se cruza; así los palitos nunca cruzan un texto */
function acomodar(){for(const f of el.querySelectorAll(".ru-linea")){const puestos=[];let max=60;
    for(const c of [...f._cs].reverse()){const h=c.b.offsetHeight;let y=44;for(const q of puestos)if(c.x-4<q.x+q.w&&c.x+c.w>q.x-4)y=Math.max(y,q.y+q.h);
      puestos.push({x:c.x,w:c.w,y,h});c.b.style.top=y+"px";c.b.querySelector(".ru-pto").style.top=(21-y)+"px";c.palo.style.height=Math.max(0,y+14-34)+"px";max=Math.max(max,y+h)}
    f.style.height=Math.max(max+6,(f.querySelector(".ru-nom").offsetHeight||30)+28)+"px"}}

/* ---------- arrastrar una parada a otro mes, a otra línea o a «Sin fecha» ---------- */
function arrastrable(b,p){b.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.button!==0||arr)return;arr={b,p,x:e.clientX,y:e.clientY,id:e.pointerId,mov:false};b.setPointerCapture(e.pointerId)});
  const dest=e=>{const t=document.elementsFromPoint(e.clientX,e.clientY);const s=t.find(n=>n.classList&&n.classList.contains("ru-sin"));if(s)return {el:s,m:0};
    const f=t.find(n=>n.classList&&n.classList.contains("ru-linea"));if(!f)return null;const x=e.clientX-f.getBoundingClientRect().left-IZQ;return x<-20?null:{el:f,l:f.dataset.l,m:Math.max(1,Math.min(13,Math.floor(x/CW)+1))}};
  const limpiar=()=>el.querySelectorAll(".cae").forEach(n=>n.classList.remove("cae"));
  b.addEventListener("pointermove",e=>{if(!arr||arr.b!==b)return;if(!arr.mov){if(Math.hypot(e.clientX-arr.x,e.clientY-arr.y)<6)return;arr.mov=true;b.classList.add("moviendo");arr.f=mk("div","ru-fant");arr.f.style.setProperty("--c",color(lin(p.l)));document.body.append(arr.f)}
    limpiar();const d=dest(e);if(d)d.el.classList.add("cae");arr.f.replaceChildren(mk("b",null,p.t),mk("div",null,!d?"Soltala en un mes":d.m===0?"Sin fecha":d.m===13?"Después de "+anio():May(MESES[d.m-1])));arr.f.lastChild.style.cssText="font:600 12px var(--mono);margin-top:3px;color:var(--soft)";
    arr.f.style.left=Math.min(innerWidth-215,e.clientX+12)+"px";arr.f.style.top=e.clientY+12+"px"});
  const fin=(e,no)=>{if(!arr||arr.b!==b)return;const a=arr;arr=null;limpiar();b.classList.remove("moviendo");if(a.f)a.f.remove();if(!a.mov)return;b._no=true;setTimeout(()=>{b._no=false},50);const d=no?null:dest(e);if(!d)return;
    if(d.m===mesN(p.m)&&(d.m===0||d.l===lin(p.l).id))return;
    cambiar(n=>{const q=n.paradas.find(x=>x.id===p.id);if(!q)return;const largo=dura(p)-mesN(p.m);if(d.m!==mesN(p.m)){delete q.d;delete q.h;if(largo>0&&d.m>0&&d.m<13)q.h=Math.min(12,d.m+largo);if(q.h<=d.m)delete q.h}q.m=d.m;if(d.l)q.l=d.l})};
  b.addEventListener("pointerup",e=>fin(e,false));b.addEventListener("pointercancel",e=>fin(e,true))}

/* ---------- celu: el mismo mapa de arriba para abajo ---------- */
function vertical(){const T=el.querySelector(".ru-todo"),hoja=mk("div","ru-hoja"),ls=lineas();T.append(hoja);
  const ns=mk("div","ru-nombres");for(const l of ls){const b=btn("ru-nom",l.n||"(sin nombre)",()=>fichaLinea(l),"Cambiar el nombre o el color de la línea");b.style.setProperty("--c",color(l));ns.append(b)}hoja.append(ns);
  const V=mk("div","ru-vert"),paso=ls.length>8?9:12,gx=i=>16+i*paso,ancho=gx(ls.length-1)+22;hoja.append(V);
  const ps=paradas().filter(p=>mesN(p.m)>0).sort((a,b)=>orden(a,b)||ls.findIndex(l=>l.id===a.l)-ls.findIndex(l=>l.id===b.l)),hm=mesHoy();let mes=0;const marcas=ls.map(()=>[]);
  for(const p of ps){const m=mesN(p.m);if(m!==mes){mes=m;const h=mk("div","ru-vmes"+(m<hm?" ya":""),m===13?"Después de "+anio():May(MESES[m-1])+(m===hm?" · ahora":""));h.style.paddingLeft=ancho+"px";V.append(h)}
    const l=lin(p.l),i=Math.max(0,ls.findIndex(x=>x.id===l.id)),b=btn("ru-fila "+estado(p),null,()=>ficha(p));b.style.paddingLeft=ancho+"px";b.style.setProperty("--c",color(l));
    const pt=mk("i","ru-pto "+estado(p)),hi=mk("i","ru-hilo");pt.style.left=gx(i)+"px";hi.style.left=gx(i)+"px";hi.style.width=(ancho-gx(i)-7)+"px";const cu=cuandoTx(p,true);
    const s=mk("small");s.append(mk("em",null,l.n+(cu?" · "+cu:"")));if(p.x)s.append(mk("br"),p.x);b.append(hi,pt,mk("b",null,p.t),s);V.append(b);marcas[i].push({b,p})}
  if(!ps.length)V.append(mk("p","ru-vacio","Todavía no hay paradas con fecha."));
  marcas.forEach((ms,i)=>{if(!ms.length)return;const a=ms[0].b.offsetTop+16,u=ms[ms.length-1],sigue=ms.some(x=>mesN(x.p.m)===13||dura(x.p)===13);
    const v=mk("i","ru-vvia"+(sigue?" sigue":""));v.style.setProperty("--c",color(ls[i]));v.style.left=gx(i)+"px";v.style.top=a+"px";v.style.height=Math.max(6,(sigue?V.offsetHeight-12:u.b.offsetTop+16)-a)+"px";V.prepend(v)})}

/* ---------- abajo: lo que no tiene fecha y lo que querés del año ---------- */
function abajo(){const T=el.querySelector(".ru-todo"),g=mk("div","ru-abajo"),a=mk("section");T.append(g);g.append(a);a.append(mk("h2",null,"Sin fecha todavía"));
  const h=mk("div","ru-hoja ru-sin");a.append(h);const ss=paradas().filter(p=>mesN(p.m)===0).sort((x,y)=>lineas().findIndex(l=>l.id===x.l)-lineas().findIndex(l=>l.id===y.l));
  for(const p of ss){const l=lin(p.l),b=btn("ru-suelta "+estado(p),null,()=>{if(b._no){b._no=false;return}ficha(p)});b.style.setProperty("--c",color(l));const s=mk("span");s.append(mk("b",null,p.t));if(p.x)s.append(mk("small",null,p.x));b.append(mk("i","ru-pto "+estado(p)),s,mk("i",null,l.n));arrastrable(b,p);h.append(b)}
  if(!ss.length)h.append(mk("p","ru-vacio","Todo tiene su mes."));
  const L=R.lista?lista(R.lista):null,its=((L&&L.lista)||[]).filter(t=>t&&(t.v||t.tt||"").trim());if(!its.length){g.classList.add("una");return}
  const b=mk("section");g.append(b);b.append(mk("h2",null,"Lo que quiero de este año"));const q=mk("div","ru-hoja ru-quiero");q.title="Sale de tu lista «"+((L.titulo||"").trim()||"sin nombre")+"»";
  its.forEach((t,i)=>{const v=(t.v||t.tt).trim();if(i){const s=mk("span",null," · ");s.style.setProperty("--c",COLORES[i%7]);q.append(s)}q.append(t.hecho?mk("s",null,v):v)});b.append(q)}

/* ---------- la ficha ---------- */
function abrirModal(c,armar){cerrarModal();const v=mk("div","ru-velo"),f=mk("div","ru-ficha"),antes=document.activeElement;f.setAttribute("role","dialog");f.setAttribute("aria-modal","true");f.style.setProperty("--c",c);v.append(f);modal=v;v._antes=antes;
  v.addEventListener("pointerdown",e=>{if(e.target===v)v._fuera=true});v.addEventListener("click",e=>{if(e.target===v&&v._fuera)cerrarModal();v._fuera=false});
  v.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Escape"){e.preventDefault();cerrarModal()}
    else if(e.key==="Tab"){const xs=[...f.querySelectorAll("button,input,select,textarea")].filter(n=>!n.disabled);if(e.shiftKey&&document.activeElement===xs[0]){e.preventDefault();xs[xs.length-1].focus()}else if(!e.shiftKey&&document.activeElement===xs[xs.length-1]){e.preventDefault();xs[0].focus()}}});
  armar(f);document.body.append(v);f.tabIndex=-1;f.focus({preventScroll:true})}
function cerrarModal(){if(!modal)return;const a=modal._antes;modal.remove();modal=null;try{if(a&&a.isConnected)a.focus({preventScroll:true})}catch(_){}}
const campo=(t,n)=>{const l=mk("label",null,t);l.append(n);return l};
function opciones(xs,act,fn){const o=mk("div","ru-ops");for(const x of xs){const b=btn(x.cl||"",x.cl?null:x.t,()=>{for(const y of o.children)y.setAttribute("aria-pressed",String(y===b));fn(x.v)},x.cl?x.t:"");if(x.c)b.style.setProperty("--b",x.c);b.setAttribute("aria-pressed",String(x.v===act));o.append(b)}return o}
const borrador=(tx,fn)=>{const b=btn("ag-link",tx,()=>{if(!b._s){b._s=true;b.textContent="¿Seguro? Tocá de nuevo";setTimeout(()=>{b._s=false;b.textContent=tx},3500);return}fn()});return b};
function ficha(p,nueva){if(!lineas().length){aviso("Primero sumá una línea.");return}const d={...p,l:lin(p.l).id,m:mesN(p.m),e:estado(p)};
  abrirModal(color(lin(d.l)),f=>{f.setAttribute("aria-label",nueva?"Parada nueva":"Cambiar la parada");
    const t=mk("textarea");t.rows=2;t.value=p.t||"";t.placeholder="¿Qué pasa acá?";t.setAttribute("aria-label","Qué pasa");
    const m=mk("select");for(let i=1;i<=13;i++)m.append(new Option(i===13?"Después de "+anio():May(MESES[i-1]),i));m.append(new Option("Sin fecha",0));m.value=d.m;
    const di=mk("input");di.type="number";di.min=1;di.max=31;di.inputMode="numeric";di.placeholder="—";di.value=+p.d||"";
    const h=mk("select");const llenarH=()=>{const v=+h.value||dura(p);h.replaceChildren(new Option("No dura",0));for(let i=+m.value+1;+m.value>0&&i<=13;i++)h.append(new Option(i===13?"Sigue el otro año":May(MESES[i-1]),i));h.value=v>+m.value&&+m.value>0?v:0;const no=!(+m.value>0&&+m.value<13);di.disabled=h.disabled=no};llenarH();m.onchange=llenarH;
    const x=mk("input");x.type="text";x.value=p.x||"";x.placeholder="Opcional";
    const tres=mk("div","ru-tres");tres.append(campo("Mes",m),campo("Día",di),campo("Dura hasta",h));
    const cl=mk("div","ru-campo","Línea");cl.append(opciones(lineas().map(l=>({v:l.id,t:l.n,c:color(l)})),d.l,v=>{d.l=v;f.style.setProperty("--c",color(lin(v)))}));
    const ce=mk("div","ru-campo","¿Cómo está?");ce.append(opciones(Object.keys(NOM_E).map(k=>({v:k,t:NOM_E[k]})),d.e,v=>{d.e=v}));
    const ok=()=>{const v=t.value.replace(/\s+/g," ").trim();if(!v){t.focus();return}const mm=+m.value,o={id:p.id||nid(),l:d.l,m:mm,t:v,e:d.e};
      if(mm>0&&mm<13){const n=Math.round(+di.value);if(n>=1)o.d=Math.min(n,diasMes(mm));if(+h.value>mm)o.h=+h.value}const dx=x.value.trim();if(dx)o.x=dx;
      cerrarModal();cambiar(n=>{const i=n.paradas.findIndex(q=>q.id===o.id);if(i<0)n.paradas.push(o);else n.paradas[i]=o})};
    t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();ok()}};x.onkeydown=di.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();ok()}};
    const pie=mk("div","ru-pie");if(!nueva)pie.append(borrador("Borrar",()=>{cerrarModal();cambiar(n=>{n.paradas=n.paradas.filter(q=>q.id!==p.id)})}));else pie.style.justifyContent="flex-end";
    pie.append(btn("ag-no","Cancelar",cerrarModal),btn("ag-si",nueva?"Sumar":"Guardar",ok));
    f.append(t,tres,campo("Detalle",x),cl,ce,pie);if(nueva||!celu)setTimeout(()=>{t.focus();t.setSelectionRange(t.value.length,t.value.length)},30)})}
function fichaLinea(l){const nueva=!l;const usados=lineas().map(color);let c=l?color(l):COLORES.find(x=>!usados.includes(x))||COLORES[7];
  abrirModal(c,f=>{f.setAttribute("aria-label",nueva?"Línea nueva":"Cambiar la línea");const t=mk("input");t.type="text";t.value=l?l.n:"";t.placeholder="Un proyecto, el rental, vos…";
    const cc=mk("div","ru-campo","Color");cc.append(opciones([...new Set([...COLORES,c])].map(x=>({v:x,t:"Color",c:x,cl:"ru-color"})),c,v=>{c=v;f.style.setProperty("--c",v)}));
    const ok=()=>{const v=t.value.trim();if(!v){t.focus();return}cerrarModal();cambiar(n=>{const q=l&&n.lineas.find(y=>y.id===l.id);if(q){q.n=v;q.c=c}else n.lineas.push({id:nid(),n:v,c})})};t.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();ok()}};
    const pie=mk("div","ru-pie");if(!nueva){const n=paradas().filter(p=>p.l===l.id).length;pie.append(borrador(n?"Borrar con sus "+n+" paradas":"Borrar",()=>{cerrarModal();cambiar(z=>{z.lineas=z.lineas.filter(y=>y.id!==l.id);z.paradas=z.paradas.filter(p=>p.l!==l.id)})}))}else pie.style.justifyContent="flex-end";
    pie.append(btn("ag-no","Cancelar",cerrarModal),btn("ag-si",nueva?"Sumar":"Guardar",ok));f.append(campo("Nombre de la línea",t),cc,pie);setTimeout(()=>t.focus(),30)})}

function pintar(){if(!visible||arr)return;const fr=el.querySelector(".ru-frase[contenteditable=true]");if(fr)return;
  const y=el.scrollTop,mp=el.querySelector(".ru-mapa"),x=mp?mp.scrollLeft:0,T=mk("div","ru-todo");el.replaceChildren(T);
  if(!R){T.append(mk("p","ru-vacio","Cargando…"));return}
  T.append(cabecera());if(celu||el.clientWidth<=720)vertical();else{horizontal();acomodar();if(!entro){entro=true;T.classList.add("ru-entra");setTimeout(()=>T.classList.remove("ru-entra"),2200)}}
  abajo();el.scrollTop=y;const m2=el.querySelector(".ru-mapa");if(m2)m2.scrollLeft=x}
let tR=0,anchoAnt=0;addEventListener("resize",()=>{clearTimeout(tR);tR=setTimeout(()=>{if(visible&&el.clientWidth!==anchoAnt){anchoAnt=el.clientWidth;pintar()}},120)});
try{document.fonts.ready.then(()=>pintar())}catch(_){}
return {el,datos(r){if(JSON.stringify(r)===JSON.stringify(R))return;R=r;pintar()},hay:()=>!!R,ver(si,enCelu){celu=!!enCelu;if(si===visible&&si){pintar();return}visible=si;if(si){entro=false;anchoAnt=el.clientWidth;pintar()}else cerrarModal()},pintar};
};
