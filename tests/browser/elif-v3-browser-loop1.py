from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':900})
 errors=[];ext=[]
 page.on('pageerror',lambda x:errors.append(str(x)))
 page.on('request',lambda r:ext.append(r.url) if not r.url.startswith(('http://127.0.0.1:4787','blob:','data:')) else None)
 page.goto('http://127.0.0.1:4787/studio/',wait_until='domcontentloaded')
 page.wait_for_selector('#scene canvas',timeout=20000)
 page.wait_for_function("document.querySelector('#signal').textContent.includes('Yerel bağlantı')",timeout=20000)
 page.wait_for_timeout(1000)
 page.screenshot(path='evidence/loop1-studio.png',timeout=25000)
 page.locator('#map button').first.click()
 page.wait_for_function("document.querySelector('#section-title').textContent==='Agent Office'")
 assert page.locator('#details .task-btn').count()==3
 page.locator('#details .task-btn').nth(1).click()
 page.wait_for_function("document.querySelector('#section-title').textContent.includes('kuyruğunu')")
 page.locator('#walk').click()
 page.keyboard.down('w');page.wait_for_timeout(300);page.keyboard.up('w')
 page.wait_for_timeout(600)
 page.screenshot(path='evidence/loop1-walk.png',timeout=25000)
 assert not errors,errors
 assert not ext,ext
 print(json.dumps({'loop':1,'canvas':True,'project_rooms':page.locator('#map button').count(),'desk_inspector':True,'walk_controls':True,'errors':errors,'external':ext}))
 b.close()
