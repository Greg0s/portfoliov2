# Softens a cut between two pages of the same take: from frame <at>, <len> frames dissolve from the frame before the cut
# into the new page, in place. Usage: python3 dissolve.py A-cm 132 18   (alt-A-cm/, before close-loop.py)
import sys
from PIL import Image
d = f'alt-{sys.argv[1]}'; at = int(sys.argv[2]); n = int(sys.argv[3])
last = Image.open(f'{d}/c_{at - 1:04d}.png').convert('RGB')
for i in range(n):
    a = (i + 1) / (n + 1); a = a * a * (3 - 2 * a)
    f = f'{d}/c_{at + i:04d}.png'
    Image.blend(last, Image.open(f).convert('RGB'), a).save(f)
print(sys.argv[1], 'dissolve', at, n)
