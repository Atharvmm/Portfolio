// Dimensions follow the printable faces of the Blender assets, in room metres.
export function readingSurface(id){
  if(id==='pc')return {center:[.326,1.314,1.35],width:.708,height:.398,axis:'x'};
  if(id==='book-degree'||id==='book-school'){
    const school=id==='book-school';
    return {center:[.065,school?1.81:1.94,school?1.81:1.02],width:.618,height:.402,axis:'x'};
  }
  if(id==='drama')return {center:[.024,1.64,2.67],width:.252,height:.338,axis:'x'};
  const index=['cert-git','cert-dsa','cert-mobile','cert-api','cert-ui'].indexOf(id);
  if(index<0)return null;
  const h=[.192,.223,.204,.183,.211][index];
  return {center:[.555+.24,.833+h/2,.704+index*.063],width:.167,height:h-.009,axis:'z',book:id};
}
