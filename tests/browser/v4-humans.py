from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':900});errors=[];ext=[];warnings=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:warnings.append(m.text[:200]) if m.type in ['warning','error'] else None)
 page.on('request',lambda r:ext.append(r.url) if not r.url.startswith(('http://127.0.0.1:4788','blob:','data:')) else None)
 page.goto('http://127.0.0.1:4788/',wait_until='domcontentloaded');page.get_by_text('● Yerel bağlantı',exact=True).wait_for(timeout=25000)
 page.locator('#scene[data-textured-humans="11"]').wait_for(timeout=55000)
 page.wait_for_timeout(500)
 page.screenshot(path='evidence/v4-real-humans-overview.png',timeout=50000)
 page.locator('#map button').first.click()
 page.locator('#details .task-btn').filter(has_text='Elif Ops kuyruğunu').click()
 page.get_by_role('button',name='İnsan modeline yakın bak').click()
 page.wait_for_timeout(800)
 page.screenshot(path='evidence/v4-real-human-close.png',timeout=50000)
 page.locator('#map button').nth(1).click();page.locator('#details .task-btn').first.click();page.get_by_role('button',name='İnsan modeline yakın bak').click();page.wait_for_timeout(700)
 page.screenshot(path='evidence/v4-real-human-female.png',timeout=50000)
 assert not errors,errors;assert not ext,ext
 print(json.dumps({'humans':page.locator('#scene').get_attribute('data-humans'),'failed':page.locator('#scene').get_attribute('data-failed-humans'),'page_errors':errors,'external':ext,'warnings':warnings[:30]}))
 b.close()
