from PIL import Image
import fitz,sys
from pathlib import Path
base=Path(sys.argv[1]);base.mkdir(exist_ok=True,parents=True)
doc=fitz.open('../TMD-2.9.2-Outlook-2027.pdf');assert len(doc)==7
sheet=Image.new('RGB',(4*330,2*468),'#bac9c9')
for i,p in enumerate(doc):
 assert 'TMD' in p.get_text()
 pix=p.get_pixmap(matrix=fitz.Matrix(1.25,1.25),alpha=False)
 im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
 im.save(base/f'page{i+1}.png');im.thumbnail((327,464));sheet.paste(im,(i%4*330,i//4*468))
 print(i+1,len(p.get_text()),len(p.get_text('blocks')))
sheet.save(base/'overview.png')
