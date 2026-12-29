/* ===== Hoja de ruta: el año a grandes rasgos, dibujado como un mapa de subte. Cada proyecto es una línea, cada cosa importante es una parada en su mes.
   La usa agenda.js (es una vista más del Dashboard, con su propia pestaña) y solo aparece si la plancha tiene config/ruta.json. Este código es público: nada personal acá.
     config/ruta.json {anio, frase, lista:"id de tareas/ con lo que querés del año" (opcional),
                       lineas:[{id,n:nombre,c:"#color",pn:"proyecto corto de las convocatorias" (opcional)}], borradas:[{id,t}] = lo que borraste (Claude no lo vuelve a sumar),
                       paradas:[{id, l:línea, m:mes 1–12 | 13 = después de este año | 0 = sin fecha, h:mes hasta el que dura (opcional), d:día (opcional), t:texto, x:detalle (opcional), e:"firme"|"definir"|"hecho",
                       det:true = etapa chica: en el año es un punto y se lee en la vista del mes, cv:"id de convocatoria" + ro:"mandar"|"respuesta"|"evento" = sigue a esa convocatoria,
                       pl:["id de renglón"] = es la misma cosa que ese renglón de una lista de planes (se tildan juntas), pm:["id"] = la parada ya cubre ese renglón, pero se tildan aparte,
                       mano:ms = la tocaste vos en la web: Claude no la cambia}],
                       planes:{conv:{"id de renglón":"id de convocatoria"}} (opcional) = ese renglón es una convocatoria que ya está en el mapa}
   Los planes de cada mes tampoco se copian: son las listas de tareas/ que se llaman como un mes («Enero y febrero», «Marzo»). Lo que tildás en un lado se tilda en el otro.
   Las convocatorias NO se copian acá: se leen de las mismas del Dashboard (panel/festivales.json + config/festivales.json), así un cambio en un lado se ve en el otro.
   Dos vistas: el año entero y, tocando un mes, ese mes con todo el detalle.
   Todo se cambia desde la web: tocar una parada la abre, arrastrarla la cambia de mes o de línea, tocar un lugar vacío de una línea suma una. */
window.__ruta=function(X){
"use strict";
const {mk,btn,nid,aviso,MESES,guardar,lista,volver}=X;
const LSg=k=>{try{return localStorage.getItem(k)}catch(_){return null}},LSs=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}};
const CORTOS=MESES.map(m=>m.slice(0,3)),May=s=>s[0].toUpperCase()+s.slice(1);
const COLORES=["#b5382a","#b86200","#2f7d4f","#c4327a","#2563ab","#6b46a8","#0f7f86","#5b4a3a"];
const NOM_E={firme:"Firme",definir:"Por definir",hecho:"Ya está"};
let R=null,celu=false,visible=false,entro=false,arr=null,modal=null,mesVer=0,verConv=LSg("ruta_conv")||"imp",dia=new Date().toDateString();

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
.ru-avance{color:var(--paper);margin:0 0 20px}
.ru-riel{position:relative;height:8px;border-radius:4px;background:rgba(255,253,246,.22)}
.ru-riel i{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:#ffe76a}
.ru-riel b{position:absolute;top:-4px;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#ffe76a;box-shadow:0 0 0 4px var(--ink)}
.ru-sig{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:14px;font:600 13.5px var(--ui)}
.ru-sig button{border:0;border-radius:999px;background:var(--paper);color:var(--ink);font:600 13px/1.2 var(--ui);padding:7px 12px 7px 9px;cursor:pointer;display:inline-flex;gap:7px;align-items:center;text-align:left}
.ru-sig button::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--c);flex:none}
.ru-sig em{font:600 12px var(--mono);font-style:normal;color:var(--c)}
.ru-barra{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 0 12px;color:var(--paper);font:600 13.5px var(--ui)}
.ru-barra h2{margin:0;font:800 26px var(--hand);min-width:5.2em}
.ru-pasado{position:absolute;top:42px;bottom:0;background:rgba(43,37,32,.05);pointer-events:none}
.ru-chico{position:absolute;top:24px;width:12px;height:12px;margin-left:-6px;box-sizing:border-box;padding:0;border-radius:50%;border:2.5px solid var(--c);background:var(--paper);cursor:pointer;z-index:2}
.ru-chico.definir{border-style:solid;opacity:1;background:var(--paper);border-width:2px}.ru-chico.hecho{background:var(--c)}
.ru-chico:hover{transform:scale(1.4)}
.ru-convs{position:absolute;display:grid;gap:0;align-items:start;padding:7px 0 0}
.ru-convs>div{display:grid;gap:1px;padding:0 4px 0 7px;min-width:0}
.ru-convs .ru-rot{position:absolute;left:0;top:9px;padding:0;width:120px;font:600 12px/1.3 var(--ui);color:var(--soft)}
.ru-cv span{hyphens:auto}
.ru-cv{border:0;background:none;padding:2px 0;margin:0;text-align:left;font:600 12px/1.22 var(--ui);color:var(--ink);cursor:pointer;overflow-wrap:anywhere;min-width:0}
.ru-cv em{font:600 11px/1 var(--mono);font-style:normal;color:var(--c);margin-right:4px}
.ru-cv:hover span{text-decoration:underline;text-underline-offset:2px}
.ru-cv.duda{font-weight:500;color:var(--muted)}
.ru-cv.fue{color:var(--soft)}.ru-cv.no span{text-decoration:line-through}
.ru-cv.quedo{background:var(--c);color:#fff;border-radius:4px;padding:3px 6px}.ru-cv.quedo em{color:#fff}
.ru-cartas{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:22px;align-items:start}
.ru-carta{background:var(--paper);border-radius:4px;box-shadow:0 1px 1px rgba(0,0,0,.12),0 12px 18px -10px rgba(20,10,0,.55);overflow:hidden}
.ru-carta h3{margin:0;padding:10px 14px;background:var(--c);color:#fff;font:800 17px/1.15 var(--hand)}
.ru-planes{margin-top:28px}.ru-planes h2{margin:0 0 10px;font:800 22px var(--hand);color:var(--paper)}
.ru-plan{display:grid;grid-template-columns:26px 1fr;gap:0 8px;align-items:start;padding:3px 14px 3px 10px;border-top:1px solid rgba(43,37,32,.07)}
.ru-plan button{border:0;background:none;padding:0;margin:0;color:var(--ink);cursor:pointer;text-align:left}
.ru-plan .ru-ok{width:26px;height:32px;display:grid;place-items:center}
.ru-plan .ru-ok::before{content:"";box-sizing:border-box;width:18px;height:18px;border-radius:5px;border:2px solid var(--c);background:var(--paper);grid-area:1/1}
.ru-plan.hecho .ru-ok::before{background:var(--c)}.ru-plan.hecho .ru-ok::after{content:"";grid-area:1/1;width:4px;height:8px;margin-top:-2px;border:solid var(--paper);border-width:0 2px 2px 0;transform:rotate(45deg);z-index:1}
.ru-plan .ru-ptx{padding:6px 0;font:600 14px/1.42 var(--ui);overflow-wrap:break-word;min-width:0}.ru-plan .ru-ptx:hover{text-decoration:underline;text-underline-offset:2px}
.ru-ptx small{display:block;font:500 12px/1.4 var(--ui);color:var(--soft)}
.ru-plan.hecho .ru-ptx{text-decoration:line-through;color:var(--soft);font-weight:500}
.ru-carta h4{margin:10px 14px 2px;font:700 13.5px var(--hand);color:var(--c)}
.ru-ren{display:grid;grid-template-columns:44px 18px 1fr;gap:0 9px;width:100%;border:0;border-top:1px solid rgba(43,37,32,.07);background:none;text-align:left;color:var(--ink);padding:8px 14px;font:600 14px/1.35 var(--ui);cursor:pointer}
.ru-ren:hover b{text-decoration:underline;text-underline-offset:2px}
.ru-ren em{font:600 12px/19px var(--mono);font-style:normal;color:var(--c)}
.ru-ren b{font-weight:600}.ru-ren small{display:block;font:500 12px/1.4 var(--ui);color:var(--soft)}
.ru-ren .ru-pto{position:relative}.ru-ren .ru-rombo{width:11px;height:11px;margin:4px 0 0 4px;transform:rotate(45deg);border:2px solid var(--c);box-sizing:border-box}
.ru-ren .ru-rombo.lleno{background:var(--c)}.ru-ren.duda b{font-weight:500;color:var(--muted)}
.ru-ren.no b{text-decoration:line-through;color:var(--soft)}
.ru-hoyfila{display:flex;align-items:center;gap:8px;padding:0 14px;font:700 12px var(--ui);color:var(--danger)}.ru-hoyfila::after{content:"";flex:1;border-top:2px dashed var(--danger)}
.ru-masp{border:0;background:none;padding:9px 14px 12px;font:600 12.5px var(--ui);color:var(--link);cursor:pointer}
.ru-vermes{display:block;border:0;background:none;padding:6px 0 8px;font:600 13.5px var(--ui);color:var(--link);text-decoration:underline;text-underline-offset:2px;cursor:pointer;text-align:left}
.ru-ficha h3{margin:0;font:800 19px/1.2 var(--hand)}.ru-ficha .fs-det{margin:0;padding:0;background:none;font-size:14px}
.ru-ficha .ru-sigue{margin:0;font:500 13px/1.45 var(--ui);color:var(--soft)}
.ru-hoja{background:var(--paper);border-radius:4px;box-shadow:0 1px 1px rgba(0,0,0,.12),0 12px 18px -10px rgba(20,10,0,.55)}
.ru-mapa{overflow-x:auto;overflow-y:hidden}
.ru-lienzo{position:relative}
.ru-meses{position:relative;height:42px;border-bottom:1px solid rgba(43,37,32,.16)}
.ru-meses button{position:absolute;border:0;background:none;cursor:pointer;height:42px;text-align:left;top:0;line-height:42px;font:700 15px/42px var(--hand);color:var(--ink);padding-left:8px;white-space:nowrap}
.ru-meses button:hover{text-decoration:underline;text-underline-offset:3px}
.ru-meses button.ya{color:var(--soft);font-weight:500}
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
.ru-par{position:absolute;border:0;background:none;padding:0 0 8px 10px;margin:0;text-align:left;color:var(--ink);cursor:pointer;font:600 13.5px/1.28 var(--ui);overflow-wrap:break-word;touch-action:manipulation;user-select:none;-webkit-user-select:none;z-index:2}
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

const el=mk("div");el.id="ag-ruta";el.lang="es";el.setAttribute("aria-label","Hoja de ruta");
const lineas=()=>(R&&Array.isArray(R.lineas)?R.lineas:[]).filter(l=>l&&l.id);
const paradas=()=>(R&&Array.isArray(R.paradas)?R.paradas:[]).filter(p=>p&&p.id&&p.t);
const lin=id=>id===OTRAS?{id:OTRAS,n:"Otros proyectos",c:COLORES[7],otras:true}:lineas().find(l=>l.id===id)||lineas()[0]||{id:"",n:"",c:COLORES[7]};
const color=l=>/^#[0-9a-f]{6}$/i.test(l&&l.c||"")?l.c:COLORES[7];
const anio=()=>+(R&&R.anio)||new Date().getFullYear();
const mesN=v=>{v=Math.round(+v||0);return v<0?0:v>13?13:v};
const dura=p=>{const m=mesN(p.m),h=mesN(p.h);return m>0&&m<13&&h>m?Math.min(h,13):m};
const diasMes=m=>new Date(anio(),m,0).getDate();
const estado=p=>NOM_E[p.e]?p.e:"definir";
const enAnio=k=>typeof k==="string"&&+k.slice(0,4)===anio();
const mesK=k=>!k?0:+k.slice(0,4)>anio()?13:enAnio(k)?+k.slice(5,7):-1;
const OTRAS="*otras";
const convs=()=>X.convs().filter(x=>x.est!=="Descartada");
/* la fecha de una convocatoria en el mapa: «mandar antes de»; si ya pasó y sigue abierta, el cierre final */
const fConv=x=>{const f=X.pendiente(x)?X.prox(x)||x.c||x.d:x.d||x.c||null;return f&&+f.slice(0,4)<anio()&&enAnio(x.c)?x.c:f};
const lineaConv=x=>{const l=lineas().find(l=>l.pn&&l.pn===x.pn);return l?l.id:OTRAS};
const limpio=n=>String(n||"").replace(/\s*\([^)]*\)\s*$/,"");
/* las paradas tal como se ven hoy: las que siguen a una convocatoria toman de ella la fecha y el estado, y donde quedaste aparece solo */
function vivas(){const cs=X.convs(),out=[],unidas=new Set();
  for(const p0 of paradas()){const p=conPlan(p0),x=p.cv&&cs.find(c=>c.id===p.cv);if(!x){out.push(p);continue}unidas.add(x.id+"|"+p.ro);const q={...p,_x:x},no=x.est==="No quedó"||x.est==="Descartada";
    if(p.ro==="mandar"){if(x.est==="Descartada")continue;const k=X.pendiente(x)?x.d||x.c:x.d||x.c;if(mesK(k)>0){q.m=mesK(k);if(q.m<13)q.d=+k.slice(8);delete q.h;q._f=true}if(!X.pendiente(x))q.e="hecho"}
    else if(p.ro==="evento"){if(no)continue;if(mesK(x.ea)>0){q.m=mesK(x.ea);if(q.m<13&&!x.apx)q.d=+x.ea.slice(8);q._f=true}if(x.est==="Quedó"){q.e="firme";q.t=q.t.replace(/,?\s*si qued[ao]\s*$/i,"")}}
    else if(p.ro==="respuesta"){if(x.est==="Descartada")continue;if(x.est==="Quedó"||no){q.e="hecho";q.x=x.est}}
    out.push(q)}
  for(const x of cs)if(x.est==="Quedó"&&!unidas.has(x.id+"|evento")&&mesK(x.ea)>0){const m=mesK(x.ea);out.push({id:"cv-"+x.id,l:lineaConv(x),m,...(m<13&&!x.apx?{d:+x.ea.slice(8)}:{}),t:limpio(x.n),x:x.ev||"",e:"firme",_x:x,_f:true,_auto:true})}
  return out}
const unidas=()=>new Set(paradas().filter(p=>p.cv&&p.ro==="mandar").map(p=>p.cv));
/* lo que se escribe de una línea: también la de «otros proyectos», que no se guarda */
const todasL=()=>{const ls=lineas();return convs().some(x=>lineaConv(x)===OTRAS&&mesK(fConv(x))>0)?[...ls,{id:OTRAS,n:"Otros proyectos",c:COLORES[7],otras:true}]:ls};
/* ---------- los planes de cada mes: las listas que se llaman como un mes («Enero y febrero»), tal cual, sin copiarlas ---------- */
const sinT=t=>String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
const mesesEn=t=>{const w=sinT(t).split(/[^a-z]+/);return MESES.map((m,i)=>w.includes(sinT(m))?i+1:0).filter(Boolean)};
function mesesDeLista(L){const t=sinT(L.titulo),ms=mesesEn(t);if(!ms.length)return [];const a=t.match(/\b20\d\d\b/);if(a?+a[0]!==anio():L.creado&&new Date(L.creado).getFullYear()<anio()-1)return [];
  return t.replace(/[^a-z]+/g," ").split(" ").every(w=>!w||/^(y|e|a|de|del|para|planes?|cosas|mes)$/.test(w)||MESES.some(m=>sinT(m)===w))?ms:[]}
/* si el renglón nombra su mes («(enero)», «13/01»), va en ese; si no, en todos los de su lista */
function mesesDePlan(tx,ms){const x=new Set(mesesEn(tx));for(const g of tx.matchAll(/(?:^|[^\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g))if(+g[1]>=1&&+g[1]<=31&&+g[2]>=1&&+g[2]<=12)x.add(+g[2]);return x.size?[...x].sort((a,b)=>a-b):ms}
const txPlan=t=>(t.v||t.tt||"").trim();
const listasMes=()=>X.listas().map(L=>({L,ms:mesesDeLista(L)})).filter(o=>o.ms.length);
const enMapa=x=>mesK(fConv(x))>0&&(verConv==="todas"||(verConv==="imp"&&(x.imp||x.est==="Quedó")));
/* salen siempre todos: el que además es una parada o una convocatoria del mapa lo dice al pie, no se esconde */
function planes(){const ya=new Set();for(const p of paradas())for(const i of [...(p.pl||[]),...(p.pm||[])])ya.add(i);const cv=(R.planes&&R.planes.conv)||{},cs=convs(),out=[];
  for(const {L,ms} of listasMes())for(const t of L.lista||[]){if(!t||!t.id||!txPlan(t))continue;const x=cv[t.id]&&cs.find(c=>c.id===cv[t.id]);out.push({L,t,m:mesesDePlan(txPlan(t),ms),mapa:ya.has(t.id)||!!(x&&(mesVer?mesK(fConv(x))>0:enMapa(x)))})}
  return out.sort((a,b)=>(a.t.hecho?1:0)-(b.t.hecho?1:0))}
const renglones=p=>{const r=[];if(p.pl&&p.pl.length)for(const L of X.listas())for(const t of L.lista||[])if(t&&p.pl.includes(t.id))r.push({L,t});return r};
/* una parada que es un renglón de esas listas está hecha cuando está tachado allá */
const conPlan=p=>{const r=renglones(p);if(!r.length)return p;const h=r.every(x=>x.t.hecho);return h===(p.e==="hecho")?p:{...p,e:h?"hecho":"firme"}};
const tildarPlanes=(p,si)=>{for(const x of renglones(p))if(!!x.t.hecho!==si)X.tildar(x.L,x.t)};
const juntar=ms=>{const n=ms.map(m=>MESES[m-1]);return May(n.length>1?n.slice(0,-1).join(", ")+" y "+n[n.length-1]:n[0])};
function filaPlan({L,t,mapa}){const f=mk("div","ru-plan"+(t.hecho?" hecho":"")),tx=txPlan(t),ok=btn("ru-ok",null,()=>{X.tildar(L,t);pintar()},t.hecho?"Destachar":"Tachar: también se tacha en tu lista «"+(L.titulo||"").trim()+"»");ok.setAttribute("aria-label",(t.hecho?"Destachar: ":"Tachar: ")+tx);
  const b=btn("ru-ptx",tx,()=>fichaPlan([],L,t));if(mapa)b.append(mk("small",null,mesVer?"También está en su proyecto":"También está en el mapa"));f.append(ok,b);return f}
/* en el año: una hoja por mes, y otra para lo que puede ir en cualquiera de los dos */
function cartasPlanes(){const xs=planes(),g=new Map();for(const {L,ms} of listasMes())g.set(ms.join(),{m:ms,xs:[]});for(const x of xs){const k=x.m.join();if(!g.has(k))g.set(k,{m:x.m,xs:[]});g.get(k).xs.push(x)}
  const s=mk("section","ru-planes"),c=mk("div","ru-cartas");s.append(mk("h2",null,"Planes de cada mes"),c);
  for(const o of [...g.values()].sort((a,b)=>a.m[0]-b.m[0]||a.m.length-b.m.length)){const k=mk("section","ru-carta");k.style.setProperty("--c",COLORES[7]);k.append(mk("h3",null,juntar(o.m)));for(const x of o.xs)k.append(filaPlan(x));k.append(btn("ru-masp","+ Plan",()=>fichaPlan(o.m)));c.append(k)}
  if(!g.size&&!X.cargado()){c.append(mk("p","ru-vacio","Cargando tus listas…"));return s}
  if(!g.size){const h=mk("div","ru-hoja ru-sin");h.append(mk("p","ru-vacio","Lo que querés hacer en un mes, sin ponerle día. Queda en una lista tuya con el nombre del mes."),btn("ru-masp","+ Plan",()=>fichaPlan([Math.min(12,Math.max(1,mesHoy()))])));s.replaceChild(h,c)}
  return s}
function cartaPlanMes(m){const xs=planes().filter(x=>x.m.includes(m)),k=mk("section","ru-carta");k.style.setProperty("--c",COLORES[7]);k.append(mk("h3",null,"Planes para "+MESES[m-1]));
  const solo=xs.filter(x=>x.m.length===1),g=new Map();for(const x of solo)k.append(filaPlan(x));for(const x of xs)if(x.m.length>1){const j=juntar(x.m);if(!g.has(j)){g.set(j,1);k.append(mk("h4",null,j));for(const y of xs)if(y.m.length>1&&juntar(y.m)===j)k.append(filaPlan(y))}}
  if(!xs.length)k.append(mk("p","ru-vacio","Todavía no anotaste planes para este mes."));if(!xs.length)k.lastChild.style.padding="4px 14px 0";k.append(btn("ru-masp","+ Plan",()=>fichaPlan([m])));return k}
/* suma a la lista de esos meses; si no hay, a una que los incluya aclarando el mes; si tampoco, arma una nueva */
async function sumarPlan(ms,v){const ls=listasMes(),k=ms.join(),dice=mesesDePlan(v,ms).join()===k,con=dice&&mesesDePlan(v,[]).length?v:v+" ("+juntar(ms).toLowerCase()+")";
  const L=ls.find(o=>o.ms.join()===k),M=L||ls.find(o=>ms.every(m=>o.ms.includes(m))),t={id:nid(),v:L&&dice?v:con,hecho:null};
  if(M){(M.L.lista=M.L.lista||[]).push(t);X.guardarLista(M.L);pintar();return}
  if(!await X.nuevaLista({enPlancha:false,titulo:juntar(ms),lista:[{...t,v:dice?v:con}]}))return;pintar()}
function fichaPlan(ms,L,t){abrirModal(COLORES[7],f=>{f.setAttribute("aria-label",t?"Cambiar el plan":"Plan nuevo");const x=mk("textarea");x.rows=3;x.value=t?txPlan(t):"";x.placeholder="¿Qué querés hacer en "+juntar(ms.length?ms:[1]).toLowerCase()+"?";x.setAttribute("aria-label","El plan");
    const ok=()=>{const v=x.value.replace(/\s+/g," ").trim();if(!v){x.focus();return}cerrarModal();if(!t){sumarPlan(ms,v);return}const y=(L.lista||[]).find(z=>z.id===t.id);if(y&&v!==txPlan(y)){y.v=v;X.guardarLista(L);pintar()}};
    x.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();ok()}};const pie=mk("div","ru-pie");
    if(t)pie.append(borrador("Borrar",()=>{cerrarModal();L.lista=(L.lista||[]).filter(z=>z.id!==t.id);X.guardarLista(L);pintar()}));else pie.style.justifyContent="flex-end";
    pie.append(btn("ag-no","Cancelar",cerrarModal),btn("ag-si",t?"Guardar":"Sumar",ok));f.append(x,mk("p","ru-sigue",t?"Está en tu lista «"+(L.titulo||"").trim()+"»: lo que cambies acá cambia allá.":"Queda en tu lista de ese mes."),pie);if(!t||!celu)setTimeout(()=>{x.focus();x.setSelectionRange(x.value.length,x.value.length)},30)})}
const orden=(a,b)=>mesN(a.m)-mesN(b.m)||(+a.d||0)-(+b.d||0);
/* qué dice la fecha: «11/1», «hasta agosto» */
function cuandoTx(p,largo){const m=mesN(p.m),h=dura(p);const a=m>0&&m<13&&+p.d?+p.d+"/"+m:"";const b=h>m?(h===13?"y sigue":"hasta "+(largo?MESES[h-1]:CORTOS[h-1])):"";return [a,b].filter(Boolean).join(" · ")}
function cambiar(fn){if(!R)return;const n={...R,lineas:lineas().map(l=>({...l})),paradas:paradas().map(p=>({...p}))};fn(n);
  /* lo que tocaste vos queda marcado: Claude no lo cambia ni vuelve a sumar lo que borraste */
  const antes=new Map(paradas().map(p=>[p.id,JSON.stringify(p)])),ahora=Date.now();for(const p of n.paradas)if(antes.get(p.id)!==JSON.stringify(p))p.mano=ahora;
  const fuera=paradas().filter(p=>!n.paradas.some(q=>q.id===p.id)).map(p=>({id:p.id,t:p.t}));if(fuera.length)n.borradas=[...(n.borradas||[]),...fuera];
  R=n;guardar(n);pintar()}
const mesHoy=()=>{const d=new Date(),y=d.getFullYear();return y<anio()?0:y>anio()?13:d.getMonth()+1};
function subt(){const d=new Date(),y=anio();if(d.getFullYear()!==y-1)return "";const n=Math.round((new Date(y,0,1)-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5);return n>31?"":n===1?"Arranca mañana.":"Arranca en "+n+" días."}

function cabecera(){const c=mk("header","ru-cab"),a=mk("div");
  if(celu){const v=btn("ag-chip","← Dashboard",volver);v.style.marginBottom="12px";a.append(v)}
  a.append(mk("h1",null,"Hoja de ruta "+anio()));
  const f=mk("p","ru-frase",R.frase||"Escribí acá la idea del año en una frase");f.tabIndex=0;f.title="Tocá para cambiarla";
  f.onclick=()=>{if(f.isContentEditable)return;f.contentEditable="true";if(!R.frase)f.textContent="";f.focus();const s=getSelection(),g=document.createRange();g.selectNodeContents(f);g.collapse(false);s.removeAllRanges();s.addRange(g)};
  f.onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();if(f.isContentEditable)f.blur();else f.click()}else if(e.key==="Escape"&&f.isContentEditable){f.textContent=R.frase||"";f.blur()}};
  f.onblur=()=>{if(!f.isContentEditable)return;f.contentEditable="false";const v=f.textContent.replace(/\s+/g," ").trim();if(v!==(R.frase||""))cambiar(n=>{n.frase=v});else pintar()};
  a.append(f);  const r=mk("div","ru-ref");for(const k of ["firme","definir","hecho"]){const x=mk("span");x.append(mk("i","ru-pto "+k),NOM_E[k]);r.append(x)}
  r.append(btn("ag-chip","+ Parada",()=>ficha({l:(lineas()[0]||{}).id,m:Math.min(12,Math.max(1,mesHoy())),e:"definir"},true)),btn("ag-chip","+ Línea",()=>fichaLinea(null)));
  c.append(a,r);return c}
/* por dónde va el año: cambia solo, día por día */
function avance(){const w=mk("section","ru-avance"),d=new Date(),y=anio(),t0=new Date(d.getFullYear(),d.getMonth(),d.getDate()),tot=Math.round((new Date(y+1,0,1)-new Date(y,0,1))/864e5),n=Math.round((t0-new Date(y,0,1))/864e5)+1,v=Math.max(0,Math.min(tot,n)),pc=v/tot*100;
  const r=mk("div","ru-riel"),i=mk("i"),b=mk("b");i.style.width=pc+"%";b.style.left="clamp(8px,"+pc+"%,calc(100% - 8px))";r.append(i,b);r.setAttribute("role","img");
  const tx=n<1?subt()||"Todavía no arrancó.":n>tot?"El año ya terminó.":"Día "+n+" de "+tot+" · "+Math.floor(pc)+"% del año";r.setAttribute("aria-label",tx);w.append(r);
  const s=mk("div","ru-sig");s.append(mk("span",null,tx.replace(/\.$/,"")+(n<=tot?". Lo próximo:":"")));const hk=K(d);
  const un=unidas(),xs=[...vivas().filter(p=>estado(p)!=="hecho"&&mesN(p.m)>0&&mesN(p.m)<13&&+p.d).map(p=>({k:y+"-"+p2(mesN(p.m))+"-"+p2(+p.d),t:p.t,l:p.l,fn:()=>abrir(p)})),
    ...convs().filter(x=>x.est==="Por mandar"&&!un.has(x.id)).map(x=>({k:X.prox(x)&&fConv(x),t:"Mandar a "+limpio(x.n),l:lineaConv(x),fn:()=>fichaConv(x.id)}))].filter(o=>o.k&&o.k>=hk).sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:0).slice(0,celu?3:4);
  for(const o of xs){const b=btn(null,null,o.fn);b.style.setProperty("--c",color(lin(o.l)));b.append(mk("em",null,o.k===hk?"hoy":+o.k.slice(8)+"/"+ +o.k.slice(5,7)),o.t);s.append(b)}
  if(n<=tot)w.append(s);return w}
const p2=n=>String(n).padStart(2,"0"),K=d=>d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate());
const abrir=p=>{if(p._auto)fichaConv(p._x.id);else{const q=paradas().find(q=>q.id===p.id);ficha(q?conPlan(q):p)}};
function botonConv(){const s=mk("div","ag-seg");for(const [k,t] of [["imp","Importantes"],["todas","Todas"],["no","Ocultar"]]){const b=btn("ag-chip",t,()=>{verConv=k;LSs("ruta_conv",k);pintar()});b.setAttribute("aria-pressed",String(verConv===k));s.append(b)}
  const w=mk("div","ru-barra");w.append(mk("span",null,"Convocatorias"),s,mk("span",null,"Tocá un mes para verlo entero."));w.lastChild.style.cssText="font-weight:500;opacity:.8";const n=planes().filter(x=>!x.t.hecho).length;w.append(btn("ag-chip","Planes de cada mes"+(n?" ("+n+")":"")+" ↓",()=>{const s=el.querySelector(".ru-planes");if(s)s.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})}));return w}
/* una convocatoria, chiquita */
function cvBtn(x){const f=fConv(x),pend=X.pendiente(x),cerro=pend&&!X.prox(x),b=btn("ru-cv"+(x.est==="Por decidir"?" duda":"")+(cerro||x.est==="Enviada"?" fue":"")+(x.est==="No quedó"?" no":"")+(x.est==="Quedó"?" quedo":""),null,()=>fichaConv(x.id));
  b.append(mk("em",null,x.est==="Enviada"?"✓":mesK(f)<13?String(+f.slice(8)):+f.slice(8)+"/"+ +f.slice(5,7)),mk("span",null,limpio(x.n)));b.title=x.n+" · "+(cerro?"cerró":x.est)+(x.ok?"":" · fecha estimada");return b}

/* ---------- compu: de izquierda a derecha ---------- */
const IZQ=168,DER=26;let CW=90,DW=130;
const xMes=m=>IZQ+(m-1)*CW;
const xPar=p=>{const m=mesN(p.m);if(m===13)return xMes(13)+18;return xMes(m)+(+p.d?(Math.min(+p.d,diasMes(m))-1)/diasMes(m)*(CW-12)+8:14)};
function horizontal(){const hoja=mk("div","ru-hoja ru-mapa");el.querySelector(".ru-todo").append(hoja);
  const W=Math.max(1080,hoja.clientWidth);CW=(W-IZQ-DER)/(12+1.75);DW=CW*1.75;
  const L=mk("div","ru-lienzo");L.style.width=W+"px";hoja.append(L);
  const ms=mk("div","ru-meses"),ry=mk("div","ru-rayas"),hm=mesHoy();
  for(let m=1;m<=13;m++){const s=btn(m<hm?"ya":"",m===13?"Después":May(CW>104?MESES[m-1]:CORTOS[m-1]),()=>irMes(m),m===13?"Lo que viene después":"Ver todo "+MESES[m-1]);s.style.left=xMes(m)+"px";ms.append(s);const i=mk("i",m===13?"fin":"");i.style.left=xMes(m)+"px";ry.append(i)}
  L.append(ry,ms);
  if(hm>0&&hm<13){const h=mk("i","ru-hoy");h.title="Hoy";h.style.left=xPar({m:hm,d:new Date().getDate()})+"px";const z=mk("div","ru-pasado");z.style.left=xMes(1)+"px";z.style.width=(xPar({m:hm,d:new Date().getDate()})-xMes(1))+"px";L.append(z,h)}
  todasL().forEach((l,i)=>L.append(filaLinea(l,i,W)));
  if(!lineas().length)hoja.append(mk("p","ru-vacio","Todavía no hay líneas. Sumá la primera con «+ Línea»."))}
function filaLinea(l,i,W){const f=mk("section","ru-linea");f.dataset.l=l.id;f.style.setProperty("--c",color(l));f.style.setProperty("--i",i);f.setAttribute("aria-label",l.n||"Línea");
  const nom=btn("ru-nom",l.n||"(sin nombre)",()=>{if(!l.otras)fichaLinea(l)},l.otras?"Convocatorias de otros proyectos":"Cambiar el nombre o el color de la línea");nom.style.maxWidth=(IZQ-26)+"px";f.append(nom);
  const todos=vivas().filter(p=>lin(p.l).id===l.id&&mesN(p.m)>0).sort(orden),ps=todos.filter(p=>!p.det),chicos=todos.filter(p=>p.det);
  /* los puntos no se amontonan: cada uno queda al menos a 20 px del anterior */
  let ant=-1e9;const cs=ps.map(p=>{const x=Math.max(xPar(p),ant+20);ant=x;return {p,x}});
  const aire=mk("div","ru-aire");aire.style.left=xMes(1)+"px";aire.style.width=(CW*12+DW)+"px";if(!l.otras)f.append(aire);
  const via=mk("div","ru-via");f.append(via);
  if(cs.length){const finTr=Math.max(...cs.map(c=>dura(c.p)>mesN(c.p.m)?(dura(c.p)===13?1e6:xMes(dura(c.p)+1)-6):c.x),...chicos.map(xPar));const sigue=cs.some(c=>mesN(c.p.m)===13||dura(c.p)===13);
    const a=Math.min(cs[0].x,...chicos.map(xPar)),z=sigue?xMes(13)+DW-4:finTr;via.classList.toggle("sigue",sigue);via.style.left=a+"px";via.style.width=Math.max(8,z-a)+"px"}
  else if(l.otras)via.remove();
  else{via.className="ru-via nada";via.style.left=xMes(1)+14+"px";via.style.width=CW*12+"px"}
  for(const {p,x} of cs){const h=dura(p);if(h>mesN(p.m)){const z=h===13?xMes(13)+DW-10:xMes(h+1)-6,t=mk("i","ru-tramo "+estado(p));t.style.left=x+"px";t.style.width=(z-x)+"px";f.append(t);if(h<13){const k=mk("i","ru-tope");k.style.left=z+"px";f.append(k)}}}
  /* las etapas chicas son puntos sin texto: se leen al pasar el mouse o en la vista del mes */
  let ult=-1e9;for(const p of chicos){let x=Math.max(xPar(p),ult+13);for(const c of cs)if(Math.abs(c.x-x)<15)x=c.x+15;ult=x;const b=btn("ru-chico "+estado(p),null,()=>abrir(p),(cuandoTx(p)||May(CORTOS[mesN(p.m)-1]||""))+" · "+p.t);b.style.left=x+"px";f.append(b)}
  const un=unidas(),cv=verConv==="no"?[]:convs().filter(x=>lineaConv(x)===l.id&&!un.has(x.id)&&mesK(fConv(x))>0&&(verConv==="todas"||x.imp||x.est==="Quedó"));
  if(cv.length){const g=mk("div","ru-convs");g.style.left=xMes(1)+"px";g.style.gridTemplateColumns="repeat(12,"+CW+"px) "+DW+"px";for(let m=1;m<=13;m++){const c=mk("div");for(const x of cv.filter(x=>mesK(fConv(x))===m).sort((a,b)=>fConv(a)<fConv(b)?-1:1))c.append(cvBtn(x));g.append(c)}
    /* si el mes de al lado está vacío, los nombres usan ese lugar */
    [...g.children].forEach((c,i)=>{const n=g.children[i+1];if(n&&!n.children.length&&c.children.length)c.style.width="190%"});
    f.append(g);f._g=g}
  f._cs=cs.map(({p,x})=>{const b=btn("ru-par "+estado(p),null,()=>{if(b._no){b._no=false;return}abrir(p)});b.append(mk("i","ru-pto "+estado(p)));const cu=cuandoTx(p);if(cu)b.append(mk("em",null,cu));b.append(mk("b",null,p.t));if(p.x)b.append(mk("small",null,p.x));
    b.setAttribute("aria-label",[p.t,mesN(p.m)===13?"después de "+anio():MESES[mesN(p.m)-1],NOM_E[estado(p)]].join(", "));
    const sg=cs.find(c=>c.x>x),ds=sg?sg.x-x:1e9,w=Math.min(Math.max(150,CW*1.9),W-x-4,ds>=122?ds-8:1e9);b.style.left=x+"px";b.style.width=w+"px";if(!p._f)arrastrable(b,p);const palo=mk("i","ru-palo");palo.style.left=x+"px";f.append(palo,b);return {b,palo,x,w}});
  /* tocar un lugar vacío de la línea suma una parada en ese mes */
  let mas=null;const mesDe=e=>{const r=f.getBoundingClientRect();return Math.max(1,Math.min(13,Math.floor((e.clientX-r.left-IZQ)/CW)+1))};
  aire.onpointermove=e=>{if(arr||e.pointerType!=="mouse")return;if(!mas){mas=mk("i","ru-mas","+");f.append(mas)}mas.style.left=(e.clientX-f.getBoundingClientRect().left)+"px"};
  aire.onpointerleave=()=>{if(mas){mas.remove();mas=null}};
  aire.onclick=e=>ficha({l:l.id,m:mesDe(e),e:"definir"},true);
  return f}
/* de derecha a izquierda: cada texto va más abajo que todos los de su derecha con los que se cruza; así los palitos nunca cruzan un texto */
const l0=f=>f.dataset.l===OTRAS;
function acomodar(){for(const f of el.querySelectorAll(".ru-linea")){const puestos=[];let max=60;
    for(const c of [...f._cs].reverse()){const h=c.b.offsetHeight;let y=44;for(const q of puestos)if(c.x-4<q.x+q.w&&c.x+c.w>q.x-4)y=Math.max(y,q.y+q.h);
      puestos.push({x:c.x,w:c.w,y,h});c.b.style.top=y+"px";c.b.querySelector(".ru-pto").style.top=(21-y)+"px";c.palo.style.height=Math.max(0,y+14-34)+"px";max=Math.max(max,y+h)}
    if(!f._cs.length&&f._g)max=l0(f)?8:44;
    if(f._g){f._g.style.top=max+"px";max+=f._g.offsetHeight+6}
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
function vertical(){const T=el.querySelector(".ru-todo"),hoja=mk("div","ru-hoja"),ls=todasL(),un=unidas();T.append(hoja);
  const ns=mk("div","ru-nombres");for(const l of ls){const b=btn("ru-nom",l.n||"(sin nombre)",()=>{if(!l.otras)fichaLinea(l)},l.otras?"Convocatorias de otros proyectos":"Cambiar el nombre o el color de la línea");b.style.setProperty("--c",color(l));ns.append(b)}hoja.append(ns);
  const V=mk("div","ru-vert"),paso=ls.length>8?9:12,gx=i=>16+i*paso,ancho=gx(ls.length-1)+22;hoja.append(V);
  const conv=verConv==="no"?[]:convs().filter(x=>!un.has(x.id)&&mesK(fConv(x))>0&&(verConv==="todas"||x.imp||x.est==="Quedó")).map(x=>{const k=fConv(x),m=mesK(k);return {id:"c"+x.id,l:lineaConv(x),m,...(m<13?{d:+k.slice(8)}:{}),t:(X.pendiente(x)?"Mandar a ":"")+limpio(x.n),x:x.est==="Por mandar"?"":x.est,e:X.pendiente(x)?x.est==="Por mandar"&&X.prox(x)?"firme":"definir":"hecho",_c:x}});
  const fondo=vivas().filter(p=>mesN(p.m)>0),ps=[...fondo.filter(p=>!p.det),...conv].sort((a,b)=>orden(a,b)||ls.findIndex(l=>l.id===a.l)-ls.findIndex(l=>l.id===b.l)),hm=mesHoy();let mes=0;const marcas=ls.map(()=>[]);
  for(const p of ps){const m=mesN(p.m);if(m!==mes){mes=m;const h=mk("div","ru-vmes"+(m<hm?" ya":""),m===13?"Después de "+anio():May(MESES[m-1])+(m===hm?" · ahora":""));h.style.paddingLeft=ancho+"px";V.append(h);const nd=fondo.filter(p=>p.det&&mesN(p.m)===m).length;const vm=btn("ru-vermes","Ver el mes entero"+(nd?" ("+nd+(nd===1?" etapa más)":" etapas más)"):""),()=>irMes(m));if(m<13){vm.style.marginLeft=ancho+"px";V.append(vm)}}
    const l=lin(p.l),i=Math.max(0,ls.findIndex(x=>x.id===l.id)),b=btn("ru-fila "+estado(p),null,()=>p._c?fichaConv(p._c.id):abrir(p));b.style.paddingLeft=ancho+"px";b.style.setProperty("--c",color(l));
    const pt=mk("i","ru-pto "+estado(p)),hi=mk("i","ru-hilo");pt.style.left=gx(i)+"px";hi.style.left=gx(i)+"px";hi.style.width=(ancho-gx(i)-7)+"px";const cu=cuandoTx(p,true);
    const s=mk("small");s.append(mk("em",null,l.n+(cu?" · "+cu:"")));if(p.x)s.append(mk("br"),p.x);b.append(hi,pt,mk("b",null,p.t),s);V.append(b);marcas[i].push({b,p})}
  if(!ps.length)V.append(mk("p","ru-vacio","Todavía no hay paradas con fecha."));
  marcas.forEach((ms,i)=>{if(!ms.length)return;const a=ms[0].b.offsetTop+16,u=ms[ms.length-1],sigue=ms.some(x=>mesN(x.p.m)===13||dura(x.p)===13);
    const v=mk("i","ru-vvia"+(sigue?" sigue":""));v.style.setProperty("--c",color(ls[i]));v.style.left=gx(i)+"px";v.style.top=a+"px";v.style.height=Math.max(6,(sigue?V.offsetHeight-12:u.b.offsetTop+16)-a)+"px";V.prepend(v)})}

/* ---------- abajo: lo que no tiene fecha y lo que querés del año ---------- */
function abajo(){const T=el.querySelector(".ru-todo"),g=mk("div","ru-abajo"),a=mk("section");T.append(g);g.append(a);a.append(mk("h2",null,"Sin fecha todavía"));
  const h=mk("div","ru-hoja ru-sin");a.append(h);const enviadas=convs().filter(x=>(x.est==="Enviada"||x.est==="Quedó")&&mesK(fConv(x))<=0&&!paradas().some(p=>p.cv===x.id)&&mesK(x.ea)<=0).map(x=>({id:"c"+x.id,l:lineaConv(x),m:0,t:limpio(x.n),x:x.est==="Enviada"?"Enviada, falta que contesten":x.est,e:"definir",_x:x,_auto:true,_f:true}));const ss=[...vivas().filter(p=>mesN(p.m)===0),...enviadas].sort((x,y)=>lineas().findIndex(l=>l.id===x.l)-lineas().findIndex(l=>l.id===y.l));
  for(const p of ss){const l=lin(p.l),b=btn("ru-suelta "+estado(p),null,()=>{if(b._no){b._no=false;return}abrir(p)});b.style.setProperty("--c",color(l));const s=mk("span");s.append(mk("b",null,p.t));if(p.x)s.append(mk("small",null,p.x));b.append(mk("i","ru-pto "+estado(p)),s,mk("i",null,l.n));if(!p._f)arrastrable(b,p);h.append(b)}
  if(!ss.length)h.append(mk("p","ru-vacio","Todo tiene su mes."));
  const L=R.lista?lista(R.lista):null,its=((L&&L.lista)||[]).filter(t=>t&&(t.v||t.tt||"").trim());if(!its.length){g.classList.add("una");return}
  const b=mk("section");g.append(b);b.append(mk("h2",null,"Lo que quiero de este año"));const q=mk("div","ru-hoja ru-quiero");q.title="Sale de tu lista «"+((L.titulo||"").trim()||"sin nombre")+"»";
  its.forEach((t,i)=>{const v=(t.v||t.tt).trim();if(i){const s=mk("span",null," · ");s.style.setProperty("--c",COLORES[i%7]);q.append(s)}q.append(t.hecho?mk("s",null,v):v)});b.append(q)}

/* ---------- un mes entero: todo lo de cada línea, día por día ---------- */
function irMes(m){mesVer=m;pintar();el.scrollTop=0}
function vistaMes(){const T=el.querySelector(".ru-todo"),m=mesVer,hm=mesHoy(),hoyD=new Date().getDate();
  const b=mk("div","ru-barra"),nom=m===13?"Después de "+anio():May(MESES[m-1]);b.append(btn("ag-chip","← El año",()=>irMes(0)),btn("ag-chip","‹",()=>irMes(Math.max(1,m-1)),"Mes anterior"),mk("h2",null,nom),btn("ag-chip","›",()=>irMes(Math.min(13,m+1)),"Mes siguiente"));b.children[1].disabled=m===1;b.children[3].disabled=m===13;if(hm>0&&hm<13&&hm!==m)b.append(btn("ag-chip","Este mes",()=>irMes(hm)));T.append(b);
  const g=mk("div","ru-cartas"),un=unidas(),vs=vivas();T.append(g);let algo=m<13;if(m<13)g.append(cartaPlanMes(m));
  for(const l of todasL()){const ps=vs.filter(p=>lin(p.l).id===l.id&&(mesN(p.m)===m||(mesN(p.m)>0&&mesN(p.m)<m&&dura(p)>=m))).sort((a,b)=>(mesN(a.m)<m?0:+a.d||0)-(mesN(b.m)<m?0:+b.d||0));
    const cv=convs().filter(x=>lineaConv(x)===l.id&&!un.has(x.id)&&mesK(fConv(x))===m).sort((a,b)=>fConv(a)<fConv(b)?-1:1);
    const ev=convs().filter(x=>lineaConv(x)===l.id&&x.est==="Enviada"&&mesK(x.ea)===m&&!paradas().some(p=>p.cv===x.id&&p.ro==="evento"));
    if(!ps.length&&!cv.length&&!ev.length)continue;algo=true;const c=mk("section","ru-carta");c.style.setProperty("--c",color(l));c.append(mk("h3",null,l.n));
    const raya=(n,ya)=>{if(m!==hm||ya.v||!(n>hoyD))return;ya.v=true;c.append(mk("div","ru-hoyfila","Hoy "+hoyD+"/"+m))};
    const fin=ya=>{if(m===hm&&!ya.v){ya.v=true;c.append(mk("div","ru-hoyfila","Hoy "+hoyD+"/"+m))}};
    if(ps.length){const ya={v:false};for(const p of ps){const antes=mesN(p.m)<m;raya(antes?0:+p.d||0,ya);const r=btn("ru-ren "+estado(p),null,()=>abrir(p)),t=mk("span");t.append(mk("b",null,p.t));const h=dura(p)>mesN(p.m)?(dura(p)===13?"Sigue el otro año":"Hasta "+MESES[dura(p)-1]):"";const s=[h,p.x].filter(Boolean).join(" · ");if(s)t.append(mk("small",null,s));
        r.append(mk("em",null,!antes&&+p.d&&m<13?+p.d+"/"+m:""),mk("i","ru-pto "+estado(p)),t);c.append(r)}fin(ya)}
    if(cv.length||ev.length){c.append(mk("h4",null,"Convocatorias"));const ya={v:false};
      for(const x of cv){const k=fConv(x),pend=X.pendiente(x);raya(+k.slice(8),ya);const r=btn("ru-ren"+(x.est==="Por decidir"?" duda":"")+(x.est==="No quedó"?" no":""),null,()=>fichaConv(x.id)),t=mk("span");t.append(mk("b",null,x.n));
        t.append(mk("small",null,[pend&&!X.prox(x)?"Cerró":x.est,x.imp?"importante":"",x.ok?"":"fecha estimada",l.otras?x.pn:"",x.c&&x.c!==k&&pend?"cierre final "+ +x.c.slice(8)+"/"+ +x.c.slice(5,7):""].filter(Boolean).join(" · ")));
        r.append(mk("em",null,+k.slice(8)+"/"+ +k.slice(5,7)),mk("i","ru-rombo"+(pend?"":" lleno")),t);c.append(r)}
      for(const x of ev){const r=btn("ru-ren",null,()=>fichaConv(x.id)),t=mk("span");t.append(mk("b",null,x.n),mk("small",null,"Enviada. Se hace: "+x.ev));r.append(mk("em",null,""),mk("i","ru-rombo lleno"),t);c.append(r)}}
    if(!l.otras)c.append(btn("ru-masp","+ Parada",()=>ficha({l:l.id,m,e:"definir"},true)));g.append(c)}
  if(!algo)g.append(mk("p","ru-frase","Todavía no hay nada anotado en este mes."))}

/* ---------- una convocatoria: es la misma ficha del módulo «Festivales y convocatorias» ---------- */
function fichaConv(id){const x0=X.convs().find(x=>x.id===id);if(!x0)return;
  abrirModal(color(lin(lineaConv(x0))),f=>{f.setAttribute("aria-label",x0.n);
    const llenar=()=>{const todas=X.convs(),x=todas.find(y=>y.id===id);if(!x){cerrarModal();return}const pie=mk("div","ru-pie");pie.style.justifyContent="flex-end";pie.append(btn("ag-si","Listo",cerrarModal));
      const f0=fConv(x),h=mk("div");h.append(mk("h3",null,x.n),mk("p","ru-sigue",[x.pn||"",f0&&X.pendiente(x)?(X.prox(x)?"mandar antes del ":"cerró el ")+ +f0.slice(8)+"/"+ +f0.slice(5,7):""].filter(Boolean).join(" · ")));f.replaceChildren(h,X.detalle(x,todas),pie)};
    llenar();f.addEventListener("click",e=>{if(e.target.closest(".fs-det button"))setTimeout(()=>{if(modal&&modal.contains(f))llenar()},0)})})}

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
    const x0=d.cv&&X.convs().find(c=>c.id===d.cv);
    const cd=mk("div","ru-campo","¿Dónde se ve?");let det=!!p.det;cd.append(opciones([{v:false,t:"En el año"},{v:true,t:"Solo en el mes"}],det,v=>{det=v}));
    const ce=mk("div","ru-campo","¿Cómo está?");ce.append(opciones(Object.keys(NOM_E).map(k=>({v:k,t:NOM_E[k]})),d.e,v=>{d.e=v}));
    const ok=()=>{const v=t.value.replace(/\s+/g," ").trim();if(!v){t.focus();return}const mm=+m.value,o={id:p.id||nid(),l:d.l,m:mm,t:v,e:d.e};if(p.cv){o.cv=p.cv;o.ro=p.ro}if(p.pl)o.pl=p.pl;if(p.pm)o.pm=p.pm;if(det)o.det=true;if(p.mano)o.mano=p.mano;
      if(mm>0&&mm<13){const n=Math.round(+di.value);if(n>=1)o.d=Math.min(n,diasMes(mm));if(+h.value>mm)o.h=+h.value}const dx=x.value.trim();if(dx)o.x=dx;
      cerrarModal();if(o.pl&&(o.e==="hecho")!==(p.e==="hecho"))tildarPlanes(o,o.e==="hecho");cambiar(n=>{const i=n.paradas.findIndex(q=>q.id===o.id);if(i<0)n.paradas.push(o);else n.paradas[i]=o})};
    t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();ok()}};x.onkeydown=di.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();ok()}};
    const pie=mk("div","ru-pie");if(!nueva)pie.append(borrador("Borrar",()=>{cerrarModal();cambiar(n=>{n.paradas=n.paradas.filter(q=>q.id!==p.id)})}));else pie.style.justifyContent="flex-end";
    pie.append(btn("ag-no","Cancelar",cerrarModal),btn("ag-si",nueva?"Sumar":"Guardar",ok));
    if(x0){const s=mk("p","ru-sigue","Sigue a la convocatoria «"+x0.n+"» ("+x0.est.toLowerCase()+"): "+(d.ro==="respuesta"?"se tilda sola cuando marcás si quedó.":"la fecha y el estado cambian solos con ella."));const ir=btn("ag-tag","Abrir la convocatoria",()=>fichaConv(x0.id));ir.style.justifySelf="start";f.append(t,s,ir,campo("Detalle",x),cl,cd,pie)}
    else f.append(t,tres,campo("Detalle",x),cl,ce,cd,pie);if(nueva||!celu)setTimeout(()=>{t.focus();t.setSelectionRange(t.value.length,t.value.length)},30)})}
function fichaLinea(l){const nueva=!l;const usados=lineas().map(color);let c=l?color(l):COLORES.find(x=>!usados.includes(x))||COLORES[7];
  abrirModal(c,f=>{f.setAttribute("aria-label",nueva?"Línea nueva":"Cambiar la línea");const t=mk("input");t.type="text";t.value=l?l.n:"";t.placeholder="Un proyecto, el rental, vos…";
    const cc=mk("div","ru-campo","Color");cc.append(opciones([...new Set([...COLORES,c])].map(x=>({v:x,t:"Color",c:x,cl:"ru-color"})),c,v=>{c=v;f.style.setProperty("--c",v)}));
    const ok=()=>{const v=t.value.trim();if(!v){t.focus();return}cerrarModal();cambiar(n=>{const q=l&&n.lineas.find(y=>y.id===l.id);if(q){q.n=v;q.c=c}else n.lineas.push({id:nid(),n:v,c})})};t.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();ok()}};
    const pie=mk("div","ru-pie");if(!nueva){const n=paradas().filter(p=>p.l===l.id).length;pie.append(borrador(n?"Borrar con sus "+n+" paradas":"Borrar",()=>{cerrarModal();cambiar(z=>{z.lineas=z.lineas.filter(y=>y.id!==l.id);z.paradas=z.paradas.filter(p=>p.l!==l.id)})}))}else pie.style.justifyContent="flex-end";
    pie.append(btn("ag-no","Cancelar",cerrarModal),btn("ag-si",nueva?"Sumar":"Guardar",ok));f.append(campo("Nombre de la línea",t),cc,pie);setTimeout(()=>t.focus(),30)})}

function pintar(){if(!visible||arr)return;const fr=el.querySelector(".ru-frase[contenteditable=true]");if(fr)return;
  const y=el.scrollTop,mp=el.querySelector(".ru-mapa"),x=mp?mp.scrollLeft:0,T=mk("div","ru-todo");el.replaceChildren(T);
  if(!R){T.append(mk("p","ru-vacio","Cargando…"));return}
  T.append(cabecera(),avance());if(mesVer){vistaMes();el.scrollTop=y;return}T.append(botonConv());if(celu||el.clientWidth<=720)vertical();else{horizontal();acomodar();if(!entro){entro=true;T.classList.add("ru-entra");setTimeout(()=>T.classList.remove("ru-entra"),2200)}}
  T.append(cartasPlanes());abajo();el.scrollTop=y;const m2=el.querySelector(".ru-mapa");if(m2)m2.scrollLeft=x}
let tR=0,anchoAnt=0;addEventListener("resize",()=>{clearTimeout(tR);tR=setTimeout(()=>{if(visible&&el.clientWidth!==anchoAnt){anchoAnt=el.clientWidth;pintar()}},120)});
/* a medianoche (o al volver a la pestaña otro día) el año avanza solo */
const otroDia=()=>{const h=new Date().toDateString();if(h!==dia&&visible&&!document.hidden){dia=h;pintar()}};setInterval(otroDia,60e3);document.addEventListener("visibilitychange",otroDia);
try{document.fonts.ready.then(()=>pintar())}catch(_){}
return {el,datos(r){if(JSON.stringify(r)===JSON.stringify(R))return;R=r;pintar()},hay:()=>!!R,ver(si,enCelu){celu=!!enCelu;if(si===visible&&si){pintar();return}visible=si;if(si){entro=false;mesVer=0;anchoAnt=el.clientWidth;pintar()}else cerrarModal()},pintar};
};
