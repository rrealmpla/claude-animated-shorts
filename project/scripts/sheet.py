"""Contact sheet of stills for a quick look: python scripts/sheet.py out/<name>/x_ 30,90,150 [out.jpg] [--cols 4]
Frame numbers are written under each tile (for you and the reviewer, never in the video)."""
import sys
from PIL import Image, ImageDraw
a = [x for x in sys.argv[1:] if not x.startswith("--")]
cols = int(sys.argv[sys.argv.index("--cols") + 1]) if "--cols" in sys.argv else 4
prefix, frames = a[0], [int(f) for f in a[1].split(",")]
out = a[2] if len(a) > 2 and not a[2].isdigit() else prefix + "sheet.jpg"
ims = [Image.open(f"{prefix}{f}.jpg") for f in frames]
w, h = 360, int(360 * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols
S = Image.new("RGB", (cols * w, rows * (h + 22)), "#111")
d = ImageDraw.Draw(S)
for i, (f, im) in enumerate(zip(frames, ims)):
    x, y = (i % cols) * w, (i // cols) * (h + 22)
    S.paste(im.resize((w, h)), (x, y))
    d.text((x + 6, y + h + 4), f"f{f}  {f / 30:.2f}s", fill="#ddd")
S.save(out, quality=88)
print("wrote", out)
