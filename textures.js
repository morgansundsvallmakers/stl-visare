import * as THREE from 'three';

const defaults={projection:'box',textureSize:100,repeatU:1,repeatV:1,textureAngle:0,offsetU:0,offsetV:0};
const fields=Object.keys(defaults);
const $=id=>document.getElementById(id);
const editable=mesh=>mesh?.isMesh&&mesh.userData.format==='stl';

export function projectUV(mesh,projection,textureSize=100,aspect=1){
 let geometry=mesh.geometry;
 if(geometry.index){const expanded=geometry.toNonIndexed();geometry.dispose();mesh.geometry=geometry=expanded;}
 geometry.computeBoundingBox();
 const box=geometry.boundingBox,p=geometry.attributes.position;
 const mid=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
 const width=Math.max(.000001,textureSize/1000),height=width/Math.max(.000001,aspect);
 const uv=new Float32Array(p.count*2);
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),edge=new THREE.Vector3();
 const uAxis=new THREE.Vector3(),vAxis=new THREE.Vector3(),reference=new THREE.Vector3();
 const radius=(size.x+size.z)/4;
 for(let i=0;i<p.count;i+=3){
  a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
  n.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
  const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
  if(projection==='box'){
   // Project into the actual face plane using a stable cardinal reference.
   // Unlike dropping one coordinate, this preserves lengths on bevels too.
   if(ay>=ax&&ay>=az)reference.set(1,0,0);
   else if(ax>=az)reference.set(0,0,n.x>=0?-1:1);
   else reference.set(n.z>=0?1:-1,0,0);
   uAxis.copy(reference).addScaledVector(n,-reference.dot(n)).normalize();
   vAxis.crossVectors(n,uAxis).normalize();
   if(n.lengthSq()===0){uAxis.set(1,0,0);vAxis.set(0,1,0);}
  }
  const coords=[a,b,c].map(v=>{
   const x=v.x-mid.x,y=v.y-mid.y,z=v.z-mid.z;
   if(projection==='cylinder')return [Math.atan2(z,x)/(2*Math.PI)+.5,y/height];
   if(projection==='box')return [(x*uAxis.x+y*uAxis.y+z*uAxis.z)/width,(x*vAxis.x+y*vAxis.y+z*vAxis.z)/height];
   if(projection==='planar-x')return [-z/width,y/height];
   if(projection==='planar-y')return [x/width,-z/height];
   return [x/width,y/height];
  });
  if(projection==='cylinder'){
   if(Math.max(...coords.map(v=>v[0]))-Math.min(...coords.map(v=>v[0]))>.5)for(const v of coords)if(v[0]<.5)v[0]+=1;
   for(const v of coords)v[0]*=2*Math.PI*radius/width;
  }
  coords.forEach(([u,v],j)=>{uv[(i+j)*2]=u;uv[(i+j)*2+1]=v;});
 }
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}

export function applyTextureSettings(mesh){
 const s=mesh.userData.textureSettings,map=mesh.material.map;
 if(!s||!map)return;
 projectUV(mesh,s.projection,s.textureSize,map.image.width/map.image.height);
 map.wrapS=map.wrapT=THREE.RepeatWrapping;
 map.repeat.set(s.repeatU,s.repeatV);
 map.offset.set(s.offsetU,s.offsetV);
 // Origin-based rotation is compatible with glTF KHR_texture_transform.
 map.center.set(0,0);map.rotation=s.textureAngle*Math.PI/180;
 map.needsUpdate=true;mesh.material.needsUpdate=true;
}

export function createTextureEditor({getSelected,notify,isPresent,onColor}){
 let request=0;
 function sync(mesh){
  const allowed=editable(mesh),s=allowed&&mesh.userData.textureSettings;
  $('texturePanel').classList.toggle('hidden',!allowed);
  $('textureSettings').classList.toggle('hidden',!s);
  $('removeTexture').disabled=!s;
  $('textureName').textContent=s?.name||'Ingen textur vald.';
  for(const key of fields)$(key).value=s?.[key]??defaults[key];
 }
 $('pickTexture').onclick=()=>$('textureInput').click();
 $('textureInput').onchange=async e=>{
  const file=e.target.files?.[0],mesh=getSelected(),token=++request;e.target.value='';
  if(!file||!editable(mesh))return;
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();
   if(token!==request||!isPresent(mesh))return;
   // Canvas normalizes WebP to a format supported by glTF exporters.
   const canvas=document.createElement('canvas'),scale=Math.min(1,4096/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d',{alpha:false});
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
   mesh.material.map?.dispose();mesh.material.map=texture;mesh.material.color.set(0xffffff);
   mesh.userData.textureSettings={...defaults,name:file.name};
   applyTextureSettings(mesh);
   if(getSelected()===mesh){onColor();sync(mesh);}
   notify('Textur tillagd: '+file.name);
  }catch(err){console.error(err);notify('Kunde inte läsa texturbilden.');}
  finally{URL.revokeObjectURL(url);}
 };
 $('removeTexture').onclick=()=>{
  const mesh=getSelected();if(!editable(mesh))return;
  ++request;mesh.material.map?.dispose();mesh.material.map=null;mesh.material.needsUpdate=true;
  delete mesh.userData.textureSettings;sync(mesh);
 };
 for(const key of fields)$(key).oninput=()=>{
  const mesh=getSelected(),s=mesh?.userData.textureSettings;if(!editable(mesh)||!s)return;
  const value=key==='projection'?$(key).value:$(key).valueAsNumber;
  if(key!=='projection'&&!Number.isFinite(value))return;
  if(key==='textureSize'&&(value<.1||value>100000))return;
  if(key.startsWith('repeat')&&(value<.01||value>100))return;
  s[key]=value;applyTextureSettings(mesh);
 };
 return {sync};
}
