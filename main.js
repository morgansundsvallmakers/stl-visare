
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {TransformControls} from 'three/addons/controls/TransformControls.js';
import {loadFiles} from './import.js?v=2';
import {createTextureEditor} from './textures.js';
import {material,defaults} from './materials.js';
import {exportModels,placeAtGround} from './export.js';

const $=id=>document.getElementById(id),stage=$('stage'),host=$('canvas');
const scene=new THREE.Scene();scene.background=new THREE.Color('#121824');
const camera=new THREE.PerspectiveCamera(45,1,.01,50000);camera.position.set(.125,.1,.17);
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});}catch(e){$('empty').innerHTML='<strong>3D kunde inte starta</strong>Kontrollera att WebGL är tillgängligt i webbläsaren.';throw e}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;host.appendChild(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;
scene.add(new THREE.HemisphereLight(0xe2efff,0x3e485e,2));
const key=new THREE.DirectionalLight(0xffffff,2);key.position.set(80,150,100);scene.add(key);
const fill=new THREE.DirectionalLight(0x9ebeff,.8);fill.position.set(-100,50,-80);scene.add(fill);
const grid=new THREE.GridHelper(.3,30,0x556279,0x334054);scene.add(grid);
const transform=new TransformControls(camera,renderer.domElement);transform.setRotationSnap(Math.PI/12);const transformHelper=transform.getHelper();scene.add(transformHelper);transform.addEventListener('dragging-changed',e=>orbit.enabled=!e.value);
let bgImage=null,bgTexture=null;
const bgCanvas=document.createElement('canvas'),bgCtx=bgCanvas.getContext('2d');
const sources=new WeakMap();
const items=[];let selected=null;const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
function notify(msg){$('toast').textContent=msg;clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').textContent='',5500)}
const textureEditor=createTextureEditor({getSelected:()=>selected,notify,isPresent:mesh=>items.includes(mesh),onColor:()=>{$('color').value='#ffffff'}});
function createMesh(geometry,name,type='matte',source=null){
 geometry.computeVertexNormals();geometry.computeBoundingBox();
 // Center STL geometry around its own pivot; position the item separately in the scene.
 const center=new THREE.Vector3();geometry.boundingBox.getCenter(center);geometry.translate(-center.x,-center.y,-center.z);
 geometry.computeBoundingBox();
 const mesh=new THREE.Mesh(geometry,material(type,defaults[type]));mesh.position.set(center.x,center.y,center.z);
 mesh.userData={name,type,format:'stl'};scene.add(mesh);items.push(mesh);if(source)sources.set(mesh,source);choose(mesh);refresh();fitAll();return mesh;
}
let axesVisible=true;
function syncTransform(){
 const active=document.querySelector('[data-tool].active');
 const show=!!(axesVisible&&selected&&active);
 if(show){transform.setMode(active.dataset.tool);transform.attach(selected);}else{transform.detach();}
 transform.enabled=show;
 transformHelper.visible=show;
 orbit.enabled=true;
}
function choose(mesh){
 selected=mesh;syncTransform();
 window.dispatchEvent(new CustomEvent('optimizer-selection',{detail:mesh?sources.get(mesh)||null:null}));
 $('editor').classList.toggle('hidden',!mesh);$('deleteBtn').disabled=!mesh;$('duplicateBtn').disabled=!mesh;
 const editable=!!mesh&&mesh.userData.format!=='glb';
 for(const id of ['material','color','roughness'])$(id).disabled=!editable;
 if(editable){
  $('material').value=mesh.userData.type;
  $('color').value='#'+mesh.material.color.getHexString();
  $('roughness').value=mesh.material.roughness;
  $('roughVal').textContent=Number(mesh.material.roughness).toFixed(2);
 }else $('roughVal').textContent='';
 textureEditor.sync(mesh);
 refresh();
}
function refresh(){ $('exportBtn').disabled=!items.length||($('exportScope').value==='selected'&&!selected); $('groundBtn').disabled=!selected;const list=$('objects');list.replaceChildren();if(!items.length){list.textContent='Inga objekt ännu.';$('empty').classList.remove('hidden');return}
 $('empty').classList.add('hidden');items.forEach((mesh,i)=>{const b=document.createElement('button');b.className='obj'+(mesh===selected?' active':'');b.textContent=(i+1)+'. '+mesh.userData.name;b.title=mesh.userData.name;b.onclick=()=>choose(mesh);list.appendChild(b)})}
function fitAll(){if(!items.length)return;const box=new THREE.Box3();items.forEach(m=>box.expandByObject(m));const sphere=box.getBoundingSphere(new THREE.Sphere());const r=Math.max(.0001,sphere.radius);orbit.target.copy(sphere.center);camera.position.copy(sphere.center).add(new THREE.Vector3(r*1.8,r*1.3,r*2.2));camera.near=Math.max(.000001,r/1000);camera.far=Math.max(1,r*100);camera.updateProjectionMatrix();orbit.update()}
function render(){requestAnimationFrame(render);orbit.update();renderer.render(scene,camera)}render();
function resize(){const w=host.clientWidth,h=host.clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(bgImage)updateBackground()}}
new ResizeObserver(resize).observe(host);resize();
const importFiles=files=>loadFiles(Array.from(files),{createMesh,addGLB:(root,source)=>{scene.add(root);items.push(root);if(source)sources.set(root,source);choose(root);fitAll()},notify,stlUnit:$('importUnit').value});
$('openBtn').onclick=()=>$('fileInput').click();$('fileInput').onchange=e=>{importFiles(e.target.files);e.target.value=''};
let dragDepth=0;stage.addEventListener('dragenter',e=>{e.preventDefault();dragDepth++;stage.classList.add('drag')});
stage.addEventListener('dragover',e=>e.preventDefault());stage.addEventListener('dragleave',e=>{e.preventDefault();if(--dragDepth<=0){dragDepth=0;stage.classList.remove('drag')}});
stage.addEventListener('drop',e=>{e.preventDefault();dragDepth=0;stage.classList.remove('drag');importFiles(e.dataTransfer.files)});
$('addDemo').onclick=()=>{const g=new THREE.TorusKnotGeometry(.022,.007,90,12,2,3);const m=createMesh(g,'Exempelform');m.position.y=.03;fitAll()};
function disposeObject(object){
 object.traverse(child=>{
  if(child.geometry)child.geometry.dispose();
  if(child.material)for(const mat of (Array.isArray(child.material)?child.material:[child.material])){if(child.userData.textureSettings&&mat.map)mat.map.dispose();mat.dispose();}
 });
}
$('deleteBtn').onclick=()=>{
 if(!selected)return;const m=selected;choose(null);
 items.splice(items.indexOf(m),1);scene.remove(m);disposeObject(m);refresh();fitAll();
};
$('duplicateBtn').onclick=()=>{
 if(!selected)return;
 const original=selected,m=original.clone(true);
 m.traverse(node=>{
  if(node.geometry)node.geometry=node.geometry.clone();
  if(node.material)node.material=Array.isArray(node.material)?node.material.map(x=>x.clone()):node.material.clone();
 });
 m.position.copy(original.position).add(new THREE.Vector3(.012,0,.012));
 m.userData={...m.userData,name:original.userData.name+' (kopia)'};
 if(m.userData.textureSettings&&m.material.map)m.material.map=m.material.map.clone();
 scene.add(m);items.push(m);if(sources.has(original))sources.set(m,sources.get(original));choose(m);fitAll();
};
function updateMaterial(){if(!selected||selected.userData.format==='glb')return;const type=$('material').value,color=$('color').value,rough=Number($('roughness').value);const map=selected.material.map;selected.material.dispose();selected.material=material(type,color,rough);selected.material.map=map;selected.userData.type=type;$('roughVal').textContent=rough.toFixed(2)}
$('material').onchange=()=>{if(!selected||selected.userData.format==='glb')return;const type=$('material').value;if(!selected.material.map)$('color').value=defaults[type];$('roughness').value=type==='clear'?.12:type==='smoke'?.23:type==='frost'?.55:type==='metal'?.23:type==='gloss'?.17:.72;updateMaterial()};
$('color').oninput=updateMaterial;$('roughness').oninput=updateMaterial;
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{const wasActive=b.classList.contains('active');document.querySelectorAll('[data-tool]').forEach(x=>x.classList.remove('active'));if(!wasActive)b.classList.add('active');syncTransform()});
$('fit').onclick=fitAll;$('resetCam').onclick=()=>{orbit.target.set(0,0,0);camera.position.set(.125,.1,.17);orbit.update()};
$('axesBtn').onclick=()=>{axesVisible=!axesVisible;$('axesBtn').textContent='Koordinatpilar: '+(axesVisible?'på':'av');$('axesBtn').setAttribute('aria-pressed',String(axesVisible));syncTransform()};
$('gridBtn').onclick=()=>{grid.visible=!grid.visible;$('gridBtn').textContent='Rutnät: '+(grid.visible?'på':'av')};
// A background is a separate scene texture; the renderer includes it in PNG exports.
function updateBackground(){
 if(!bgImage)return;
 const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
 const scale=Math.min(1,2048/Math.max(w,h));
 bgCanvas.width=Math.max(1,Math.round(w*scale));bgCanvas.height=Math.max(1,Math.round(h*scale));
 const iw=bgImage.naturalWidth,ih=bgImage.naturalHeight,ratio=Math.max(bgCanvas.width/iw,bgCanvas.height/ih);
 const dw=iw*ratio,dh=ih*ratio;
 bgCtx.clearRect(0,0,bgCanvas.width,bgCanvas.height);
 bgCtx.drawImage(bgImage,(bgCanvas.width-dw)/2,(bgCanvas.height-dh)/2,dw,dh);
 if(bgTexture)bgTexture.dispose();
 bgTexture=new THREE.CanvasTexture(bgCanvas);bgTexture.colorSpace=THREE.SRGBColorSpace;
 scene.background=bgTexture;
}
function clearBackground(){
 bgImage=null;if(bgTexture){bgTexture.dispose();bgTexture=null}
 scene.background=new THREE.Color($('bg').value==='light'?'#dde4ed':'#121824');
 $('clearBg').disabled=true;$('bgName').textContent='Ingen bakgrundsbild vald.';$('bgInput').value='';
}
$('pickBg').onclick=()=>$('bgInput').click();
$('clearBg').onclick=clearBackground;
$('bgInput').onchange=e=>{
 const file=e.target.files?.[0];if(!file)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)){notify('Välj en JPG-, PNG- eller WebP-bild.');return}
 const url=URL.createObjectURL(file),img=new Image();
 img.onload=()=>{URL.revokeObjectURL(url);bgImage=img;updateBackground();$('clearBg').disabled=false;$('bgName').textContent=file.name;notify('Bakgrundsbilden har lagts till.');};
 img.onerror=()=>{URL.revokeObjectURL(url);notify('Kunde inte öppna bakgrundsbilden.');};
 img.src=url;
};
$('bg').onchange=e=>{if(bgImage)clearBackground();else scene.background=new THREE.Color(e.target.value==='light'?'#dde4ed':'#121824')};
$('light').oninput=e=>{key.intensity=Number(e.target.value)};
$('shot').onclick=()=>{renderer.render(scene,camera);const a=document.createElement('a');a.download='3d-visaren.png';a.href=renderer.domElement.toDataURL('image/png');a.click()};
renderer.domElement.addEventListener('pointerup',e=>{if(transform.dragging)return;const bounds=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-bounds.left)/bounds.width*2-1,-(e.clientY-bounds.top)/bounds.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(items,true)[0];if(hit){let object=hit.object;while(object&&!items.includes(object))object=object.parent;if(object)choose(object)}});
window.addEventListener('keydown',e=>{if(['INPUT','SELECT'].includes(document.activeElement.tagName))return;if(e.key==='Escape')choose(null);if(e.key==='Delete'&&selected)$('deleteBtn').click()});
notify('Tips: lägg till en exempelform eller öppna en STL- eller GLB-fil.');

$('exportScope').onchange=refresh;
$('exportFormat').onchange=()=>{$('exportUnit').disabled=$('exportFormat').value!=='stl'};
$('groundBtn').onclick=()=>{if(selected){placeAtGround(selected);fitAll()}};
$('exportBtn').onclick=async()=>{
 const objects=$('exportScope').value==='selected'?(selected?[selected]:[]):items.slice();
 if(!objects.length)return;
 $('exportBtn').disabled=true;
 try{
 await exportModels(objects,{format:$('exportFormat').value,unit:$('exportUnit').value,ground:$('exportGround').checked,center:$('exportCenter').checked,name:objects.length===1?objects[0].userData.name:'3d-scen'});
 notify('Modellen exporterades.');
 }catch(e){console.error(e);notify('Exporten misslyckades: '+e.message)}
 finally{refresh()}
};
$('exportFormat').onchange();refresh();
