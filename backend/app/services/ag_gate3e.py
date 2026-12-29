"""Independent test-only LeafGate for the B0 path."""
from functools import lru_cache
import hashlib,os
from pathlib import Path
from PIL import Image,ImageOps
from fastapi import HTTPException

SHA='f039252fced3cf4eadbfba17165c9265310cbfc9554d2d24444a9772a22daa0c'
THRESHOLD=.588
MODEL=Path(__file__).resolve().parents[2]/'models'/'gate_f039252f.onnx'

@lru_cache(maxsize=1)
def session():
    import onnxruntime as ort
    b=MODEL.read_bytes()
    if hashlib.sha256(b).hexdigest()!=SHA:
        raise HTTPException(503,'Leaf filter integrity check failed.')
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=2
    opts.inter_op_num_threads=1
    return ort.InferenceSession(b,sess_options=opts,providers=['CPUExecutionProvider'])

def score(im):
    import numpy as np
    im=ImageOps.exif_transpose(im).convert('RGB')
    w,h=im.size
    if max(w,h)>4*min(w,h):
        raise HTTPException(422,'Please centre a single leaf and crop closer to a square.')
    w,h=(256,int(256*h/w)) if w<=h else (int(256*w/h),256)
    x,y=round((w-224)/2),round((h-224)/2)
    pic=im.resize((w,h),Image.Resampling.BILINEAR).crop((x,y,x+224,y+224))
    a=np.asarray(pic,np.float32)/255
    a=(a-np.array([.485,.456,.406],np.float32))/np.array([.229,.224,.225],np.float32)
    z=session().run(['logits'],{'image':np.ascontiguousarray(a.transpose(2,0,1)[None])})[0]
    if z.shape!=(1,2) or not np.isfinite(z).all():
        raise HTTPException(503,'Leaf check unavailable. Try again.')
    p=np.exp(z[0]-z.max())
    return float(p[1]/p.sum())

def require_leaf(im):
    if os.getenv('AEROGREEN_LEAF_TEST')!='1':
        return False
    if score(im)<THRESHOLD:
        raise HTTPException(422,'Could not confirm a leaf. Take a clear photo of one whole leaf against a plain background, or choose another image.')
    return True
