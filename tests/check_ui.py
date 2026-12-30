from playwright.sync_api import sync_playwright
from pathlib import Path
import json
BASE='http://127.0.0.1:8765'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(BASE);page.locator('#hero').wait_for(state='visible');assert page.locator('.game-card').count()==5
 page.locator('[data-id=richman]').click();assert page.locator('#name').inner_text()=='小燕子決戰大富翁';assert page.locator('#start').get_attribute('href')=='/go/richman'
 page.screenshot(path='/mnt/data/MOMO_Game_Center_V2_Desktop.png',full_page=True)
 page.locator('#favorite').click();page.locator('[data-view=favorites]').click();assert page.locator('.game-card').count()==1
 page.locator('[data-view=all]').click();page.locator('#search').fill('O2Jam');assert page.locator('.game-card').count()==1;assert page.locator('#name').inner_text()=='O2Jam'
 page.locator('#search').fill('no match');assert page.locator('#empty').is_visible();assert not page.locator('#hero').is_visible()
 page.locator('#search').fill('');page.locator('[data-id=richman]').click();page.locator('#next').click();assert page.locator('#name').inner_text()=='大富翁3'
 page.locator('[data-detail=save]').click();assert '本機存檔' in page.locator('#detail-content').inner_text()
 page.locator('[data-id=richman]').click();page.locator('#start').click();assert page.url.endswith('/go/richman');page.go_back();page.locator('#hero').wait_for(state='visible');page.locator('[data-view=recent]').click();assert page.locator('.game-card').count()==1
 # mocked auth login: actual PBKDF2 computation, fake API only
 auth=browser.new_page(viewport={'width':390,'height':844});state={'ok':False,'key':None}
 games=page.request.get(BASE+'/api/state').json()['games']
 def handle_state(route):route.fulfill(json={'ok':True,'games':games} if state['ok'] else {'ok':False,'salt':'preview-test-salt'})
 def handle_login(route):
  body=route.request.post_data_json;state['key']=body['key'];state['ok']=True;route.fulfill(json={'ok':True})
 auth.route('**/api/state',handle_state);auth.route('**/api/login',handle_login);auth.goto(BASE);auth.locator('#login').wait_for(state='visible');auth.locator('#pass').fill('demo-password');auth.locator('#lgo').click();auth.locator('#hero').wait_for(state='visible');assert len(state['key'])==64
 import hashlib
 assert state['key']==hashlib.pbkdf2_hmac('sha256',b'demo-password',b'preview-test-salt',600000,32).hex()
 for w,h in [(390,844),(320,700),(768,1024),(1024,768)]:
  m=browser.new_page(viewport={'width':w,'height':h});m.goto(BASE);m.locator('#hero').wait_for(state='visible');m.locator('[data-id=richman]').click();m.wait_for_timeout(250);assert m.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'overflow {w}'
  if w==390:m.screenshot(path='/mnt/data/MOMO_Game_Center_V2_Mobile.png',full_page=True)
  m.close()
 assert not errors,errors
 browser.close()
 print('PASS: five games, scene switch, go route, favorites, search, empty state, carousel, save detail, recent play, PBKDF2, 4 responsive widths, no uncaught JS errors')
