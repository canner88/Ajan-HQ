from playwright.sync_api import sync_playwright
import json,pathlib
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1280,'height':800});errors=[];ext=[];warn=[]
 page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:warn.append(m.text[:200]) if m.type in ['warning','error'] else None);page.on('request',lambda r:ext.append(r.url) if not r.url.startswith(('http://127.0.0.1:4793','blob:','data:')) else None)
 page.goto('http://127.0.0.1:4793/',wait_until='domcontentloaded');page.locator('#scene[data-materials="5"]').wait_for(timeout=120000);page.locator('#scene[data-textured-humans="13"]').wait_for(timeout=120000)
 report=json.loads(page.locator('#scene').get_attribute('data-contacts'));pathlib.Path('evidence/v6-contacts.json').write_text(page.locator('#scene').get_attribute('data-contact-details'));print('CONTACTS',report,flush=True)
 # Normal mode verifies full materials and high-detail enclosure.
 page.locator('#map button').nth(1).click();page.locator('#details .task-btn').first.click();page.get_by_role('button',name='İnsan modeline yakın bak').click();page.wait_for_timeout(400);page.screenshot(path='evidence/v6-final-human.png',timeout=90000)
 page.locator('#walk').click();page.wait_for_timeout(250);page.screenshot(path='evidence/v6-final-room.png',timeout=90000)
 page.get_by_role('button',name='İskeleti göster / gizle').click();assert page.locator('#scene').get_attribute('data-skeleton')=='on';page.get_by_role('button',name='İskeleti göster / gizle').click()
 page.locator('#overview').click();page.wait_for_timeout(300);page.screenshot(path='evidence/v6-final-overview.png',timeout=60000)
 print(json.dumps({'humans':page.locator('#scene').get_attribute('data-humans'),'materials':page.locator('#scene').get_attribute('data-materials'),'failed':page.locator('#scene').get_attribute('data-failed-humans'),'contacts':report,'skeleton_bones':page.locator('#scene').get_attribute('data-skeleton-bones'),'page_errors':errors,'external':ext,'warnings':warn[:15]}),flush=True)
 assert not errors,errors;assert not ext,ext;assert all(report[k]==0 for k in ['table','keyboard','chairBack','seat','accessories']),report
 b.close()
