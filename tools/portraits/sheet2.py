import cv2,numpy as np,os,json,sys
P={p['q']:p for p in json.load(open('wd/persons.json'))}
fs=sorted(os.listdir("newout")); per=int(sys.argv[1]) if len(sys.argv)>1 else 70
for b in range(0,len(fs),per):
    tiles=[]
    for f in fs[b:b+per]:
        im=cv2.imread("newout/"+f); im=cv2.resize(im,(108,134)); 
        lab=np.full((16,108,3),255,np.uint8); cv2.putText(lab,f[:-4],(2,12),cv2.FONT_HERSHEY_SIMPLEX,0.38,(0,0,0),1)
        tiles.append(np.vstack([im,lab]))
    while len(tiles)%10: tiles.append(np.full_like(tiles[0],255))
    rows=[np.hstack(tiles[i:i+10]) for i in range(0,len(tiles),10)]
    cv2.imwrite(f'newsheet_{b//per}.jpg',np.vstack(rows),[cv2.IMWRITE_JPEG_QUALITY,70])
print(len(fs))
