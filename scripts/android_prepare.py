"""Customize the generated Capacitor Android project: camera permission, app icons, splash.
Run after `npx cap add android` (CI does this)."""
import os, re, shutil
from PIL import Image

RES = 'android/app/src/main/res'
MANIFEST = 'android/app/src/main/AndroidManifest.xml'

m = open(MANIFEST).read()
if 'android.permission.CAMERA' not in m:
    m = m.replace('<uses-permission android:name="android.permission.INTERNET" />',
                  '<uses-permission android:name="android.permission.INTERNET" />\n'
                  '    <uses-permission android:name="android.permission.CAMERA" />\n'
                  '    <uses-feature android:name="android.hardware.camera" android:required="false" />')
    open(MANIFEST, 'w').write(m)

src = Image.open('www/icons/icon-512.png').convert('RGB')
sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for d, px in sizes.items():
    out = f'{RES}/mipmap-{d}'
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        os.remove(os.path.join(out, f))
    icon = src.resize((px, px), Image.LANCZOS)
    icon.save(f'{out}/ic_launcher.png')
    icon.save(f'{out}/ic_launcher_round.png')
shutil.rmtree(f'{RES}/mipmap-anydpi-v26', ignore_errors=True)

# Plain green splash with the sun mark instead of the Capacitor logo.
for d in os.listdir(RES):
    if d.startswith('drawable') and os.path.exists(f'{RES}/{d}/splash.png'):
        w, h = Image.open(f'{RES}/{d}/splash.png').size
        bg = Image.new('RGB', (w, h), '#1d5236')
        s = min(w, h) // 3
        bg.paste(src.resize((s, s), Image.LANCZOS), ((w - s) // 2, (h - s) // 2))
        bg.save(f'{RES}/{d}/splash.png')
print('android prepared')
