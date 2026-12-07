import * as THREE from 'three';
export function material(type,color='#75a8f5',rough=null){
 const params={color,side:THREE.DoubleSide};
 if(type==='clear'||type==='smoke'||type==='frost'){
 const defaults={clear:[.12,.94,'#ffffff'],smoke:[.23,.67,'#8392a9'],frost:[.55,.80,'#e7effb']}[type];
 return new THREE.MeshPhysicalMaterial({...params,color:color||defaults[2],metalness:0,roughness:rough??defaults[0],transmission:defaults[1],ior:1.49,thickness:.002,envMapIntensity:1});
 }
 return new THREE.MeshStandardMaterial({...params,metalness:type==='metal'?.85:0,roughness:rough??(type==='gloss'?.17:type==='metal'?.23:.72)});
}
export const defaults={matte:'#75a8f5',gloss:'#75a8f5',metal:'#c2cbd7',clear:'#ffffff',smoke:'#8392a9',frost:'#e7effb'};
