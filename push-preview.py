import math
import sys
from PIL import Image, ImageOps

THUMB = 192
images = []
for filename in sys.argv[1:]:
    try:
        with Image.open(filename) as image:
            if image.width * image.height > 25_000_000:
                continue
            images.append(ImageOps.fit(ImageOps.exif_transpose(image).convert("RGB"), (THUMB, THUMB)))
    except (OSError, ValueError, Image.DecompressionBombError):
        continue
if not images:
    sys.exit(1)
columns = min(4, len(images))
preview = Image.new("RGB", (columns * THUMB, math.ceil(len(images) / columns) * THUMB), "#192335")
for i, image in enumerate(images):
    preview.paste(image, ((i % columns) * THUMB, (i // columns) * THUMB))
preview.save(sys.stdout.buffer, "JPEG", quality=78)
