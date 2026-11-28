"""Make the home pages' photos (design system README, "Photography").

The originals are Pexels photos (free to use, no attribution required) kept
out of git for size; their Pexels IDs are in the names below. Download them,
then run:

    python3 apps/profiles/scripts/make-home-photos.py <folder with the originals>

Writes apps/profiles/public/home/<name>-<width>.webp (srcset) and
<name>.jpg (the <img> fallback). Each crop box is (left, top, right, bottom)
as fractions of the original, framing the person on the right third with calm
space on the left for the headline.
"""
import sys
from pathlib import Path

from PIL import Image

PHOTOS = {
    # A therapist (right) with a client in a bright room. pexels.com/photo/5699449
    'profiles-hero': ('pexels-alex-green-5699449.jpg', (0, 0.06, 1, 0.81), (2880, 1440, 800)),
    # A man at a laptop on a video session, plain wall to the left. pexels.com/photo/5060982
    'desk-hero': ('pexels-thirdman-5060982.jpg', (0, 0.22, 0.78, 0.90), (2880, 1440, 800)),
    # Head and shoulders for the sample profile card. pexels.com/photo/39462761
    'portrait': ('pexels-praise-nnadozie-1081270006-39462761.jpg', (0.07, 0.05, 0.79, 0.50), (384, 192)),
}
OUT = Path(__file__).resolve().parent.parent / 'public' / 'home'


def main(src: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (file, box, widths) in PHOTOS.items():
        im = Image.open(src / file).convert('RGB')
        w, h = im.size
        crop = im.crop((round(box[0] * w), round(box[1] * h), round(box[2] * w), round(box[3] * h)))
        for width in widths:
            size = (width, round(crop.height * width / crop.width))
            crop.resize(size, Image.LANCZOS).save(OUT / f'{name}-{width}.webp', 'WEBP', quality=78, method=6)
        fallback = widths[1]
        crop.resize((fallback, round(crop.height * fallback / crop.width)), Image.LANCZOS).save(OUT / f'{name}.jpg', 'JPEG', quality=80, optimize=True, progressive=True)
        print(name, crop.size, '->', [f'{name}-{x}.webp' for x in widths], f'{name}.jpg')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
