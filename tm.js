/* Top Manage shared runtime: theme (Dark/Light, remembered) + shared data store (IndexedDB, stays on this device). */
(function(){
var root=document.documentElement,TH="tm-theme";
function getTheme(){var t=null;try{t=localStorage.getItem(TH)}catch(e){}return t==="light"?"light":"dark"}
function fav(t){var l=document.getElementById('tm-fav');if(!l){l=document.createElement('link');l.id='tm-fav';l.rel='icon';l.type='image/svg+xml';(document.head||root).appendChild(l)}l.href=t==='light'?'favicon-light.svg':'favicon-dark.svg'}
function setTheme(t){fav(t);root.setAttribute("data-theme",t);try{localStorage.setItem(TH,t)}catch(e){}var m=document.querySelector('meta[name=theme-color]');if(m)m.content=t==="light"?"#fcfdf8":"#0d1a2b";var b=document.getElementById("tm-theme-btn");if(b)b.innerHTML=icon(t)}
function icon(t){return t==="light"
 ?'<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
 :'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'}
root.setAttribute("data-theme",getTheme());fav(getTheme());
var LOGO='<img class="tm-mk tm-mk-d" src="logo-dark.svg" alt="" width="36" height="36"><img class="tm-mk tm-mk-l" src="logo-light.svg" alt="" width="36" height="36">Top Manage';
var LG="ar";try{LG=localStorage.getItem("tm-lang")==="en"?"en":"ar"}catch(e){}
function tt(a,e){return LG==="en"?e:a}
function applyLang(){if(LG!=="en")return;root.lang="en";root.dir="ltr";var q=document.querySelectorAll("[data-en]");for(var i=0;i<q.length;i++)q[i].innerHTML=q[i].getAttribute("data-en")}
function bar(opts){
 if(opts&&opts.lang){applyLang();if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",applyLang)}
 if(document.getElementById("tm-bar"))return document.getElementById("tm-bar");
 var d=document.createElement("div");d.id="tm-bar";d.className="tm-bar";
 d.innerHTML='<div class="tm-bar-in"><a class="tm-logo" href="'+(opts&&opts.home||"index.html")+'">'+LOGO+'</a><div class="tm-slot" id="tm-slot"></div><button class="tm-btn tm-ic" id="tm-theme-btn" type="button" aria-label="Theme"></button>'+(opts&&opts.lang?'<button class="tm-btn tm-ic" id="tm-lang-btn" type="button" aria-label="Language" style="font-weight:700;font-size:.85rem">'+(LG==="en"?"\u0639":"EN")+'</button>':"")+'</div>';
 sideBar();
 if(opts&&opts.crumbs){var c=document.createElement("div");c.className="tm-crumbs";c.innerHTML=opts.crumbs.map(function(x,i){var t=LG==="en"?x[1]:x[0];return (i?'<span class="sep">/</span>':"")+(x[2]?'<a href="'+x[2]+'">'+t+'</a>':'<b class="cur">'+t+'</b>')}).join("");d.appendChild(c)}
 document.body.insertBefore(d,document.body.firstChild);
 var b=d.querySelector("#tm-theme-btn");b.innerHTML=icon(getTheme());
 b.addEventListener("click",function(){setTheme(getTheme()==="dark"?"light":"dark")});
 var lb=d.querySelector("#tm-lang-btn");if(lb)lb.addEventListener("click",function(){try{localStorage.setItem("tm-lang",LG==="en"?"ar":"en")}catch(e){}location.reload()});
 window.addEventListener("storage",function(e){if(e.key===TH){root.setAttribute("data-theme",getTheme());fav(getTheme())}});
 return d}
function copyright(){if(document.getElementById("tm-copy"))return;var c=document.createElement("div");c.id="tm-copy";c.lang="en";c.dir="ltr";c.style.cssText="text-align:center;font-size:.8rem;color:var(--muted);padding:22px 12px 28px;letter-spacing:.2px";c.innerHTML="<div>Made with all \uD83D\uDC95 by <a href=\"https://baselgehad.github.io/\" target=\"_blank\" rel=\"noopener\" style=\"color:inherit;text-decoration:underline\">Bassel Gehad</a></div><div>\u00A9 2026. All rights reserved.</div>";document.body.appendChild(c);var raf=0,fit=function(){raf=0;c.style.marginTop="0px";var sp=window.innerHeight-(c.getBoundingClientRect().bottom+window.pageYOffset);c.style.marginTop=(sp>0?sp:0)+"px"},q=function(){if(!raf)raf=requestAnimationFrame(fit)};window.addEventListener("resize",q);window.addEventListener("load",q);window.addEventListener("hashchange",q);try{new MutationObserver(q).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class","hidden"]})}catch(e){}q()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",copyright);else copyright();
/* ---- shared store ---- */
var DB="top-manage",ST="files";
function open(){return new Promise(function(res,rej){var r=indexedDB.open(DB,1);r.onupgradeneeded=function(){r.result.createObjectStore(ST,{keyPath:"name"})};r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)}})}
function tx(mode,fn){return open().then(function(db){return new Promise(function(res,rej){var t=db.transaction(ST,mode),s=t.objectStore(ST),out=fn(s);t.oncomplete=function(){res(out&&out.result!==undefined?out.result:out)};t.onerror=function(){rej(t.error)};t.onabort=function(){rej(t.error)}})})}
var bc=null;try{bc=new BroadcastChannel("tm-store")}catch(e){}
var listeners=[];
function changed(){listeners.forEach(function(f){try{f()}catch(e){}});if(bc)try{bc.postMessage(1)}catch(e){}}
if(bc)bc.onmessage=function(){listeners.forEach(function(f){try{f()}catch(e){}})};
function readBuf(file){if(file.arrayBuffer)return file.arrayBuffer().catch(fr);return fr();function fr(){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result)};r.onerror=function(){rej(r.error||new Error("read"))};r.readAsArrayBuffer(file)})}}
function toFile(x){var parts=x.buf?[x.buf]:[x.blob];return new File(parts,x.name,{type:x.type,lastModified:x.lastModified})}
var store={
 onchange:function(f){listeners.push(f)},
 /* metadata only: name,size,type,added,lastModified */
 list:function(){return tx("readonly",function(s){return s.getAll()}).then(function(a){return a.map(function(x){var sz=x.buf?x.buf.byteLength:(x.blob?x.blob.size:x.size);return{name:x.name,size:sz,type:x.type,added:x.added,lastModified:x.lastModified}}).sort(function(a,b){return b.added-a.added})})},
 /* bytes are copied into an ArrayBuffer (not a Blob reference), then read back and verified, so an old phone browser can't silently lose the file */
 put:function(file){return readBuf(file).then(function(buf){var rec={name:file.name,size:buf.byteLength,type:file.type||"",lastModified:file.lastModified||Date.now(),added:Date.now(),buf:buf};return tx("readwrite",function(s){return s.put(rec)}).then(function(){return tx("readonly",function(s){return s.get(file.name)})}).then(function(back){if(!back||!back.buf||back.buf.byteLength!==buf.byteLength)throw new Error("verify");try{store.persist()}catch(e){}changed()})})},
 get:function(name){return tx("readonly",function(s){return s.get(name)}).then(function(x){return x?toFile(x):null})},
 files:function(){return tx("readonly",function(s){return s.getAll()}).then(function(a){return a.map(toFile)})},
 remove:function(name){return tx("readwrite",function(s){return s.delete(name)}).then(function(){changed()})},
 clear:function(){return tx("readwrite",function(s){return s.clear()}).then(function(){changed()})},
 persist:function(){try{return navigator.storage&&navigator.storage.persist?navigator.storage.persist():Promise.resolve(false)}catch(e){return Promise.resolve(false)}},
 usage:function(){try{return navigator.storage&&navigator.storage.estimate?navigator.storage.estimate():Promise.resolve(null)}catch(e){return Promise.resolve(null)}}
};
/* ---- drag & drop: TM.drop(el, onFiles) turns any element into a drop zone; TM.dropInput(zone, input) wires one to a hidden file input (tap still opens the picker) ---- */
function drop(el,onFiles){
 if(!el||el._tmDz)return;el._tmDz=1;
 function over(e){e.preventDefault();e.stopPropagation();el.classList.add('dz-on')}
 function off(e){e.preventDefault();e.stopPropagation();el.classList.remove('dz-on')}
 el.addEventListener('dragenter',over);el.addEventListener('dragover',over);
 el.addEventListener('dragleave',off);el.addEventListener('drop',off);
 el.addEventListener('drop',function(e){var fs=e.dataTransfer&&e.dataTransfer.files;if(fs&&fs.length)onFiles(fs)});
}
function dropInput(zone,input){
 drop(zone,function(fs){try{input.files=fs}catch(e){}input.dispatchEvent(new Event('change'))});
 zone.addEventListener('click',function(){input.click()});
}

/* ---- shared left tool rail (wide screens only; the CSS hides it below 1100px) ---- */
var SIDE=[
 {href:"index.html",en:"Home",ar:"\u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629",files:["index.html",""],
  ic:'<path d="M3 10.7 12 3l9 7.7"/><path d="M5.6 9.8V21h12.8V9.8"/>',
  subs:[{en:"Tools",ar:"\u0627\u0644\u0623\u062f\u0648\u0627\u062a",href:"index.html#tools"},{en:"Data Files",ar:"\u0645\u0644\u0641\u0627\u062a \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a",href:"index.html#data"},{en:"Dashboard",ar:"\u0644\u0648\u062d\u0629 \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a",href:"index.html#dashboard"}]},
 {href:"navisworks.html",en:"Navisworks",ar:"Navisworks",files:["navisworks.html","TP_selectionset_tool.html","TP_selectionset_spool.html","TP_selectionset_spoolpath.html"],
  ic:'<path d="M12 2.6 21 7.3v9.4L12 21.4 3 16.7V7.3z"/><path d="M12 12l9-4.7M12 12v9.4M12 12 3 7.3"/>',
  subs:[{en:"By System Path",ar:"\u0628\u062d\u0633\u0628 \u0627\u0644\u0645\u0633\u0627\u0631",href:"TP_selectionset_tool.html"},
        {en:"By Spool Name",ar:"\u0628\u0627\u0633\u0645 \u0627\u0644\u0627\u0633\u0628\u0648\u0644",href:"TP_selectionset_spool.html"},
        {en:"Spool Name + System Path",ar:"\u0627\u0633\u0645 \u0627\u0644\u0627\u0633\u0628\u0648\u0644 + \u0627\u0644\u0645\u0633\u0627\u0631",href:"TP_selectionset_spoolpath.html"}]},
 {href:"TP_monitor_tool_no_index.html",en:"TP Dashboard",ar:"TP Dashboard",files:["TP_monitor_tool_no_index.html"],
  ic:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  subs:[{en:"Files",ar:"\u0627\u0644\u0645\u0644\u0641\u0627\u062a",href:"TP_monitor_tool_no_index.html#filesCard"},{en:"Circuit number",ar:"\u0631\u0642\u0645 \u0627\u0644\u062f\u0627\u0626\u0631\u0629",href:"TP_monitor_tool_no_index.html#circ"}]},
 {href:"TP_wasla.html",en:"Find",ar:"Find",files:["TP_wasla.html"],
  ic:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  subs:[{en:"Barcode",ar:"\u0628\u0627\u0631\u0643\u0648\u062f",focus:"f1"},{en:"ISO",ar:"\u0627\u064a\u0632\u0648",focus:"f2"},{en:"Test Pack",ar:"Test Pack",focus:"f3"}]},
 {href:"TP_pdf2xlsx.html",en:"PDF to Excel",ar:"PDF to Excel",files:["TP_pdf2xlsx.html"],
  ic:'<path d="M6 2h8l4 4v6M6 2v20h6"/><path d="M14 2v4h4"/><rect x="13" y="14" width="9" height="8" rx="1"/><path d="M13 18h9M17.5 14v8"/>'}
];
function sideBar(){
 if(document.getElementById("tm-side"))return;
 var lg=(window.TM&&TM.lang)||"ar";
 var here=location.pathname.split("/").pop()||"index.html";
 var n=document.createElement("nav");n.id="tm-side";n.className="tm-side";n.setAttribute("aria-label","Tools");
 n.innerHTML=SIDE.map(function(it){
  var on=((it.files||[]).indexOf(here)>=0)?" on":"";
  var lab=(lg==="en")?it.en:(it.ar||it.en);
  var sub="";
  if(it.subs)sub='<div class="tm-sub" role="menu">'+it.subs.map(function(s2){var sl=(lg==="en")?s2.en:(s2.ar||s2.en);
   return '<a role="menuitem" href="'+(s2.href||it.href)+'"'+(s2.focus?' data-focus="'+s2.focus+'"':'')+'>'+sl+'</a>'}).join("")+'</div>';
  return '<div class="tm-side-it"><a class="tm-side-a'+on+'" href="'+it.href+'" title="'+lab+'"><svg viewBox="0 0 24 24">'+it.ic+'</svg><span>'+lab+'</span></a>'+sub+'</div>'}).join("");
 document.body.appendChild(n);
 n.addEventListener("mouseover",function(e){var w=e.target.closest?e.target.closest(".tm-side-it"):null;if(!w)return;var f=w.querySelector(".tm-sub");if(!f)return;
  var r=w.getBoundingClientRect(),est=f.children.length*35+14;f.style.top=Math.max(8,Math.min(r.top,window.innerHeight-est-8))+"px";
  [].forEach.call(f.querySelectorAll("a[data-focus]"),function(a){var inp=document.getElementById(a.getAttribute("data-focus"));a.classList.toggle("on",!!(inp&&inp.value))})});
 n.addEventListener("click",function(e){var a=e.target.closest?e.target.closest("a[data-focus]"):null;if(!a)return;var inp=document.getElementById(a.getAttribute("data-focus"));if(!inp)return;
  e.preventDefault();window.scrollTo(0,0);inp.focus()});
}

window.TM={tt:tt,lang:LG,getTheme:getTheme,setTheme:setTheme,bar:bar,store:store,drop:drop,dropInput:dropInput,sideBar:sideBar};
})();
