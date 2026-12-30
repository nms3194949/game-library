from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
html=Path(sys.argv[1]).read_text()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':900},device_scale_factor=1);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content(html);page.locator('#hero').wait_for(state='visible');assert page.locator('.game-card').count()==5
 page.locator('[data-id=richman]').click();assert page.locator('#name').inner_text()=='小燕子決戰大富翁';assert page.locator('#start').get_attribute('href')=='/go/richman';page.wait_for_timeout(250)
 page.screenshot(path='/mnt/data/MOMO_Game_Center_V2_Desktop.png',full_page=True)
 page.locator('#favorite').click();page.locator('[data-view=favorites]').click();assert page.locator('.game-card').count()==1
 page.locator('[data-view=all]').click();page.locator('#search').fill('O2Jam');assert page.locator('.game-card').count()==1;assert page.locator('#name').inner_text()=='O2Jam'
 page.locator('#search').fill('no match');assert page.locator('#empty').is_visible();assert not page.locator('#hero').is_visible()
 page.locator('#search').fill('');page.locator('[data-id=richman]').click();page.locator('#next').click();assert page.locator('#name').inner_text()=='大富翁3'
 page.locator('[data-detail=save]').click();assert '本機存檔' in page.locator('#detail-content').inner_text()
 page.locator('[data-id=richman]').click();page.locator('#start').click();page.locator('[data-view=recent]').click();assert page.locator('.game-card').count()==1
 for w,h in [(390,844),(320,700),(768,1024),(1024,768)]:
  m=b.new_page(viewport={'width':w,'height':h});m.set_content(html);m.locator('#hero').wait_for(state='visible');m.locator('[data-id=richman]').click();m.wait_for_timeout(300);assert m.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'overflow {w}'
  if w==390:m.screenshot(path='/mnt/data/MOMO_Game_Center_V2_Mobile.png',full_page=True)
  m.close()
 assert not errors,errors
 b.close();print('PASS: 5 games, scene switch, go href, favorites, search, empty state, carousel, detail, recent play, 4 responsive widths, no uncaught JS errors (embedded preview only)')
