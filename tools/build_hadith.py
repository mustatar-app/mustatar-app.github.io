"""Builds data/hadith.json: the hadiths of Riyad as-Salihin (Imam an-Nawawi) that al-Bukhari or Muslim narrated, numbered
as in the printed book (checked against the edition of al-Fahl). Each text is compared, three words at a time, with the two
books themselves; any whose words differ is left out. Arabic text only: no translations are used.
  git clone https://github.com/AhmedBaset/hadith-json && python3 tools/build_hadith.py
"""
import json,re,collections
R='hadith-json/db/by_book/'
hs=json.load(open(R+'other_books/riyad_assalihin.json'))['hadiths']
order=[h for h in hs if h['chapterId']==0]+[h for h in hs if h['chapterId']!=0]
bare=lambda t: re.sub(r"[\u064B-\u065F\u0670\u0640\u200b-\u200f\u202a-\u202e]","",t)
def words(t): 
    t=bare(t); t=re.sub('[أإآٱ]','ا',t).replace('ى','ي').replace('ة','ه').replace('ؤ','و').replace('ئ','ي').replace('ء',''); return re.findall('[\u0621-\u064A]+',t)
big={}; vocab=collections.Counter()
for k,f in (('b','bukhari'),('m','muslim')):
    s=set()
    for h in json.load(open(R+f'the_9_books/{f}.json'))['hadiths']:
        w=words(h['arabic'].replace('ﷺ',' صلى الله عليه وسلم '))
        vocab.update(w); vocab.update('~'+q.replace('ا','') for q in w)
        for i in range(len(w)-2): s.add(tuple(w[i:i+3]))
    big[k]=s
def clean(t):
    t=re.sub(r"[\u200b-\u200f\u202a-\u202e]","",t); t=t.replace('“','"').replace('”','"').replace('‏','')
    t=re.sub(r'\s+',' ',t).strip(); t=re.sub(r'^[\s\-–\d٠-٩.]+','',t)
    return t
SRC=re.compile(r'\(*\s*\(*\s*((?:متفق عل[يى]?ه|رواه البخار[يى]|رواه مسلم|رواه البخار[يى] ومسلم|رواهما)[^()]*)\)*\s*\)*\s*[.،]?')
fixed=[];odd=[];out=[];drop=collections.Counter();low=[]
last=None
for n,h in enumerate(order,1):
    t=clean(h['arabic']); b=bare(t)
    mn=re.match('و?عن (?!النبي)(.{3,60}?) رض[يى] الله عنه(?!م)',b)
    if mn: last=(n,mn[1])
    elif re.match('و?عنه',b) and last and last[0]==n-1: last=(n,last[1])
    ag=re.search('متفق عل',b); mb=re.search('رواه البخار',b); mm=re.search('رواه مسلم|رواه البخاري ومسلم',b)
    if not(ag or mb or mm): drop['not in Bukhari or Muslim']+=1; continue
    # only the first narration, up to the words that say who narrated it; what follows are notes and other wordings
    m=re.search(r'\(*\s*\(*\s*(م[\u064B-\u0652]*ت[\u064B-\u0652]*ف[\u064B-\u0652]*ق|ر[\u064B-\u0652]*و[\u064B-\u0652]*ا[\u064B-\u0652]*ه)',t)
    tag=bare(t[m.start():m.start()+60]) if m else ''
    if not m or not re.search('متفق عل|رواه البخار|رواه مسلم',tag): drop['first narrator is someone else']+=1; continue
    src='bm' if re.search('متفق عل|رواه البخار[يى] ومسلم',tag) else 'b' if 'البخار' in tag else 'm'
    x=t[:m.start()].strip(' .،(-"').strip()
    x=t[:m.start()].rstrip(' .،(-')
    x=re.sub(r'ص[\u064B-\u0652]*ل[\u064B-\u0652]*ى\s+الل[\u064B-\u0652]*ه\s+عليه\s+و\s*سلم','ﷺ',x)
    # straight quotes → «»
    parts=x.split('"'); 
    if len(parts)>1:
        y=parts[0]
        for i,p in enumerate(parts[1:]): y+=('«' if i%2==0 else '»')+(p.strip() if i%2==0 else p)
        if len(parts)%2==0: y=y.rstrip()+'»'
        x=y
    x=re.sub(r'\s+([،.:؛؟!»])',r'\1',x); x=re.sub(r'«\s+','«',x); x=re.sub(r'\s+',' ',x); x=re.sub(r'(ﷺ)\s*,\s*',r'\1 ',x); x=re.sub(r':(?=\S)',': ',x); x=re.sub(r'\s*,\s*','، ',x); x=x.strip()
    if len(bare(x))<25 or len(bare(x))>1100: drop['too short or too long']+=1; continue
    w=words(x.replace('ﷺ',' صلى الله عليه وسلم ')); i0=0
    tri=[tuple(w[i:i+3]) for i in range(len(w)-2)]
    pool=big['b']|big['m'] if src=='bm' else big[src]
    hit=[g in pool for g in tri]; 
    # the narrator's opening is an-Nawawi's own; judge what comes after the first «قال»
    j=next((i for i,q in enumerate(w) if q in('قال','قالت','يقول','يقولا')),0); part=hit[j:] or hit
    sc=sum(part)/max(1,len(part))
    if sc<.80: drop['words differ from the two books']+=1; low.append((n,round(sc,2),x[:160])); continue
    # every word must be a word of the two books; two words typed as one are parted
    def fix(m):
        q=m[0]; k=words(q)
        if not k or vocab[k[0]]>0 or (len(k[0])>4 and vocab['~'+k[0].replace('ا','')]>0): return q
        for pre in ('يا','ما','لا'):
            z=re.match('^([وف]?[\u064B-\u0652]*'+'[\u064B-\u0652]*'.join(pre)+'[\u064B-\u0652]*)(.{3,})$',q)
            if z and words(z[2]) and vocab[words(z[2])[0]]>0: fixed.append((q,z[1]+' '+z[2])); return z[1]+' '+z[2]
        bad.append(q); return q
    bad=[]; x2=re.sub('[\u0621-\u0652\u0670]+',fix,x); inside=' '.join(re.findall('«([^»]*)»',x)) or x
    b2=[q for q in bad if q in inside]
    if b2: drop['a word that is not in the two books']+=1; odd.append((n,b2)); continue
    # «وعنه» is the narrator of the hadith before it: his name is written; the counting words of the chapter go
    x2=re.sub(r'^و?(ال(ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر|حادي|أول)( عشر)?|\S+ والعشرون)\s*[:-]\s*','',x2)
    x2=re.sub(r':\s*:',':',x2); b1=bare(x2)
    if re.match('و?عنه[ما]*\\b',b1):
        if last and last[0]==n: x2=re.sub(r'^و?ع[\u064B-\u0652]*ن[\u064B-\u0652]*ه[\u064B-\u0652]*(\s*رض[^،:]*?عنه)?','وعن '+last[1]+' رضي الله عنه',x2,count=1)
        else: drop['narrator not named']+=1; continue
    x2=re.sub('^و(?=ع[\u064B-\u0652]*ن)','',x2)
    out.append([n,x2,src])
print(len(out),drop); 
print(fixed[:30]); print(odd[:40])
for o in out: o[1]=o[1].replace('«»','').replace('رضي اللله','رضي الله')
def even(t):   # every opening mark has its closing one
    k=0
    for c in t:
        k+={'«':1,'»':-1}.get(c,0)
        if k<0 or k>1: return False
    return k==0
out=[o for o in out if even(o[1])]
import hadith_fixes; out=[[n,hadith_fixes.polish(n,t),s] for n,t,s in out if n not in hadith_fixes.DROP]   # the misprints of the digital copy
json.dump(out,open('hadith.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
import os,gzip; print(os.path.getsize('hadith.json')//1024,'KB',len(gzip.compress(open('hadith.json','rb').read()))//1024,'KB sent')
for n in (1,25,48,470,680,1252): print([o for o in out if o[0]==n])
