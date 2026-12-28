from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1440,'height':900});errors=[];ext=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:ext.append(r.url) if not r.url.startswith(('http://127.0.0.1:4787','blob:','data:')) else None)
 page.goto('http://127.0.0.1:4787/studio/',wait_until='domcontentloaded');page.wait_for_function("document.querySelector('#signal').textContent.includes('Yerel bağlantı')",timeout=20000)
 page.wait_for_timeout(900);page.screenshot(path='evidence/loop2-studio.png',timeout=25000)
 page.locator('nav button[data-view=board]').click();assert page.locator('#workspace .col').count()==6;assert page.locator('#workspace .task-btn').count()==10
 page.locator('#workspace select').first.select_option('agent-office');assert page.locator('#workspace .task-btn').count()==3
 page.get_by_label('Görev ara').fill('kuyruğunu');assert page.locator('#workspace .task-btn').count()==1
 page.get_by_label('Görev ara').fill('');page.locator('#workspace select').first.select_option('');page.screenshot(path='evidence/loop2-kanban.png')
 page.get_by_role('button',name='Görev taslağı +').click();page.get_by_placeholder('Görev başlığı').fill('Yeni test görevi');page.get_by_placeholder('gorev-kimligi').fill('test-draft');page.get_by_role('button',name='Taslak oluştur').click();draft=json.loads(page.get_by_label('JSON taslağı').input_value());assert draft['id']=='test-draft'
 assert page.locator('#workspace .task-btn').count()==10
 page.locator('nav button[data-view=meeting]').click();page.get_by_role('button',name='Engeller',exact=True).click();assert page.locator('#workspace .task-btn').count()==6;page.screenshot(path='evidence/loop2-meeting.png')
 page.locator('nav button[data-view=evidence]').click();page.get_by_role('button',name='Ofis v2 — gerçek Chromium görüntüsü').click();page.wait_for_selector('img.proof');assert page.locator('img.proof').evaluate('(img)=>img.complete&&img.naturalWidth>0')
 page.screenshot(path='evidence/loop2-proof.png')
 assert not errors,errors;assert not ext,ext
 print(json.dumps({'loop':2,'kanban':6,'tasks':10,'project_filter':True,'search':True,'draft_readonly':True,'meeting_blockers':6,'actual_proof_image':True,'errors':errors,'external':ext}));b.close()
