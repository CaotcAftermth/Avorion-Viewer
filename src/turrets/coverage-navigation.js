import {basis} from '../navigation.js';
export function syncCoverageNavigation(scene,view){
 if(!scene.showFireCoverage||(scene.weaponCoverage?.mode||'slice')!=='slice')return false;
 const b=basis(view).back,axis=b.findIndex(n=>Math.abs(n)>1-1e-8);if(axis<0)return false;
 const plane=['side','front','top'][axis],direction=axis===0?(b[0]<0?'left':'right'):axis===1?(b[1]<0?'front':'back'):(b[2]>0?'top':'bottom');
 view.projection='orthographic';scene.fireDirection=direction;
 if((scene.weaponCoverage?.plane||'top')===plane)return false;
 scene.weaponCoverage={...scene.weaponCoverage,plane,offset:0};scene.coverageInspection=null;scene.coverageHover=null;return true;
}
