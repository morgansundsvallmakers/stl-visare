import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {unitFactor} from './units.js';

export function placeAtGround(object){
 object.updateWorldMatrix(true,true);
 const box=new THREE.Box3().setFromObject(object);
 if(!box.isEmpty())object.position.y-=box.min.y;
 object.updateMatrixWorld(true);
}
export function prepareExport(objects,{ground,center}){
 const group=new THREE.Group();
 group.name='3D-modell';
 for(const original of objects){
  original.updateWorldMatrix(true,true);
  const object=clone(original);
  original.matrixWorld.decompose(object.position,object.quaternion,object.scale);
  object.updateMatrix();
  object.name=original.userData.name||original.name;
  group.add(object);
 }
 group.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(group);
 if(box.isEmpty())throw Error('Ingen geometri att exportera');
 const middle=box.getCenter(new THREE.Vector3());
 if(center){group.position.x=-middle.x;group.position.z=-middle.z;}
 if(ground)group.position.y=-box.min.y;
 group.updateMatrixWorld(true);
 return group;
}
function download(data,type,name){
 const url=URL.createObjectURL(new Blob([data],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export async function exportModels(objects,options){
 const group=prepareExport(objects,options);
 const name=options.name.replace(/\.(stl|glb|gltf)$/i,'').replace(/[\\/:*?"<>|]/g,'-')||'modell';
 if(options.format==='stl'){
  const output=new THREE.Group();
  output.scale.setScalar(1/unitFactor(options.unit));output.add(group);output.updateMatrixWorld(true);
  const data=new STLExporter().parse(output,{binary:true});
  download(data,'application/octet-stream',name+'.stl');
 }else{
  const binary=options.format==='glb';
  const data=await new GLTFExporter().parseAsync(group,{binary,onlyVisible:true});
  download(binary?data:JSON.stringify(data,null,2),binary?'model/gltf-binary':'model/gltf+json',name+(binary?'.glb':'.gltf'));
 }
}
