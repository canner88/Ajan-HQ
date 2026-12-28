from playwright.sync_api import sync_playwright
from datetime import datetime,timezone,timedelta
import json,os,subprocess,pathlib
base=os.environ.get('V8_TEST_BASE','http://127.0.0.1:4798')
errors=[];ext=[];warnings=[]
def watch(page):
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:warnings.append(m.text[:200]) if m.type in ['warning','error'] else None)
 page.on('request',lambda r:ext.append(r.url) if not r.url.startswith((base,'data:','blob:')) else None)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 c=b.new_context(viewport={'width':1440,'height':900});page=c.new_page();watch(page)
 page.goto(base+'/',wait_until='domcontentloaded')
 page.locator('#scene[data-materials="5"]').wait_for(timeout=120000)
 page.locator('#scene[data-textured-humans="15"]').wait_for(timeout=120000)
 report=json.loads(page.locator('#scene').get_attribute('data-contacts'))
 assert all(report[k]==0 for k in ['table','keyboard','chairBack','seat','accessories']),report
 assert page.locator('#scene').get_attribute('data-live-desks')=='0'
 assert page.locator('#room-labels .room-tag').count()==8
 page.screenshot(path='evidence/v8-studio.png',timeout=90000)
 print('3D 15 humans',report,flush=True,file=__import__('sys').stderr)
 page.locator('nav button[data-view=projects]').click()
 page.locator('.pc-floor').first.wait_for();assert page.locator('.pc-floor').count()==6
 # Select different project, select real task, return to initial project and prepare unapplied draft.
 page.locator('.pc-floor').nth(4).click();assert page.get_by_text('Kat 05 • Ebru Atlası',exact=True).is_visible()
 page.locator('.pc-floor').first.click()
 page.get_by_label('Taslak gerekçesi').fill('Görevin teknik kapsamını incele.')
 page.get_by_role('button',name='JSON taslağı hazırla').click()
 draft=json.loads(page.get_by_label('Üretilen JSON taslağı').input_value());assert draft['applied'] is False
 page.screenshot(path='evidence/v8-draft.png',timeout=30000)
 page.locator('#workspace').evaluate('(el)=>el.scrollTop=0');page.screenshot(path='evidence/v8-projects.png',timeout=30000)
 page.locator('nav button[data-view=live]').click();assert page.get_by_text('Gerçek sağlayıcı henüz bağlanmadı.',exact=False).is_visible()
 page.screenshot(path='evidence/v8-live.png',timeout=30000)
 page.locator('nav button[data-view=diagnostics]').click();assert page.get_by_text('Kayıtlı ölçüm ve kalite merkezi',exact=True).is_visible()
 assert page.get_by_text('Ölçülmedi',exact=True).count()>=8
 page.screenshot(path='evidence/v8-quality.png',timeout=30000)
 # Isolated import, real test event record but no provider marked connected, no fabricated production data.
 ts=datetime.now(timezone.utc);eid=lambda i:(ts+timedelta(milliseconds=i)).strftime('%Y-%m-%dT%H:%M:%S.%f')[:-3]+'Z'
 common={'source':'manual-test','runId':'browser-v8-fixture','taskId':'office-v8-ops-integration'}
 events=[dict(common,eventId='start-event',observedAt=eid(0),kind='start'),dict(common,eventId='test-start-event',observedAt=eid(1),kind='test-start'),dict(common,eventId='test-pass-event',observedAt=eid(2),kind='test-pass'),dict(common,eventId='usage-event',observedAt=eid(3),kind='usage',usage={'basis':'provider-cumulative','inputTokens':321,'outputTokens':87,'cachedInputTokens':110})]
 subprocess.run(['node','src/v8-events-cli.mjs',os.environ['V8_TEST_STATE'],os.environ['V8_TEST_EVENTS'],'import'],input=json.dumps(events),text=True,check=True,capture_output=True)
 page.get_by_text('321',exact=True).wait_for(timeout=20000);assert page.get_by_text('87',exact=True).is_visible()
 page.locator('nav button[data-view=live]').click();assert page.get_by_text('Gerçek sağlayıcı henüz bağlanmadı.',exact=False).is_visible()
 assert page.get_by_text('manual-test · TEST',exact=False).first.is_visible()
 page.locator('nav button[data-view=studio]').click()
 assert page.locator('#scene').get_attribute('data-live-desks')=='0'
 mobile=b.new_context(viewport={'width':390,'height':844},is_mobile=True,device_scale_factor=1,has_touch=True);m=mobile.new_page();watch(m)
 m.goto(base+'/lite/',wait_until='domcontentloaded');m.locator('.room').first.wait_for(timeout=15000)
 assert m.locator('.room').count()==6;assert m.locator('.desk').count()==15
 assert m.locator('canvas').count()==0;assert m.evaluate('document.documentElement.scrollWidth<=innerWidth')
 m.screenshot(path='evidence/v8-mobile.png',timeout=30000,full_page=False)
 m.get_by_role('button',name='Dikkat',exact=True).click();assert m.get_by_text('Karar bekleyen',exact=False).first.is_visible()
 m.get_by_role('button',name='Bağlantılar',exact=True).click();assert m.locator('.linkline').count()>0
 m.get_by_role('button',name='Geçmiş',exact=True).click();assert m.locator('.timeline article').count()>0
 m.get_by_role('button',name='Ofis',exact=True).click();m.get_by_label('Proje seç').select_option('ebru-atlasi');assert m.locator('.room').count()==1
 m.locator('.desk').first.click();assert m.locator('.detail').is_visible()
 assert not errors,errors;assert not ext,ext
 print(json.dumps({'humans':15,'rooms':8,'materials':5,'sampled_contacts':report,'project_elevator':True,'unapplied_draft':True,'missing_telemetry':True,'isolated_provider_test_event':True,'manual_test_not_live':True,'mobile':{'viewport':[390,844],'no_webgl':True,'tabs':4,'filter_and_detail':True},'page_errors':errors,'external_requests':ext,'console_warnings':warnings[:20]}),flush=True)
 b.close()
