"""Pictures of the six places for the path, Today and the landing page, taken from the real 3D scenes without the teacher.
    HWGPU=1 python tools/bench/stills.py        -> theme/assets/place-<key>.webp (1200 x 640); needs Pillow"""
import json, os, pathlib, subprocess, sys, tempfile
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
KEYS = ["gate", "pond", "bridge", "tea", "ridge", "moon"]
st = [{"waitFor": "window.TC&&TC.teach3d&&TC.Place&&window.ND"}, {"eval": "document.body.style.overflow='hidden';1"}]
for k in KEYS:
    st += [{"eval": "(function(){if(window.F)F.stop();var h=document.getElementById('host');h.innerHTML='<div class=\"tc-stage\" style=\"height:640px;width:1200px;position:fixed;left:0;top:0;max-width:none;border-radius:0\"><div class=b style=\"position:absolute;inset:0\"></div></div>';window.F=TC.mountStage(h.querySelector('.b'),{move:'wuji',yaw:7,pitch:3,place:'%s'});return 1})()" % k},
           {"wait": 2600}, {"eval": "(function(){var s=document.querySelector('.tc-stage').__nd;s.api.root.visible=false;s.place().wake(1);return 1})()"}, {"wait": 3600}, {"shot": k}]
with tempfile.TemporaryDirectory() as d:
    d = pathlib.Path(d)
    (d / "s.json").write_text(json.dumps(st))
    subprocess.run([sys.executable, str(ROOT / "tools/bench/bench.py"), str(d / "s.json"), str(d / "o")], env=dict(os.environ, WINDOW="1280,800", BENCH_SECS="80"), check=True)
    for k in KEYS:
        Image.open(d / "o" / (k + ".png")).convert("RGB").crop((0, 0, 1200, 640)).save(ROOT / "theme/assets" / ("place-%s.webp" % k), quality=80, method=6)
