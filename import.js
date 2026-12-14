import * as THREE from 'three';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {unitFactor} from './units.js';
const loader=new STLLoader(),gltfLoader=new GLTFLoader();
export async function loadFiles(files,{createMesh,addGLB,notify,stlUnit}){
 for(const file of files){
  const ext=file.name.toLowerCase().split('.').pop();
  if(ext!=='stl'&&ext!=='glb'){notify('Välj en STL- eller GLB-fil.');continue}
  try{
   const buffer=await file.arrayBuffer();
   if(ext==='stl'){
    const geo=loader.parse(buffer);
    geo.scale(unitFactor(stlUnit),unitFactor(stlUnit),unitFactor(stlUnit));
    if(!geo.attributes.position?.count)throw Error('Tom eller ogiltig STL');
    createMesh(geo,file.name,'matte',{file,unit:stlUnit});
   }else{
    const gltf=await gltfLoader.parseAsync(buffer,'');
    const model=gltf.scene;
    const bounds=new THREE.Box3().setFromObject(model);
    if(bounds.isEmpty())throw Error('Tom GLB-modell');
    const center=bounds.getCenter(new THREE.Vector3());
    const root=new THREE.Group();
    root.name=file.name;root.userData={name:file.name,format:'glb'};
    model.position.sub(center);
    root.position.copy(center);
    root.add(model);addGLB(root,{file,unit:stlUnit});
   }
   notify('Öppnade '+file.name);
  }catch(e){console.error(e);notify('Kunde inte läsa '+file.name)}
 }
}
