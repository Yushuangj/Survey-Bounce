"""Build a Windows host or source archive from reviewed local outputs."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
import sys
import subprocess

out = Path('output/052')
host = out / 'host'
prefix = 'Survey-Bounce-0.5.2-'
mode = sys.argv[1]
if mode == 'host':
    subprocess.run(['node', 'tools/friend.cjs'],check=True)
    with ZipFile(host/'Friend.zip','w',ZIP_DEFLATED) as friend:
        friend.write(host/'Friend.html','Friend.html')
    files = [host / name for name in (
        'node.exe', 'cloudflared.exe', 'server.cjs', 'Survey-Bounce.html',
        'Friend.zip', 'lan.cmd', 'public.cmd', 'backup.cmd', 'localhost.run.keys', 'copy-link.cmd', 'stop.cmd', 'start.cjs', '先读我.txt',
        'AUDIO-CREDITS.md', 'NODE-LICENSE.txt', 'CLOUDFLARED-LICENSE.txt', 'PHASER-LICENSE.md')]
    files += [p for p in (host / 'node_modules/ws').rglob('*') if p.is_file()]
    base = host
    name = 'Host-Win64'
    for exe, digest in [
        ('node.exe','63c259c81e5d472b5f11c8d506070130cb04a1ecf84b80377a34ed6ec9048088'),
        ('cloudflared.exe','d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba')]:
        if sha256((host/exe).read_bytes()).hexdigest() != digest:
            raise RuntimeError('Review runtime version, license and hash for '+exe)
    assert (host/'Survey-Bounce.html').read_bytes()==(out/'Survey-Bounce.html').read_bytes()
elif mode == 'source':
    files = [Path(x.decode()) for x in subprocess.check_output(['git','ls-files','-z']).split(b'\0') if x]
    base = Path('.')
    name = 'Source'
    files += [p for p in (out/'measure').rglob('*') if p.is_file() and not p.name.startswith('paired-')]
    files.append(out/'base/source.zip')
    files += [out/n for n in ['final-e2e.log','verify.log','duel.log','rejoin.log','portable.log'] if (out/n).exists()]
    for pattern in ['*.webm','*.jpg','*.png','*.json','*.html','*.txt','frozen041.zip']:
        files.extend(p for p in out.glob(pattern) if p.name not in {
            'progress.html','cloud.json','launcher.log','duel.log','browser.log','git-warnings.log','probe.log'})
else:
    raise ValueError('Use host or source')

archive=out/(prefix+name+'.zip')
with ZipFile(archive,'w',ZIP_DEFLATED,compresslevel=4) as z:
    for p in sorted(files):
        z.write(p,p.relative_to(base).as_posix())
with ZipFile(archive) as z:
    assert z.testzip() is None
    assert all(z.read(p.relative_to(base).as_posix())==p.read_bytes() for p in files)
print(archive,len(files),archive.stat().st_size,sha256(archive.read_bytes()).hexdigest())
