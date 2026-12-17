import json,re,sys,math,unicodedata,time
from collections import defaultdict
IDS=[20,85,19,22,203,84]
def norm(w):
    w=unicodedata.normalize('NFKD',w).lower()
    w=''.join(c for c in w if c.isascii() and c.isalnum())
    return w
IRR={'sent':'send','gave':'give','given':'give','said':'say','says':'say','made':'make','knew':'know','known':'know','knows':'know','came':'come','went':'go','gone':'go','took':'take','taken':'take','saw':'see','seen':'see','brought':'bring','men':'man','women':'woman','children':'child','taurat':'torah','tawrat':'torah','injeel':'gospel','injil':'gospel','musa':'moses','isa':'jesus','ibrahim':'abraham','yusuf':'joseph','nuh':'noah','nooh':'noah','dawud':'david','sulaiman':'solomon','firaun':'pharaoh','harun':'aaron','yaqub':'jacob','ishaq':'isaac','ismail':'ishmael','maryam':'mary','lut':'lot','yunus':'jonah','zakariya':'zechariah','yahya':'john','god':'allah','deity':'allah','verily':'indeed','surely':'indeed','o':'o'}
def stem(w):
    w=norm(w)
    if w in IRR: return IRR[w]
    for suf in ('ingly','edly','ing','eth','est','ied','ies','ed','es','ly','s','e'):
        if len(w)>len(suf)+3 and w.endswith(suf): w=w[:-len(suf)]; break
    return IRR.get(w,w)
STOP=set(stem(x) for x in "the a an of to in and is are was were be been that which who whom it its he him his they them their you your we us our i me my for with from by on at as or but not no so then when if will shall would have has had do does did there this those these all any what upon".split())
def ar(w):
    w=''.join(c for c in unicodedata.normalize('NFKD',w) if not unicodedata.combining(c) and c!='ـ')
    w=re.sub('[ٱأإآءؤئ\u06e5\u06e6]','ا',w).replace('ى','ي').replace('ة','ه')
    return re.sub('[^\u0621-\u064a]','',w)
def arst(w):
    w=ar(w)
    for p in ('وال','فال','بال','كال','ولل','ال','لل','و','ف','ب','ل'):
        if w.startswith(p) and len(w)-len(p)>=3: w=w[len(p):];break
    for p in ('هما','كما','هم','كم','نا','ون','ين','وا','ها','ه','ك'):
        if w.endswith(p) and len(w)-len(p)>=3: w=w[:-len(p)];break
    return w
data=[] # (tid,key,feats per word, tokens, stems)
for t in IDS:
    for n in range(1,115):
        for a in json.load(open(f'tr/{t}-{n}.json',encoding='utf8')):
            toks=[x for p in a['t'] for x in re.findall(r'\S+',p)]
            if not toks: continue
            W=[]
            for w,m in a['w']:
                g=[stem(x) for x in re.findall(r"[^\s\-()\[\],.;]+",m or '')]; g=[x for x in g if x]
                W.append((('A',arst(w)),('F',ar(w)),g))
            # compound tokens: "Ever-Living," -> several stems
            E=[[s for s in (stem(x) for x in re.split(r"[\-\u2013\u2014\s]+",k)) if s] for k in toks]
            data.append((t,a['k'],W,toks,E))
print(len(data),sum(len(d[3]) for d in data))
def sim(e,f):
    if e==f: return 1.0
    if len(e)>4 and len(f)>4 and (e[:5]==f[:5]): return .6
    return 0
def feats(W): return [[w[0],w[1]]+[('G',g) for g in w[2]] for w in W]
F=[feats(d[2]) for d in data]
t=defaultdict(dict)
def p(e,f,first):
    if first:
        if f[0]=='G': return .002+sim(e,f[1])*(.5 if e not in STOP else .15)
        return .004
    return t[f].get(e,1e-6)
def train(it):
    global t
    c=defaultdict(lambda:defaultdict(float)); tot=defaultdict(float)
    for d,fs in zip(data,F):
        I=len(fs);J=len(d[4])
        for j,es in enumerate(d[4]):
            for e in es:
                cand=[(f,.02)for f in (('N',''),)]
                pos=(j+.5)/J
                ps=[(('N',''),.0005 if it==0 else .3*t[('N','')].get(e,1e-6)/1)]
                for i,ff in enumerate(fs):
                    pr=math.exp(-abs((i+.5)/I-pos)*min(I,14)*.45)
                    for f in ff: ps.append((f,pr/len(ff)*p(e,f,it==0)))
                z=sum(x for _,x in ps)
                for f,x in ps:
                    x/=z
                    if x>1e-3: c[f][e]+=x; tot[f]+=x
    t=defaultdict(dict)
    for f,m in c.items(): t[f]={e:x/(tot[f]+.5) for e,x in m.items() if x>.02}
for it in range(5):
    s=time.time();train(it);print('it',it,round(time.time()-s),flush=True)
df=defaultdict(float);N=0
for d in data:
    for es in d[4]:
        for e in es: df[e]+=1;N+=1
def align(W,E,fs):
    I=len(fs);J=len(E)
    def em(es,i):
        if not es: return 0.0
        s=0
        for e in es:
            g=0
            for f in fs[i]:
                v=t[f].get(e,0)
                if f[0]=='G': v=max(v,sim(e,f[1])*(.6 if e not in STOP else .2))
                g=max(g,v) if f[0]=='G' else max(g,v*.8)
            s+=math.log(g+ .004+ .02*df[e]/N)
        return s/len(es)*1.0
    JP=[0]*(2*I+1)
    def jump(d):
        if d==0: return -.25
        if d==1: return -.3
        if d>1: return -.9-.45*(d-1) if d<6 else -3-.08*d
        return -1.6-.45*(-d-1) if d>-6 else -3.6-.08*-d
    v=[em(E[0],i)+jump(i+1)*.5 for i in range(I)];bp=[]
    js=[jump(d) for d in range(-I,I+1)]
    for j in range(1,J):
        nv=[];b=[]
        for i in range(I):
            best=-1e9;bi=0
            for k in range(I):
                x=v[k]+js[i-k+I]
                if x>best: best=x;bi=k
            nv.append(best+em(E[j],i));b.append(bi)
        v=nv;bp.append(b)
    i=max(range(I),key=lambda i:v[i]+ (-.3*(I-1-i) if I-1-i<6 else -2));o=[i]
    for b in reversed(bp): i=b[i];o.append(i)
    return o[::-1]
if __name__=='__main__':
    import pickle
    pickle.dump(dict(t),open('t.pkl','wb'))
    want=sys.argv[1:] or ['1:1','1:7','2:2','3:2','3:3','3:4','18:5','2:255','59:10','24:35','2:17']
    for d,fs in zip(data,F):
        if d[0]==20 and d[1] in want:
            o=align(d[2],d[4],fs);print('\n',d[1])
            for i,w in enumerate(d[2]): print('  ',i+1,' '.join(w[2]),' => ',' '.join(d[3][j] for j in range(len(o)) if o[j]==i))
