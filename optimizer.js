const $=id=>document.getElementById(id);
const panel=document.createElement('section');
panel.innerHTML=`<h2>Modelloptimering</h2><p class="muted">Utgår från originalfilen för valt objekt i scenen. Ändringar i scenen följer inte med.</p>
<p id="optSource" class="muted">Välj ett importerat objekt i scenen.</p><p id="optStatus" role="status" aria-live="polite" class="muted"></p>
<div id="optBefore"></div>
<label for="optRatio">Behåll trianglar (%) <output id="optRatioValue">10</output></label><input id="optRatio" type="range" min="1" max="100" step="1" value="10">
<label for="optError">Tillåten geometrisk avvikelse</label><select id="optError"><option value=".001">Liten</option><option value=".01" selected>Normal</option><option value=".1">Stor</option></select>
<label for="optMax">Maximal texturupplösning</label><select id="optMax"><option value="0">Oförändrad</option><option>4096</option><option>2048</option><option>1024</option><option selected>512</option><option>256</option></select>
<div class="buttons"><button id="optRun" disabled>Optimera</button><button id="optCancel" disabled>Avbryt</button></div>
<div id="optAfter"></div><div class="buttons"><button id="optPreview" disabled>Visa optimerad</button><button id="optSave" disabled class="primary">Spara GLB</button></div>
<p class="muted">Förhandsvisning öppnar en separat optimerad modell i scenen. Spara resultatet innan du väljer ett annat, orelaterat objekt. STL använder vald importenhet; exportera vid behov tillbaka till STL via ordinarie export. Triangelmålet är ungefärligt.</p>`;
document.querySelector('aside').insertBefore(panel,document.querySelector('aside section:last-of-type'));
let worker=null,file=null,result=null,ready=false,active=false,unit='mm',generation=0;
const format=n=>Number(n).toLocaleString('sv-SE'),mb=n=>(n/1048576).toLocaleString('sv-SE',{maximumFractionDigits:2})+' MiB';
function status(s){$('optStatus').textContent=s;}
function buttons(){ $('optRun').disabled=!ready||active;$('optCancel').disabled=!active;$('optSave').disabled=!result||active;$('optPreview').disabled=!result||active||file===result; }
function report(target,title,s,bytes){
 const box=$(target);box.replaceChildren();const h=document.createElement('strong');h.textContent=title;box.append(h);
 const rows=[['Filstorlek',mb(bytes)],['Trianglar',format(s.triangles)],['Vertexpunkter',format(s.vertices)],['Meshdelar',format(s.meshes)],['Material',format(s.materials)],['Texturminne (uppskattat)',mb(s.textureBytes)+(s.unknown?' + okända':'')],...s.textures.map(t=>[t.name,t.size?t.size.join(' × '):'Okänd storlek'])];
 for(const [k,v] of rows){const p=document.createElement('div');p.className='muted';p.style.fontSize='12px';p.textContent=k+': '+v;box.append(p);}
}
function stop(){generation++;worker?.terminate();worker=null;active=false;ready=false;buttons();}
async function load(f,sourceUnit='mm'){
 const keepResult=!!f&&f===result;stop();file=f;if(!keepResult){result=null;$('optAfter').replaceChildren();}$('optBefore').replaceChildren();$('optSource').textContent=f?f.name+' ('+mb(f.size)+')':'Välj ett importerat objekt i scenen.';if(!f){status('');return;}
 unit=sourceUnit;active=true;buttons();status('Analyserar '+f.name+' ('+mb(f.size)+')…');
 const g=generation;
 try{
  worker=new Worker(new URL('./optimizer-worker.js?v=3',import.meta.url),{type:'module'});
  worker.onerror=e=>{if(g!==generation)return;stop();status('Workern kunde inte starta: '+(e.message||'kontrollera nätanslutning och webbläsarstöd'));};
  worker.onmessage=({data:m})=>{
   if(g!==generation)return;
   if(m.type==='progress'){status(m.message);return;}
   active=false;
   if(m.type==='analysis'){ready=true;report('optBefore','Original',m.stats,m.bytes);status('Analys klar.');}
   if(m.type==='result'){result=new File([m.buffer],file.name.replace(/\.[^.]+$/,'')+'-optimerad.glb',{type:'model/gltf-binary'});report('optAfter','Optimerad',m.stats,m.bytes);status('Optimering klar.');}
   if(m.type==='error'){console.error(m.stack||m.message);status('Fel: '+m.message);}
   buttons();
  };
  const buffer=await f.arrayBuffer();if(g!==generation)return;worker.postMessage({type:'load',buffer,name:f.name,unit},[buffer]);
 }catch(e){if(g===generation){stop();status(e.message);}}
}
window.addEventListener('optimizer-selection',e=>{const src=e.detail;if(src?.file===file&&src?.unit===unit)return;load(src?.file||null,src?.unit||'mm');});
$('optRatio').oninput=e=>{$('optRatioValue').value=e.target.value;};
$('optRun').onclick=()=>{if(!ready||active)return;active=true;result=null;$('optAfter').replaceChildren();buttons();status('Optimerar…');worker.postMessage({type:'optimize',ratio:Number($('optRatio').value)/100,error:Number($('optError').value),max:Number($('optMax').value)});};
$('optCancel').onclick=()=>{stop();status('Avbruten. Välj ett annat objekt och sedan detta igen för ny analys.');};
function preview(f){if(!f)return;const input=$('fileInput'),dt=new DataTransfer();dt.items.add(f);if(f===file&&/\.stl$/i.test(f.name))$('importUnit').value=unit;input.files=dt.files;input.dispatchEvent(new Event('change'));}
$('optPreview').onclick=()=>preview(result);
$('optSave').onclick=()=>{if(!result)return;const url=URL.createObjectURL(result),a=document.createElement('a');a.href=url;a.download=result.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
buttons();