import pickle,json,sys,collections
sys.argv=['x']
src=open('align2.py',encoding='utf8').read().replace('for it in range(5):','for it in range(0):')
exec(src.split("if __name__")[0])
t=collections.defaultdict(dict,pickle.load(open('t.pkl','rb')))
import os
from multiprocessing import Pool
def one(i):
    d=data[i]; return align(d[2],d[4],F[i])
if __name__=='__main__':
    order={}
    g=0
    starts={}
    for n in range(1,115):
        for a in json.load(open(f'tr/20-{n}.json',encoding='utf8')): starts[a['k']]=g;g+=1
    with Pool(8) as P: res=P.map(one,range(len(data)),chunksize=100)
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
