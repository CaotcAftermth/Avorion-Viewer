import test from 'node:test';
import assert from 'node:assert/strict';
import {turretExportScale,turretXmlFilename} from '../src/turrets/xml-export.js';

test('native turret XML output scale uses authored size and valid half-size steps',()=>{
 const asset={native:{},sourceXml:'<turret/>',sourceSize:2};
 for(const size of [.5,1,1.5,2,5,10])assert.equal(turretExportScale(asset,size),size/2);
 for(const size of [0,.25,.75,1.2,10.5,NaN,Infinity,'2'])assert.throws(()=>turretExportScale(asset,size),/Output turret size/);
 assert.throws(()=>turretExportScale({...asset,sourceSize:null},2),/source size/);
 assert.throws(()=>turretExportScale({...asset,native:null},2),/native turret XML/);
});
test('resized XML downloads have a distinct filename containing the selected size',()=>{
 assert.equal(turretXmlFilename({name:'Twin turret.xml'},5),'Twin turret-size-5.xml');
 assert.equal(turretXmlFilename({name:'folder/bad:name.xml'},.5),'folder_bad_name-size-0.5.xml');
});
