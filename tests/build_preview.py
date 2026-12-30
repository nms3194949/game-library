from pathlib import Path
import json,base64,mimetypes,sys
from preview_server import GAMES
ROOT=Path(__file__).resolve().parents[1]/'public'
html=(ROOT/'index.html').read_text();css=(ROOT/'style.css').read_text();js=(ROOT/'app.js').read_text()
# Standalone preview: only the preview copy uses mock data. The deployed app is unchanged.
for p in (ROOT/'art').iterdir():
 mime=mimetypes.guess_type(p.name)[0] or 'application/octet-stream';data='data:'+mime+';base64,'+base64.b64encode(p.read_bytes()).decode();js=js.replace('/art/'+p.name,data)
js=js.replace("$('#start').onclick=()=>{ls.set('lib-t-'+g.id,Date.now());ls.set('lib-last',g.id)}", "$('#start').onclick=e=>{e.preventDefault();ls.set('lib-t-'+g.id,Date.now());ls.set('lib-last',g.id);pick(g.id,false);document.getElementById('preview-banner').textContent='預覽模式：正式網站會開啟 '+g.name;}")
js=js.replace("if(!confirm('登出遊戲庫？已經進去過的遊戲會維持登入，要各自登出。'))return;", "document.getElementById('preview-banner').textContent='預覽模式：不會執行正式站登出';return;")
# Storage may be unavailable in embedded previews; use a per-page fallback.
js=js.replace("const ls = {get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};", "const tempStore={}; const ls={get(k){try{return localStorage.getItem('preview-'+k)}catch{return tempStore[k]||null}},set(k,v){try{localStorage.setItem('preview-'+k,v)}catch{tempStore[k]=v}}};")
mock='window.fetch=async function(url){if(url==="/api/state")return {ok:true,json:async()=>({ok:true,games:'+json.dumps(GAMES,ensure_ascii=False)+'})};throw new Error("Preview only");};'
html=html.replace('<link rel="stylesheet" href="style.css?v=immersive-2.0">','<style>'+css+'</style>')
import re
html=re.sub(r'<link rel="(?:icon|apple-touch-icon|manifest)"[^>]+>','',html)
html=html.replace('<body>','<body><div id="preview-banner" style="padding:6px;text-align:center;font-size:12px;background:#53401f;color:#ffebbd">互動預覽 · 使用模擬遊戲資料，不連線正式網站</div>')
html=html.replace('<script src="app.js?v=immersive-2.0"></script>','<script>'+mock+'\n'+js+'</script>')
# Prevent brand navigating away in standalone preview.
html=html.replace('class="brand" href="/"','class="brand" href="#"')
Path(sys.argv[1] if len(sys.argv)>1 else 'MOMO_Game_Center_V2_Preview.html').write_text(html)
