import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBlock,makeModel} from '../src/block-model.js';
import {defaultOrientationProfile} from '../src/avorion/lib/avorion/orientation.js';
import {blockSurfaceGeometry} from '../src/avorion/lib/geometry/blockSurface.js';
import {faceCovered} from '../src/avorion/lib/geometry/contactCoverage.js';
import {seamSides,buildTexturedModel} from '../src/avorion/lib/geometry/texturedModel.js';
import {DEFAULT_GAME_SHADER} from '../src/avorion/types/index.js';

const profile=defaultOrientationProfile(),surface=b=>blockSurfaceGeometry(b,profile);
const cube=makeBlock({id:'cube',position:{x:0,y:0,z:-1},size:{x:2,y:2,z:2}});
const wedge=(id,look,up)=>makeBlock({id,typeIndex:100,look,up,position:{x:0,y:0,z:1}});
const lower=wedge('lower',1,3),upper=wedge('upper',0,2);

test('a union of complementary wedge end faces covers the neighboring cube',()=>{
    const blocks=[cube,lower,upper],before=JSON.stringify(blocks);
    const masks=seamSides(blocks,()=>true,surface);
    assert.ok(masks.get('cube')&(1<<5));
    assert.ok(masks.get('lower')&(1<<4));
    assert.ok(masks.get('upper')&(1<<4));
    assert.equal(JSON.stringify(blocks),before);
});

test('a single wedge or overlapping copies leave the exposed half unflagged',()=>{
    for(const others of [[lower],[lower,{...lower,id:'duplicate'}]]) {
        const masks=seamSides([cube,...others],()=>true,surface);
        assert.equal(masks.get('cube')&(1<<5),0);
        assert.ok(masks.get('lower')&(1<<4));
    }
});

test('real gaps and excluded transparent neighbors do not cover faces',()=>{
    const gap=[lower,upper].map(b=>({...b,position:{...b.position,z:1.02}}));
    assert.equal(seamSides([cube,...gap],()=>true,surface).get('cube'),0);
    assert.equal(seamSides([cube,lower,upper],b=>b.id!=='upper',surface).get('cube')&(1<<5),0);
    for(const typeIndex of [170,190]) {
        const model=buildTexturedModel(makeModel([cube,{...lower,typeIndex},{...upper,typeIndex}]),profile,{...DEFAULT_GAME_SHADER,simplified:true});
        try {
            const mesh=model.group.children.find(c=>c.userData.textured);
            assert.equal(mesh.geometry.getAttribute('aEmission').getW(0)&(1<<5),0);
        } finally {model.dispose();}
    }
});

test('triangle unions tolerate authored contact noise but preserve a deliberate opening',()=>{
    const face=[[[0,0],[1,0],[1,1]],[[0,0],[1,1],[0,1]]];
    assert.equal(faceCovered(face,face.map(t=>t.map(([x,y])=>[x+0.00005,y]))),true);
    assert.equal(faceCovered(face,face.map(t=>t.map(([x,y])=>[x+0.02,y]))),false);
    assert.equal(faceCovered([],face),false);
});
