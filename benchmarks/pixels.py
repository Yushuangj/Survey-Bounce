from PIL import Image,ImageChops
from pathlib import Path
import json
root=Path('output/051/measure')
result={}
for p in root.glob('visual*old.png'):
 a=Image.open(p).convert('RGB')
 for v in ['canvas','gl']:
  b=Image.open(str(p).replace('old.png',v+'.png')).convert('RGB')
  diff=ImageChops.difference(a,b)
  r,g,blue=diff.split()
  hist=ImageChops.lighter(r,ImageChops.lighter(g,blue)).histogram()
  result[p.stem[:-3]+v]=[round(sum(hist[13:])*100/sum(hist),4),round(sum(i*m for i,m in enumerate(hist))/sum(hist),4),diff.getbbox()]
print(result)
(root/'pixels.json').write_text(json.dumps(result,indent=2))
