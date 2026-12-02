# Closes the loop: the last 0.6 s cross-fade into the first frame. Usage: python3 close-loop.py A (reads alt-A/, writes alt-A-f/).
import sys, glob, os
from PIL import Image
v=sys.argv[1]; d=f'alt-{v}'
fs=sorted(glob.glob(f'{d}/c_*.png')); n=len(fs); X=36
first=Image.open(fs[0]).convert('RGB')
os.makedirs(f'{d}-f',exist_ok=True)
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB')
    k=i-(n-X)
    if k>=0:
        a=(k+1)/X; a=a*a*(3-2*a); im=Image.blend(im,first,a)
    im.save(f'{d}-f/c_{i:04d}.png')
print(v,n)
