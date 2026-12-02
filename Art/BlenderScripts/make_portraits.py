# Cuts the rendered icons (render_icon.py) into the game's portraits: Prototype/assets/portraits/<id>.webp is the
# whole scene, <id>-face.webp a close-up for the small sizes. Usage: python3 make_portraits.py <folder of 1024px PNGs>
import os
import sys
from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../Prototype/assets/portraits')
FULL, FACE = 320, 112
# Close-up square: centre x, centre y, side (fractions of the icon).
FACES = {
    'Zeus': (.53, .37, .52), 'Odysseus': (.53, .33, .52), 'Orpheus': (.53, .36, .50), 'Herakles': (.53, .36, .54),
    'Achilles': (.53, .38, .50), 'Artemis': (.53, .37, .50), 'Thor': (.53, .36, .50), 'Beowulf': (.53, .36, .50),
    'Loki': (.53, .36, .50), 'Valkyrie': (.53, .36, .50), 'Freyja': (.53, .36, .50), 'Odin': (.53, .36, .54),
    'Anubis': (.53, .33, .52), 'Medjay': (.53, .37, .48), 'Isis': (.53, .38, .48), 'Set': (.53, .32, .52),
    'Sekhmet': (.53, .36, .46), 'Ra': (.53, .41, .42),
}
PETS = ('Gryphon', 'Ratatoskr', 'Kitten')  # shown large only
os.makedirs(OUT, exist_ok=True)
for name in (*FACES, *PETS):
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGB')
    im.resize((FULL, FULL), Image.LANCZOS).save(os.path.join(OUT, name.lower() + '.webp'), quality=82, method=6)
    if name in FACES:
        x, y, side = (v * im.width for v in FACES[name])
        face = im.crop([round(v) for v in (x - side / 2, y - side / 2, x + side / 2, y + side / 2)])
        face.resize((FACE, FACE), Image.LANCZOS).save(os.path.join(OUT, name.lower() + '-face.webp'), quality=82, method=6)
