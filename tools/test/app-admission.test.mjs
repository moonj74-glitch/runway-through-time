import test from 'node:test';
import assert from 'node:assert/strict';
import { newProfile } from '../../site/js/core/game.js';
import { defaultAvatar, defaultSettings } from '../../site/js/content/identity.js';

class Element {
  children=[]; dataset={}; classList={toggle(){}};
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(){} addEventListener(){}
}
const banner=new Element();
Element.prototype.remove=function(){};Element.prototype.querySelectorAll=()=>[];
globalThis.Node=Element;
globalThis.document={body:new Element(),querySelectorAll:()=>[],addEventListener(){},documentElement:new Element(),getElementById:id=>id==='banner-slot'?banner:null,
  createElement:()=>new Element(),createTextNode:text=>text};
globalThis.matchMedia=()=>({matches:false});
const {app,adoptProfile,commit,closeProfile,working,renderBanner}=await import('../../site/js/ui/app.js');
const profile=id=>newProfile({profileId:id,nickname:'Synthetic',avatar:defaultAvatar(),settings:defaultSettings()});
function reset(){app.memoryOnly=false;app.memoryProfiles=new Map();app.saving=false;app.stale=false;app.swWaiting=null;app.savingPromise=null;adoptProfile(null);banner.replaceChildren();}

test('switching profile waits for the save being written, and a failed one keeps the profile open',async()=>{
  for(const outcome of ['ok','quota']){
    reset();const first=profile('p-first001');adoptProfile(first);
    let finish,closed=0;app.store={write:()=>new Promise(r=>finish=r),close:async()=>{closed++;}};
    const next={...first,nickname:'Pending'},save=commit(next),closing=closeProfile();
    await new Promise(r=>setTimeout(r,20));assert.equal(app.profile,first,'not closed under the save');assert.equal(closed,0);
    finish(outcome==='ok'?{ok:true,profile:next}:{ok:false,reason:outcome});
    assert.equal((await save).ok,outcome==='ok');assert.equal(await closing,outcome==='ok');
    if(outcome==='ok'){assert.equal(app.profile,null);assert.equal(closed,1);renderBanner();assert.equal(banner.children.length,0);}
    else {
      assert.equal(working(),next);assert.equal(banner.children.length,1);assert.equal(closed,0);
      assert.equal(await closeProfile(),false,'another switch cannot discard a settled failure');
      assert.equal(working(),next);assert.equal(closed,0);
      app.store.write=async profile=>({ok:true,profile});
      assert.ok((await commit(working())).ok);
      assert.equal(await closeProfile(),true);
      assert.equal(app.profile,null);assert.equal(closed,1);
    }
  }
});

test('late save results cannot recreate or expose a closed admission',async()=>{
  for(const outcome of ['ok','not-open','quota'])for(const reopen of [null,'p-second001','p-first001']){
    reset();const first=profile('p-first001');adoptProfile(first);
    let finish;app.store={write:()=>new Promise(r=>finish=r),close:async()=>{}};
    const save=commit({...first,nickname:'Private pending'});
    adoptProfile(null);
    const second=reopen?profile(reopen):null;if(second)adoptProfile(second);
    finish(outcome==='ok'?{ok:true,profile:first}:{ok:false,reason:outcome});
    assert.equal((await save).reason,'not-open');
    assert.equal(app.profile,second);assert.equal(app.pending,null);assert.equal(working(),second);
    renderBanner();assert.equal(banner.children.length,0);
  }
});

test('late memory validation cannot re-adopt a closed profile',async()=>{
  reset();app.memoryOnly=true;const first=profile('p-memory001');adoptProfile(first);
  let worker;globalThis.Worker=class {constructor(){worker=this;}postMessage(){}terminate(){}};
  const save=commit({...first,nickname:'Private pending'});
  adoptProfile(null);worker.onmessage({data:{ok:true}});
  assert.equal((await save).reason,'not-open');assert.equal(app.profile,null);
  assert.equal(app.pending,null);assert.equal(app.memoryProfiles.size,0);assert.equal(working(),null);
});

test('pending export banner is restricted to the current matching profile',()=>{
  reset();const first=profile('p-first001'),other=profile('p-other001');
  app.pending={profile:first,label:'test',reason:'quota'};
  assert.equal(working(),null);renderBanner();assert.equal(banner.children.length,0);
  adoptProfile(other);app.pending={profile:first,label:'test',reason:'quota'};
  assert.equal(working(),other);renderBanner();assert.equal(banner.children.length,0);
  app.pending={profile:other,label:'test',reason:'quota'};
  renderBanner();assert.equal(banner.children.length,1);assert.equal(working(),other);
});
