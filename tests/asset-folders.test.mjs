import test from 'node:test';
import assert from 'node:assert/strict';
import {foldersIn,liftFolder,parentFolder,readAssetFolders} from '../src/asset-folders.js';

test('deleting a folder lifts direct assets and nested folders without altering their contents',()=>{
 const assets=[{id:'a',folder:'Guns/Mining',revision:4,blocks:[1]},{id:'b',folder:'Guns/Mining/Small',revision:2,blocks:[2]},{id:'c',folder:'Guns/MiningOther',blocks:[3]}];
 const next=assets.map(a=>({...a,folder:liftFolder(a.folder,'Guns/Mining')}));
 assert.deepEqual(next.map(a=>a.folder),['Guns','Guns/Small','Guns/MiningOther']);
 assert.equal(next[0].blocks,assets[0].blocks);assert.equal(next[0].revision,4);
 assert.equal(liftFolder('Mining/Small','Mining'),'Small');assert.equal(parentFolder('Guns/Small'),'Guns');
});
test('folder hierarchy keeps explicit empty folders separate from asset records',()=>{
 assert.deepEqual(foldersIn([{folder:'A/B'}],['Empty/Nested','A']),['Empty','Empty/Nested','A','A/B']);
 assert.deepEqual(readAssetFolders('turrets',{getItem:()=>'{bad'}),[]);
 assert.deepEqual(readAssetFolders('turrets',{getItem:()=>'["Tools","../bad","A//B"]'}),['Tools']);
});
