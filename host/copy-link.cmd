@echo off
"%~dp0node.exe" -e "const a=[...require('fs').readFileSync(process.argv[1],'utf8').matchAll(/([a-z0-9.-]+\.lhr\.life) tunneled with/g)].at(-1);if(a){const u='https://'+a[1];console.log(u);require('child_process').execFileSync(process.env.SystemRoot+'/System32/clip.exe',[],{input:u});console.log('Copied to clipboard. Send to your friend now.')}else console.log('No backup link found.')" "%~dp0public.log"
pause
