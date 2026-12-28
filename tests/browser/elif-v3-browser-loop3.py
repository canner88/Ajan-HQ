from playwright.sync_api import sync_playwright
import json,os,subprocess
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':900});errors=[];ext=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:ext.append(r.url) if not r.url.startswith(('http://127.0.0.1:4787','blob:','data:')) else None)
 page.goto('http://127.0.0.1:4787/',wait_until='domcontentloaded');page.wait_for_function("document.querySelector('#signal').textContent.includes('Yerel bağlantı')",timeout=20000)
 page.wait_for_selector('.room-tag');page.wait_for_timeout(700);assert page.locator('.room-tag').count()==6
 page.screenshot(path='evidence/loop3-studio.png',timeout=25000)
 page.locator('#map button').first.click();assert page.locator('#details .task-btn').count()==4
 page.locator('#details .task-btn').filter(has_text='Stüdyo v3').click();assert 'Aktif görev' in page.locator('#details').inner_text()
 page.locator('#walk').click();assert page.locator('#touch-move').is_visible();page.locator('#touch-move button').first.click();page.wait_for_timeout(500)
 page.screenshot(path='evidence/loop3-walk.png',timeout=25000)
 page.locator('#overview').click();page.get_by_role('button',name='Ekonomik',exact=True).click();assert page.get_by_role('button',name='Normal',exact=True).is_visible()
 page.locator('nav button[data-view=board]').click();assert page.locator('#workspace .task-btn').count()==11
 page.screenshot(path='evidence/loop3-kanban.png',timeout=25000)
 # Actual CLI transition against an isolated copied queue, not the delivery queue.
 subprocess.run(['node','src/cli.mjs',os.environ['TMP_STATE'],'handoff','office-v3-three-loops','engineering','Browser integration fixture evidence'],check=True,capture_output=True,text=True)
 page.get_by_text('QA · 2',exact=True).wait_for(timeout=16000)
 page.locator('nav button[data-view=meeting]').click();page.get_by_role('button',name='Kod / QA',exact=True).click();assert page.locator('#workspace .task-btn').count()==2
 page.screenshot(path='evidence/loop3-meeting.png',timeout=25000)
 page.locator('nav button[data-view=evidence]').click();page.locator('#workspace-content').get_by_role('button',name='Stüdyo v3 — Chromium görüntüsü',exact=True).click();page.locator('img.proof').wait_for();page.wait_for_timeout(500);assert page.locator('img.proof').evaluate('(img)=>img.naturalWidth>0')
 page.locator('nav button[data-view=studio]').click();page.locator('#reset').click()
 # Touch layout and controls: existing viewport remapped to real phone size.
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(700)
 page.screenshot(path='evidence/loop3-mobile.png',timeout=25000)
 assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 page.locator('#walk').click();assert page.locator('#touch-move').is_visible()
 page.locator('nav button[data-view=board]').click();assert page.locator('#workspace').is_visible()
 # Failure is honest and visual task state clears.
 Path(os.environ['TMP_STATE']).write_text('corrupt')
 page.get_by_text('● Kuyruk erişilemiyor',exact=True).wait_for(timeout=16000)
 page.locator('nav button[data-view=studio]').click()
 assert 'Bağlantı bekleniyor' in page.locator('#section-title').inner_text()
 assert not errors,errors;assert not ext,ext
 print(json.dumps({'loop':3,'six_rooms_and_11_tasks':True,'walk_and_touch':True,'low_gpu_control':True,'real_cli_state_transition':True,'qa_agenda':True,'v3_proof':True,'mobile_no_horizontal_overflow':True,'invalid_state_fails_closed':True,'page_errors':errors,'external_requests':ext}))
 b.close()
