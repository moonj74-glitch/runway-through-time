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
globalThis.Node=Element;
globalThis.document={addEventListener(){},documentElement:new Element(),getElementById:id=>id==='banner-slot'?banner:null,
  createElement:()=>new Element(),createTextNode:text=>text};
globalThis.matchMedia=()=>({matches:false});
const {app,adoptProfile,commit,closeProfile,working,renderBanner}=await import('../../site/js/ui/app.js');
const profile=id=>newProfile({profileId:id,nickname:'Synthetic',avatar:defaultAvatar(),settings:defaultSettings()});
function reset(){app.memoryOnly=false;app.memoryProfiles=new Map();app.saving=false;app.stale=false;app.swWaiting=null;adoptProfile(null);banner.replaceChildren();}

test('late persistent save results cannot recreate or expose a closed admission',async()=>{
  for(const outcome of ['ok','not-open','quota'])for(const reopen of [null,'p-second001','p-first001']){
    reset();const first=profile('p-first001');adoptProfile(first);
    let finish;app.store={write:()=>new Promise(r=>finish=r),close:async()=>{}};
    const save=commit({...first,nickname:'Private pending'});
    await closeProfile();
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
  await closeProfile();worker.onmessage({data:{ok:true}});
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
