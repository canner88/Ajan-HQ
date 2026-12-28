from playwright.sync_api import sync_playwright
from datetime import datetime,timezone
import json, subprocess,os,pathlib
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 context=b.new_context(viewport={'width':1280,'height':800});page=context.new_page();errors=[];ext=[];warnings=[]
 def watch(tab):
  tab.on('pageerror',lambda e:errors.append(str(e)));tab.on('console',lambda m:warnings.append(m.text[:200]) if m.type in ['warning','error'] else None);tab.on('request',lambda r:ext.append(r.url) if not r.url.startswith(('http://127.0.0.1:4794','blob:','data:')) else None)
 watch(page)
 page.goto('http://127.0.0.1:4794/',wait_until='domcontentloaded');page.locator('#scene[data-materials="5"]').wait_for(timeout=120000);page.locator('#scene[data-textured-humans="14"]').wait_for(timeout=120000)
 report=json.loads(page.locator('#scene').get_attribute('data-contacts'));pathlib.Path('evidence/v7-contacts.json').write_text(page.locator('#scene').get_attribute('data-contact-details'));print('CONTACTS',report,flush=True)
 assert all(report[k]==0 for k in ['table','keyboard','chairBack','seat','accessories']),report
 assert page.locator('#room-labels .room-tag').count()==8
 page.screenshot(path='evidence/v7-office.png',timeout=90000)
 page.locator('#map button').nth(1).click();page.locator('#details .task-btn').first.click();page.get_by_role('button',name='İnsan modeline yakın bak').click();page.wait_for_timeout(400);page.screenshot(path='evidence/v7-seated.png',timeout=90000)
 page.get_by_role('button',name='İskeleti göster / gizle').click();assert page.locator('#scene').get_attribute('data-skeleton')=='on';assert int(page.locator('#scene').get_attribute('data-skeleton-bones'))>=50;page.get_by_role('button',name='İskeleti göster / gizle').click()
 page.locator('nav button[data-view=manager]').click();assert page.locator('#workspace-content').get_by_text('Ölçülmedi',exact=True).count()==4
 assert page.locator('#workspace-content .manager-row').count()==6;page.screenshot(path='evidence/v7-manager.png',timeout=30000)
 page.locator('nav button[data-view=station]').click();page.locator('#workspace-content select').first.select_option('office-v6-real-interior');assert page.locator('#workspace-content').get_by_text('Ajan sağlayıcı gözlemi bağlı değil.',exact=False).is_visible()
 page.locator('#workspace-content img.proof').wait_for(timeout=20000);page.wait_for_timeout(250);assert page.locator('#workspace-content img.proof').evaluate('(img)=>img.naturalWidth>0')
 page.screenshot(path='evidence/v7-station.png',timeout=30000)
 page.locator('nav button[data-view=presentation]').click();page.get_by_text('Sunum ve doğrulama odası',exact=True).wait_for(timeout=15000);assert page.locator('#workspace-content select').count()>=3
 page.locator('#workspace-content select').nth(1).select_option('v2');page.locator('#workspace-content select').nth(2).select_option('v6');page.wait_for_timeout(500);page.screenshot(path='evidence/v7-presentation.png',timeout=30000)
 page.locator('#workspace-content select').first.select_option('ebru');assert page.get_by_text('Damlama matematik laboratuvarı',exact=True).is_visible()
 # Actual independent local technical previews; no mic or game claim.
 demo=context.new_page();watch(demo);demo.goto('http://127.0.0.1:4794/demos/ebru.html',wait_until='domcontentloaded');demo.locator('#result').wait_for();demo.wait_for_timeout(300);a=demo.locator('#result').inner_text();demo.locator('#time').fill('24');demo.locator('#time').dispatch_event('input');assert demo.locator('#result').inner_text()!=a
 demo.goto('http://127.0.0.1:4794/demos/avatar.html',wait_until='domcontentloaded');demo.locator('#repeat').click();demo.wait_for_timeout(300);assert demo.locator('#chart').count()==1;demo.close()
 # Existing queue is unchanged; record only controlled test observation in isolated file.
 page.locator('nav button[data-view=manager]').click();event={'runId':'browser-fixture','taskId':'office-v7-command-center','source':'manual-test','status':'running','observedAt':datetime.now(timezone.utc).isoformat(),'inputTokens':123,'outputTokens':45,'cachedInputTokens':12,'reportedCostMicros':125000,'currency':'USD','costBasis':'provider-reported'}
 subprocess.run(['node','src/observer-cli.mjs',os.environ['TMP_STATE'],os.environ['TMP_OBS'],'record',json.dumps(event)],check=True,capture_output=True,text=True);page.locator('#workspace-content').get_by_text('123',exact=True).wait_for(timeout=20000);assert page.locator('#workspace-content').get_by_text('45',exact=True).is_visible()
 page.locator('nav button[data-view=station]').click();page.locator('#workspace-content select').first.select_option('office-v7-command-center');assert page.locator('#workspace-content').get_by_text('manual-test · running',exact=False).is_visible()
 assert not errors,errors;assert not ext,ext
 print(json.dumps({'humans':14,'materials':5,'rooms':8,'contacts':report,'skeleton':True,'manager_unknown_before_real_record':True,'station_archived_proof':True,'presentation_compare':True,'local_ebru_avatar_technical_demos':True,'isolated_cli_observation_live_update':True,'page_errors':errors,'external_requests':ext,'warnings':warnings[:20]}),flush=True)
 b.close()
