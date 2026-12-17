import pickle,json,sys,collections
sys.argv=['x']
src=open('align2.py',encoding='utf8').read().replace('for it in range(5):','for it in range(0):')
exec(src.split("if __name__")[0])
t=collections.defaultdict(dict,pickle.load(open('t.pkl','rb')))
import os
RAW=[]
for t_ in IDS:
    for n_ in range(1,115):
        for a_ in json.load(open(f'tr/{t_}-{n_}.json',encoding='utf8')):
            if a_['t'] and any(p.split() for p in a_['t']): RAW.append(a_['w'])
assert len(RAW)==len(data)
from multiprocessing import Pool
def one(i):
    d=data[i]; o=align(d[2],d[4],F[i])
    # ar-Rahman ar-Rahim: the two names share an English word, so the split is taken from the sentence itself
    A=[ar(w) for w,_ in RAW[i]]
    for k in range(len(A)-1):
        if A[k].endswith('رحمن') and A[k+1].endswith('رحيم'):
            js=[j for j in range(len(o)) if o[j] in (k,k+1)]
            js=[j for j in range(min(js),max(js)+1)] if js else []
            js=[j for j in js if o[j] in (k,k+1)]
            cut=next((j for j in js[:-1] if re.search(r'[,;]$',d[3][j]) or (d[3][j+1].lower()=='and')),None)
            if cut is not None:
                for j in js: o[j]=k if j<=cut else k+1
    return o
if __name__=='__main__':
    order={}
    g=0
    starts={}
    for n in range(1,115):
        for a in json.load(open(f'tr/20-{n}.json',encoding='utf8')): starts[a['k']]=g;g+=1
    with Pool(8) as P: res=P.map(one,range(len(data)),chunksize=100)
    pickle.dump([(d[0],d[1],[w for w,_ in r],d[3],o,[m for _,m in r]) for d,r,o in zip(data,RAW,res)],open('res.pkl','wb'))
    for T in IDS:
        out=['']*6236;big=0;jumps=0
        for d,o in zip(data,res):
            if d[0]!=T: continue
            s='';p=0
            for x in o:
                dl=x-p;p=x
                assert dl>-45; s+=chr(78+dl)

            out[starts[d[1]]]=s
        assert big==0,big
        print(T,sum(map(len,out)),sum(not x for x in out))
        json.dump({'ayahs':out},open(f'C:/Users/aatir/Projects/DurusIOS/assets/quran/follow-{T}.json','w'),separators=(',',':'))
