"""Reference scorer for the Runway Through Time operative spec (RTv5). Integers only.
Usage: python3 -I scorer2.py fixtures.json"""
import json, sys
from itertools import combinations
F=json.load(open(sys.argv[1]))
SW,IT,BR,WT=F['swatches'],F['items'],F['briefs'],F['weights']
ACC=set(F['accessorySlots']); MAIN=set(F['mainKinds'])
def hu(n,d): return (2*n+d)//(2*d)              # integer half-up of n/d, n,d >= 0
def hd(a,b): x=abs(a-b)%360; return min(x,360-x)  # hue distance with wraparound
def comps(look):
    out=[]
    for iid in look:
        it=IT[iid]; w=WT[it['kind']]
        if w==0: continue
        for ci,(s,share) in enumerate(it['colors']):
            sw=SW[s]
            out.append(dict(item=iid,ci=ci,w=w*share,L=sw['L'],hue=None if sw['neutral'] else sw['hue']))
    return out
def cluster(cs):
    cs=sorted([c for c in cs if c['hue'] is not None],key=lambda c:(-c['w'],c['item'],c['ci']))
    cl=[]
    for c in cs:
        for k in cl:
            if hd(c['hue'],k['seed'])<=20: k['w']+=c['w']; k['items'].add(c['item']); break
        else: cl.append(dict(seed=c['hue'],w=c['w'],items={c['item']}))
    return cl
def arc(hs):
    hs=sorted(hs)
    if len(hs)<2: return 0
    gaps=[(hs[(i+1)%len(hs)]-hs[i])%360 for i in range(len(hs))]
    return 360-max(gaps)
def scheme(hs,pal):
    n=len(hs)
    if n==1: return 'mono'
    if pal and all(any(hd(h,p)<=20 for p in pal) for h in hs): return 'palette'
    if 2<=n<=3 and arc(hs)<=90: return 'analogous'
    if n==2 and 150<=hd(hs[0],hs[1])<=180: return 'complementary'
    if n==3:
        for b in range(3):
            o=[hs[i] for i in range(3) if i!=b]
            if all(130<=hd(hs[b],x)<=170 for x in o) and hd(o[0],o[1])<=80: return 'split'
        if all(95<=hd(a,c)<=145 for a,c in combinations(hs,2)): return 'triadic'
    return None
def chrom_hues(iid): return [SW[s]['hue'] for s,_ in IT[iid]['colors'] if not SW[s]['neutral']]
def is_anchor(iid):
    hs=chrom_hues(iid)
    if IT[iid].get('locked') and hs: return True
    if IT[iid]['pattern']!='none' and any(hd(a,b)>20 for a,b in combinations(hs,2)): return True
    return False
def color(look,b):
    cs=comps(look)
    ct=sum(c['w'] for c in cs if c['hue'] is not None)
    spread=max(c['L'] for c in cs)-min(c['L'] for c in cs)
    if ct==0: return (100 if spread>=30 else 85),'neutral-only'
    cl=cluster(cs); dom=[k for k in cl if 100*k['w']>=10*ct]
    if not dom: return 40,'scattered'
    hs=[k['seed'] for k in dom]; s=scheme(hs,b['palette'])
    if s=='mono': normal=((100 if spread>=15 else 90),'mono')
    elif s: normal=(100,s)
    else:
        best=40
        for r in (1,2):
            if len(hs)-r<1: break
            if any(scheme([hs[i] for i in keep],b['palette']) for keep in combinations(range(len(hs)),len(hs)-r)):
                best=70 if r==1 else 50; break
        normal=(best,'near-miss')
    anchors=[i for i in look if is_anchor(i)]
    if not anchors: return normal
    AH={i:chrom_hues(i) for i in anchors}; allh=[h for v in AH.values() for h in v]
    non=[c for c in cs if c['item'] not in AH]
    U=[k for k in cluster(non) if 100*k['w']>=10*ct and all(hd(k['seed'],a)>20 for a in allh)]
    ids=sorted(AH); seen={ids[0]}; grow=True
    while grow:
        grow=False
        for i in ids:
            if i not in seen and any(hd(x,y)<=20 for j in seen for x in AH[i] for y in AH[j]): seen.add(i); grow=True
    conn=len(seen)==len(ids)
    if not U: a=100 if conn else (90 if b['clash'] else 60)
    elif len(U)==1: a=70 if (conn or b['clash']) else 60
    else: a=50
    return (a,'pulled-from-anchor') if a>=normal[0] else normal
def theme(look,b):
    k=b['k']; sup={}
    for e in b['elements']:
        opts=[]
        if 'all' in e:
            parts=[[i for i in look if t in IT[i]['tags']] for t in e['all']]
            if all(parts):
                chosen=tuple(sorted(p[0] for p in parts))
                if not e.get('sameCloth') or len({IT[i].get('cloth') for i in chosen})==1: opts.append(chosen)
        else: opts=[(i,) for i in sorted(look) if set(IT[i]['tags'])&set(e['any'])]
        sup[e['id']]=opts
    eids=[e['id'] for e in b['elements']]; hits=0
    def feas(sub,i,use):
        if i==len(sub): return True
        for o in sup[sub[i]]:
            if all(use.get(x,0)<2 for x in o):
                u=dict(use)
                for x in o: u[x]=u.get(x,0)+1
                if feas(sub,i+1,u): return True
        return False
    for r in range(len(eids),0,-1):
        if any(feas(s,0,{}) for s in combinations(eids,r)): hits=r; break
    S=hu(60*min(hits,k),k)
    units=0
    for i in look:
        st=status(i,b)
        units+= 2 if st=='out' else (1 if st=='near' else 0)
    P=max(0,25-5*units)
    main=[i for i in look if IT[i]['kind'] in MAIN]
    fit=sum(1 for i in main if b['occ'] in IT[i]['occ'] or 'any' in IT[i]['occ'])
    O=hu(15*fit,len(main)) if main else 0
    return S+P+O,hits
def status(i,b):
    # in: a use in one of the brief's regions (or 'global') overlapping its years
    # near: such a use within 10 years, or a use in one of the brief's nearRegions overlapping its years
    best='out'
    for reg,f,t in IT[i]['uses']:
        overlap = f<=b['to'] and t>=b['from']
        within10 = f<=b['to']+10 and t>=b['from']-10
        if reg in b['regions'] or reg=='global':
            if overlap: return 'in'
            if within10: best='near'
        elif reg in b.get('nearRegions',[]) and overlap:
            best='near'
    return best
def craft(look,b):
    tags=lambda i:set(IT[i]['tags']); app=sat=0
    for r in b['craft']:
        if r['type']=='requires':
            if any(r['a'] in tags(i) for i in look):
                app+=1; sat+= any(r['b'] in tags(i) for i in look)
        elif r['type']=='conflicts':
            if any(r['a'] in tags(i) for i in look):
                app+=1; sat+= not any(r['b'] in tags(i) for i in look)
        elif r['type']=='same_cloth':
            ps=[i for i in look if tags(i)&set(r['set'])]
            if len(ps)>=2: app+=1; sat+= len({IT[i].get('cloth') for i in ps})==1
    return None if app==0 else 40+hu(60*sat,app)
def creativity(look,b):
    acc=[i for i in look if IT[i]['slot'] in ACC]; clutter=10*max(0,len(acc)-4)
    if b['inv']=='focal':
        cs=comps(look); tot=sum(c['w'] for c in cs); cl=cluster(cs)
        S={i for i in look if IT[i].get('statement')}
        accents=[]
        if cl:
            big=cl[0] if len(cl)==1 else max(cl,key=lambda k:k['w'])  # ties: first in cluster order
            for k in cl:
                if 100*k['w']<=20*tot and (len(cl)==1 or (k is not big and hd(k['seed'],big['seed'])>=60)): accents.append(k)
        # connected components: statement items and accent clusters, linked when the cluster includes the item
        nodes=[('s',i) for i in sorted(S)]+[('a',n) for n in range(len(accents))]
        parent={n:n for n in nodes}
        def find(x):
            while parent[x]!=x: x=parent[x]
            return x
        for n,k in enumerate(accents):
            for i in k['items']:
                if i in S: parent[find(('a',n))]=find(('s',i))
        f=len({find(n) for n in nodes})
        base={0:55,1:100,2:70}.get(f,40)
    elif b['inv']=='print_mix':
        p=sum(1 for i in look if IT[i]['pattern']!='none')
        base=100 if p>=2 else (70 if p==1 else 35)
    return max(0,base-clutter)
def total(look,b):
    T,h=theme(look,b); C,why=color(look,b); K=craft(look,b); P=creativity(look,b)
    tot=hu(35*T+25*C+20*P,80) if K is None else hu(35*T+25*C+20*K+20*P,100)
    return dict(T=T,C=C,Cwhy=why,K=K,P=P,total=tot)
if __name__=='__main__':
    for n,l in F['looks'].items():
        r=total(l['items'],BR[l['brief']]); print(n,l['brief'],r)
    print('-- single changes')
    for n,op,old,new in F['changes']:
        l=F['looks'][n]; items=list(l['items'])
        if op=='swap': items=[new if i==old else i for i in items]
        else: items.append(new)
        print(n,op,old,new,'->',total(items,BR[l['brief']]))
