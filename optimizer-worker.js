import {Document,WebIO} from 'https://esm.sh/@gltf-transform/core@4.1.1';
import {ALL_EXTENSIONS} from 'https://esm.sh/@gltf-transform/extensions@4.1.1?deps=@gltf-transform/core@4.1.1';
import {simplify} from 'https://esm.sh/@gltf-transform/functions@4.1.1?deps=@gltf-transform/core@4.1.1,@gltf-transform/extensions@4.1.1';
import {MeshoptSimplifier,MeshoptDecoder} from 'https://esm.sh/meshoptimizer@0.22.0';
import {STLLoader} from 'https://esm.sh/three@0.180.0/examples/jsm/loaders/STLLoader.js';
const io=new WebIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
let source=null, name='', unit='mm';
function stats(doc){
 let triangles=0,vertices=0,meshes=0,textureBytes=0,unknown=0;
 const root=doc.getRoot(),textures=[];
 for(const mesh of root.listMeshes())for(const p of mesh.listPrimitives()){
  meshes++;const n=p.getAttribute('POSITION')?.getCount()||0;vertices+=n;
  const count=p.getIndices()?.getCount()||n;
  if(p.getMode()===4)triangles+=Math.floor(count/3);
  else if([5,6].includes(p.getMode()))triangles+=Math.max(0,count-2);
 }
 for(const t of root.listTextures()){
  const size=t.getSize();if(size)textureBytes+=size[0]*size[1]*4*4/3;else unknown++;
  textures.push({name:t.getName()||'Textur '+(textures.length+1),size});
 }
 return {triangles,vertices,meshes,textureBytes,unknown,textures,materials:root.listMaterials().length};
}
async function read(){
 if(name.toLowerCase().endsWith('.stl')){
  const g=new STLLoader().parse(source),doc=new Document(),b=doc.createBuffer();
  const scale={mm:.001,cm:.01,m:1}[unit];const pos=g.getAttribute('position').array;
  for(let i=0;i<pos.length;i++)pos[i]*=scale;
  const p=doc.createPrimitive().setAttribute('POSITION',doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(b));
  const normals=g.getAttribute('normal');if(normals)p.setAttribute('NORMAL',doc.createAccessor().setType('VEC3').setArray(normals.array).setBuffer(b));
  const mesh=doc.createMesh(name).addPrimitive(p);doc.createScene().addChild(doc.createNode(name).setMesh(mesh));g.dispose();return doc;
 }
 const bytes=new Uint8Array(source);const view=new DataView(source);
 if(view.getUint32(0,true)!==0x46546c67)throw Error('Inte en GLB-fil.');
 const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+view.getUint32(12,true))));
 const supported=new Set(ALL_EXTENSIONS.map(x=>x.EXTENSION_NAME));
 for(const ext of json.extensionsUsed||[])if(!supported.has(ext)||ext==='KHR_draco_mesh_compression'||ext==='EXT_meshopt_compression')throw Error('Optimeraren stöder ännu inte tillägget '+ext+'. Originalet ändras inte.');
 return io.readBinary(bytes);
}
async function resize(doc,max){
 for(const t of doc.getRoot().listTextures()){
  const size=t.getSize();if(!size||Math.max(...size)<=max)continue;
  const mime=t.getMimeType();if(!['image/png','image/jpeg','image/webp'].includes(mime))throw Error('Kan inte förminska '+mime);
  const image=await createImageBitmap(new Blob([t.getImage()],{type:mime}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  try{
   const ratio=max/Math.max(...size),canvas=new OffscreenCanvas(Math.max(1,Math.round(size[0]*ratio)),Math.max(1,Math.round(size[1]*ratio)));
   const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,canvas.width,canvas.height);
   const blob=await canvas.convertToBlob({type:mime,quality:.9});
   if(blob.type!==mime)throw Error('Bildformatet stöds inte av webbläsaren.');
   t.setImage(new Uint8Array(await blob.arrayBuffer()));
  }finally{image.close();}
 }
}
self.onmessage=async({data:m})=>{
 try{
  if(m.type==='load'){source=m.buffer;name=m.name;unit=m.unit;const doc=await read();self.postMessage({type:'analysis',stats:stats(doc),bytes:source.byteLength});}
  if(m.type==='optimize'){
   if(!source)throw Error('Välj en modell först.');
   const doc=await read();
   if(m.ratio<1){self.postMessage({type:'progress',message:'Förenklar geometri…'});await MeshoptSimplifier.ready;await doc.transform(simplify({simplifier:MeshoptSimplifier,ratio:m.ratio,error:m.error,cleanup:false}));}
   if(m.max){self.postMessage({type:'progress',message:'Förminskar texturer…'});await resize(doc,m.max);}
   const result=stats(doc),bytes=await io.writeBinary(doc);
   self.postMessage({type:'result',stats:result,buffer:bytes.buffer,bytes:bytes.byteLength},[bytes.buffer]);
  }
 }catch(e){self.postMessage({type:'error',message:e.message||String(e),stack:e.stack});}
};