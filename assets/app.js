const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let LANG=localStorage.getItem('renametools-lang')||'ko';
function applyLang(){document.documentElement.lang=LANG;$$('[data-ko]').forEach(e=>{e.textContent=LANG==='ko'?e.dataset.ko:e.dataset.en});$$('[data-ph-ko]').forEach(e=>{e.placeholder=LANG==='ko'?e.dataset.phKo:e.dataset.phEn});const b=$('#langBtn');if(b)b.textContent=LANG==='ko'?'EN':'한국어';localStorage.setItem('renametools-lang',LANG)}
document.addEventListener('DOMContentLoaded',()=>{applyLang();const b=$('#langBtn');if(b)b.onclick=()=>{LANG=LANG==='ko'?'en':'ko';applyLang();document.dispatchEvent(new Event('langchange'))}});
const T=(ko,en)=>LANG==='ko'?ko:en;
function fmt(n){if(n<1024)return n+' B';if(n<1048576)return (n/1024).toFixed(1)+' KB';return (n/1048576).toFixed(2)+' MB'}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function setStatus(msg,cls=''){const s=$('#status');if(s){s.textContent=msg;s.className='status '+cls}}
/* ZIP expansion: .zip -> contained files of any type, flattened */
async function expandFiles(list){
  const out=[];
  for(const f of list){
    if(/\.zip$/i.test(f.name)||f.type==='application/zip'){
      const zip=await JSZip.loadAsync(f);
      for(const path of Object.keys(zip.files)){
        const entry=zip.files[path]; if(entry.dir)continue;
        const name=path.split('/').pop(); if(!name||path.includes('__MACOSX'))continue;
        const buf=await entry.async('arraybuffer');
        out.push(new File([buf],name,{type:'application/octet-stream'}));
      }
    }else out.push(f);
  }
  return out;
}
async function busy(fn){const btn=$('#runBtn');if(btn)btn.disabled=true;setStatus(T('처리 중… 브라우저 안에서만 작업해요.','Working… everything stays in your browser.'));
  try{await fn();setStatus(T('완료! 다운로드가 시작됐어요.','Done! Your download has started.'),'ok')}
  catch(e){console.error(e);setStatus(T('오류: ','Error: ')+e.message,'err')}
  finally{if(btn)btn.disabled=false}}

/* Batch rename naming rules */
function splitExt(name){
  const i=name.lastIndexOf('.');
  if(i<=0)return {base:name,ext:''};
  return {base:name.slice(0,i),ext:name.slice(i)};
}
function sanitizeBase(s){
  return String(s).replace(/[\/\\:*?"<>|\u0000-\u001f]/g,'').replace(/^[ ]+/,'').replace(/[. ]+$/,'');
}
function applyCase(s,mode){
  if(mode==='lower')return s.toLowerCase();
  if(mode==='upper')return s.toUpperCase();
  if(mode==='title')return s.toLowerCase().replace(/(^|[\s_-]+)(\p{L})/gu,(m,sep,ch)=>sep+ch.toUpperCase());
  return s;
}
/* opts: mode 'number'|'keep', prefix, suffix, separator, start, digits,
   find, replace, caseMode 'none'|'lower'|'upper'|'title', addNumber (keep mode).
   Extension is preserved as-is. Duplicate results get -2, -3, … */
function buildRenamedNames(names,opts){
  const o=Object.assign({mode:'number',prefix:'',suffix:'',separator:'_',start:1,digits:1,find:'',replace:'',caseMode:'none',addNumber:false},opts||{});
  const start=Math.max(0,Math.floor(+o.start)||0);
  const digits=Math.min(6,Math.max(1,Math.floor(+o.digits)||1));
  const join=parts=>parts.filter(p=>p!=='').join(o.separator);
  const raw=names.map((name,i)=>{
    const {base:origBase,ext}=splitExt(name);
    const num=String(start+i).padStart(digits,'0');
    let base;
    if(o.mode==='keep'){
      let b=origBase;
      if(o.find)b=b.split(o.find).join(o.replace);
      b=applyCase(b,o.caseMode);
      base=join([o.prefix,b,o.addNumber?num:'',o.suffix]);
    }else{
      base=join([o.prefix,num,o.suffix]);
      if(o.find)base=base.split(o.find).join(o.replace);
      base=applyCase(base,o.caseMode);
    }
    base=sanitizeBase(base)||'file';
    return base+ext;
  });
  if(o.dedupe===false)return raw;
  const used=new Set();
  return raw.map(name=>{
    if(!used.has(name.toLowerCase())){used.add(name.toLowerCase());return name}
    const {base,ext}=splitExt(name);
    let n=2,candidate=`${base}-${n}${ext}`;
    while(used.has(candidate.toLowerCase())){n++;candidate=`${base}-${n}${ext}`}
    used.add(candidate.toLowerCase());
    return candidate;
  });
}
