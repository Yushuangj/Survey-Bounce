"""Calculate frame statistics per capture, then compare the medians across three runs."""
import csv,json,math,statistics as st
from pathlib import Path
from collections import defaultdict

root=Path('output/052/measure')
groups=defaultdict(list)
records=[]
for f in sorted(root.glob('*-*.json')):
 mode,scene,size,index,backend=f.stem.split('-')
 d=json.loads(f.read_text())
 if mode not in ('accept','matrix','soak'):continue
 assert all("RTX 5060 Laptop" in s for s in d['names'])
 assert d['meta']['webgl']=='enabled' and d['meta']['featureStatus']['2d_canvas']=='enabled'
 assert d['elapsed']>=d['args']['duration']
 rows=d['frames']
 if mode=='soak':
  rows=[row for line in f.with_suffix('.ndjson').open() for row in json.loads(line)]+rows
 if size!='auto':assert all(row[-1]==d['args']['width'] for row in rows)
 times=sorted(row[0] for row in rows)
 fps=1000/st.mean(times)
 low=1000/st.mean(times[-math.ceil(len(times)/100):])
 pct=lambda n:times[math.ceil(len(times)*n/100)-1]
 metrics=dict(fps=fps,low=low,p95=pct(95),p99=pct(99),sim=st.mean(r[1] for r in rows),submit=st.mean(r[2] for r in rows),draws=(rows[-1][3]-rows[0][3])/(len(rows)-1)+int(backend=='gl'),uploads=(rows[-1][4]-rows[0][4])/(len(rows)-1),width=d['actual'][0],height=d['actual'][1])
 records.append(dict(run=f.stem,frames=len(rows),**{k:round(v,4) for k,v in metrics.items()}))
 groups[mode,scene,size,backend].append(metrics)
 if mode=='soak':
  mem=d['mem']
  print('soak',records[-1],mem[0],mem[-1],max(r[4] for r in mem),max(r[5] for r in mem))
if records:
 with (root/'runs.csv').open('w',newline='') as h:
  w=csv.DictWriter(h,fieldnames=records[0].keys());w.writeheader();w.writerows(records)
report=[]
for (mode,scene,size,backend),v in groups.items():
 if backend!='gl' or mode=='soak':continue
 old=groups.get((mode,scene,size,'old'),[])
 if len(old)!=3 or len(v)!=3:continue
 extract=lambda a,k:st.median(m[k] for m in a)
 a,b=extract(old,'p95'),extract(v,'p95')
 report.append(dict(mode=mode,scene=scene,size=size,**{key+'_'+name:round(extract(data,key),3) for key in v[0] for name,data in [('old',old),('gl',v)]},p95_change_pct=round(100*(b/a-1),2)))
if report:
 with (root/'comparison.csv').open('w',newline='') as h:
  w=csv.DictWriter(h,fieldnames=report[0].keys());w.writeheader();w.writerows(report)
print(len(records),'runs',len(report),'paired groups')
for row in report:
 if row['mode']=='accept' or row['scene'] in ('mob100','arena','zone0','zone4'):
  print(*(row[k] for k in ('mode','scene','size','fps_old','fps_gl','p95_old','p95_gl','p95_change_pct','uploads_gl')))
