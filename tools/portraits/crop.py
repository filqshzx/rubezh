import cv2,numpy as np,os,json,sys
from PIL import Image
det=cv2.FaceDetectorYN.create('models/yunet.onnx','',(320,320),0.55,0.3,5000)
OUTW,OUTH=180,224; FH=0.40; CY=0.38
os.makedirs('out',exist_ok=True)
rep={}
def load(p):
    try:
        im=Image.open(p); im=im.convert('RGB'); return cv2.cvtColor(np.array(im),cv2.COLOR_RGB2BGR)
    except Exception as e: return None
def faces(img):
    h,w=img.shape[:2]; s=min(1.0,1000/max(h,w)); im=cv2.resize(img,(int(w*s),int(h*s))) if s<1 else img
    det.setInputSize((im.shape[1],im.shape[0])); _,f=det.detect(im)
    if f is None: return []
    return [(x/s,y/s,fw/s,fh/s,sc) for x,y,fw,fh,*rest,sc in [list(r[:4])+list(r[4:14])+[r[14]] for r in f]]
for fn in sorted(os.listdir('raw')):
    q=fn[:-4]; img=load('raw/'+fn)
    if img is None: rep[q]={'err':'load'}; continue
    h,w=img.shape[:2]; F=faces(img)
    if F:
        # biggest*score, prefer upper-central faces
        F.sort(key=lambda f:-(f[2]*f[3])*f[4]*(1.2-abs((f[0]+f[2]/2)/w-.5)))
        x,y,fw,fh,sc=F[0]; cx,cy=x+fw/2,y+fh/2; info={'faces':len(F),'score':round(float(sc),2),'fh':round(float(fh/h),2)}
    else:
        fh=min(w,h)*0.35; cx=w/2; cy=h*0.33; info={'faces':0}
    ch=fh/FH; cw=ch*OUTW/OUTH
    # fit into image: shrink if needed (relax face ratio)
    sc_=min(1.0,w/cw,h/ch); ch*=sc_; cw*=sc_
    x0=cx-cw/2; y0=cy-CY*ch
    x0=max(0,min(w-cw,x0)); y0=max(0,min(h-ch,y0))
    crop=img[int(y0):int(y0+ch),int(x0):int(x0+cw)]
    if crop.size==0: rep[q]={'err':'crop'}; continue
    g=cv2.cvtColor(crop,cv2.COLOR_BGR2GRAY)
    g=cv2.resize(g,(OUTW,OUTH),interpolation=cv2.INTER_AREA)
    # auto-levels 1..99 percentile + mild clahe
    lo,hi=np.percentile(g,1),np.percentile(g,99); g=np.clip((g-lo)*255.0/max(1,hi-lo),0,255).astype(np.uint8)
    g=cv2.createCLAHE(clipLimit=1.3,tileGridSize=(4,4)).apply(g)
    cv2.imwrite(f'out/{q}.jpg',g,[cv2.IMWRITE_JPEG_QUALITY,72,cv2.IMWRITE_JPEG_OPTIMIZE,1])
    info['relax']=round(float(sc_),2); info['src']=[int(w),int(h)]; rep[q]=info
json.dump(rep,open('wd/crop_report.json','w'),indent=0)
bad=[q for q,r in rep.items() if r.get('err') or not r.get('faces') or r.get('relax',1)<0.8]
print(len(rep),'bad',len(bad),bad[:40])
