"""Optional evidence recorder. Run with Python 3, Playwright and an installed Chromium."""
import base64,datetime,json,math,pathlib,shutil,subprocess,sys,hashlib,platform
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding='utf-8')
P=pathlib.Path
root=P(__file__).resolve().parent.parent
dest=P(sys.argv[1]).resolve()
dest.mkdir(parents=True,exist_ok=False)
ref=dest/'fresh'
shutil.copytree(root/'reference',ref)
ev=dest/'evidence'
ev.mkdir()
report={}
def log(k,v):
 print(k,json.dumps(v,ensure_ascii=False),flush=True)
 report[k]=v
def assertcase(k,v,ok):
 log(k,{'actual':v,'pass':bool(ok)})
 if not ok: raise AssertionError(k)
def snap(name):
 page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))')
 return page.screenshot(path=ev/(name+'.png'),full_page=True,timeout=60000)
def val(sel,prop='value'):
 return page.locator(sel).evaluate('(el,p)=>el[p]',prop)
def active():
 return page.locator('.current code').inner_text()
def click(sel):page.locator(sel).click()
def set_z(v):
 page.locator('#depth').fill(str(v));page.keyboard.press('Enter')
def pick(x,y):
 page.mouse.click(x,y+64)
 return active()
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
log('environment',[datetime.datetime.now().astimezone().isoformat(),platform.system(),platform.release(),platform.python_version(),subprocess.check_output(['node','-v'],text=True).strip()])
hashes={p.name:digest(p) for p in ref.iterdir() if p.is_file()}
log('fresh_files',hashes)
server=subprocess.Popen(['node','serve.mjs'],cwd=ref,stdout=subprocess.PIPE,text=True)
try:
 url=server.stdout.readline().strip()
 assert url.startswith('http://127.0.0.1:')
 log('node serve.mjs',url)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=sys.argv[2] if len(sys.argv)>2 else None,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--renderer-process-limit=1'],timeout=90000)
  log('Chromium',browser.version)
  ctx=browser.new_context(viewport={'width':1280,'height':820},device_scale_factor=1)
  page=ctx.new_page()
  page.set_default_timeout(60000)
  failures=[];warnings=[];external=[]
  page.on('pageerror',lambda e:failures.append(str(e)))
  page.on('console',lambda m:(failures if m.type=='error' else warnings).append(m.text) if m.type in ['warning','error'] else None)
  def route(r):
   if r.request.url.startswith(url) or r.request.url.startswith('file:'):r.continue_()
   else:external.append(r.request.url);r.abort()
  ctx.route('**/*',route)
  page.goto(url)
  assertcase('start',[active(),val('#model','width'),val('#error','hidden')],active()=='P03' and val('#model','width')==1000 and val('#error','hidden'))
  # Independent SVG silhouettes from the input master compared with rasterised WebGL alpha.
  for n,name in enumerate(['front','iso','end']):
   click('[data-view="'+str(n)+'"]');page.mouse.move(2,2);snap(name)
   master=(root/'inputs'/(name+'.svg')).read_text(encoding='utf8')
   m=page.evaluate("""async src=>{
    let doc=new DOMParser().parseFromString(src,'image/svg+xml');
    if(doc.querySelector('parsererror'))throw Error('SVG syntax');
    let xml='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="720" viewBox="0 64 1000 720">'+
      [...doc.querySelectorAll('polygon')].map(el=>{el.removeAttribute('stroke');el.setAttribute('fill','black');return new XMLSerializer().serializeToString(el)}).join('')+'</svg>';
    let img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);await img.decode();
    const cv=document.createElement('canvas');cv.width=1000;cv.height=720;
    let c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0);
    const A=c.getImageData(0,0,1000,720).data;c.clearRect(0,0,1000,720);c.drawImage(document.querySelector('#model'),0,0);
    const B=c.getImageData(0,0,1000,720).data,out=c.createImageData(1000,720);
    let u=0,over=0,a=[1000,720,0,0],b=a.slice();
    function grow(t,x,y){t[0]=Math.min(t[0],x);t[1]=Math.min(t[1],y);t[2]=Math.max(t[2],x+1);t[3]=Math.max(t[3],y+1)}
    for(let i=0;i<A.length;i+=4){
     const x=(i/4)%1000,y=Math.floor(i/4000),p=A[i+3]>=128,q=B[i+3]>=128;
     if(p)grow(a,x,y);if(q)grow(b,x,y);if(p||q)u++;if(p&&q)over++;
     out.data.set(p&&q?[33,69,87,255]:p?[233,101,40,255]:q?[14,184,189,255]:[240,245,247,255],i);
    }
    c.putImageData(out,0,0);
    let row=document.querySelector('.current').getBoundingClientRect();
    return {design:a,render:b,delta:b.map((e,i)=>e-a[i]),iou:over/u,activeRow:[row.x,row.y,row.width,row.height],png:cv.toDataURL().split(',')[1]};
   }""",master)
   (ev/(name+'-overlay.png')).write_bytes(base64.b64decode(m.pop('png')))
   assertcase('overlay_'+name,m,max(map(abs,m['delta']))<=3 and m['iou']>=.80 and abs(m['activeRow'][1]-364)<=2)
   if not n:
    points=page.evaluate("""()=>['A','B'].map(k=>{let r=document.querySelector('#point'+k).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})""")
    dx=points[1][0]-points[0][0]
    def judge(target):return abs(dx-target)<=1
    assertcase('projection',[points,dx,judge(150),judge(154)],judge(150) and not judge(154))
    assertcase('geometry_scale',m['render'][2]-m['render'][0],abs(m['render'][2]-m['render'][0]-405*2)<=2)
   else:assert not page.locator('#pointA').count()
  click('#reset')
  page.set_viewport_size({'width':1280,'height':720});snap('short')
  short=page.evaluate("""()=>[document.querySelector('canvas').clientWidth,document.querySelector('#pointB').getBoundingClientRect().x-document.querySelector('#pointA').getBoundingClientRect().x]""")
  assertcase('short_view',short,short[0]==1000 and abs(short[1]-150)<=1)
  page.set_viewport_size({'width':1280,'height':820})
  page.wait_for_function("document.querySelector('#model').height===720")
  click('.row:nth-child(4) .pick')
  assert active()=='P04'
  hits=[pick(338,320),pick(560,374),pick(20,350)]
  assertcase('pick_and_blank',hits,hits==['P03','P04','P04'])
  click('.row:nth-child(4) .eye')
  hidden=page.locator('#detail').inner_text()
  behind=pick(711,374)
  assertcase('hidden',[hidden,behind],'已隐藏' in hidden and behind=='P07')
  click('.row:nth-child(4) .pick')
  assert '已隐藏' not in page.locator('#detail').inner_text()
  click('.row:nth-child(2) .eye')
  edges=[]
  for x in (278,279,280):
   click('.row:nth-child(4) .pick')
   edges.append(pick(x,231))
  assertcase('edge_pick',edges,edges[0]=='P01' and edges[1] in ['P01','P03'] and edges[2]=='P03')
  click('.row:nth-child(4) .pick');click('#show')
  assert not page.locator('.off').count() and active()=='P04'
  box=page.locator('#range').bounding_box()
  y=box['y']+box['height']/2;x=box['x']+box['width']/2
  page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+42,y,steps=3);page.mouse.up()
  z=int(val('#depth'))
  assertcase('drag_depth',z,20<z<60)
  snap('depth')
  click('#toggle')
  assert val('#range','disabled') and val('#depth','disabled') and val('#inc','disabled')
  assert pick(560,374)=='P06'
  snap('closed')
  click('#toggle')
  assert int(val('#depth'))==z
  set_z(200);click('#inc')
  hi=[val('#depth'),pick(560,374)]
  set_z(-200);click('#dec')
  click('.row:nth-child(3) .pick')
  lo=[val('#depth'),pick(560,374)]
  set_z(0);click('#inc');step=val('#depth');set_z('');empty=val('#depth');click('#dec')
  assertcase('depth_limits',[hi,lo,step,empty,val('#depth')],hi==['95','P06'] and lo==['-95','P03'] and step==empty=='1' and val('#depth')=='0')
  assert pick(560,374)=='P04'
  click('.row:nth-child(5) .pick');set_z(11)
  click('.row:nth-child(2) .eye')
  page.set_viewport_size({'width':390,'height':844});snap('narrow')
  mobile=[active(),val('#depth'),page.locator('.off').count(),page.evaluate('document.documentElement.scrollWidth'),page.locator('#detail').inner_text()]
  assertcase('narrow',mobile,mobile[:4]==['P05','11',1,390] and '石墨' in mobile[4])
  page.set_viewport_size({'width':1280,'height':820})
  wide=[active(),val('#depth'),page.locator('.row.off code').inner_text()]
  assertcase('back_to_desktop',wide,wide==['P05','11','P02'])
  page.mouse.move(500,438);page.mouse.down();page.mouse.move(398,478,steps=3);page.mouse.up()
  snap('orbit')
  assert not page.locator('[data-view][aria-pressed=true]').count() and active()=='P05'
  page.mouse.wheel(0,-120);page.wait_for_function("document.querySelector('#ratio').textContent==='110%'")
  for _ in range(5):click('#more')
  top=page.locator('#ratio').inner_text()
  assert val('#more','disabled')
  for _ in range(10):click('#less')
  bottom=page.locator('#ratio').inner_text()
  assert val('#less','disabled')
  assertcase('zoom',[top,bottom],top=='160%' and bottom=='60%')
  click('[data-view="1"]')
  assert page.locator('#ratio').inner_text()=='100%' and active()=='P05' and val('#depth')=='11'
  click('#less')
  click('#reset');page.mouse.move(2,2);snap('reset')
  restore=page.evaluate("""()=>[document.querySelector('#depth').value,document.querySelector('.current code').textContent,document.querySelector('#toggle').ariaChecked,document.querySelectorAll('.off').length,document.querySelector('#ratio').textContent,document.querySelector('[data-view][aria-pressed=true]').textContent]""")
  assertcase('reset',restore,restore==['0','P03','true',0,'100%','主视'])
  assertcase('reset_image',digest(ev/'reset.png'),digest(ev/'reset.png')==digest(ev/'front.png'))
  with page.expect_download() as dl:click('#save')
  dl.value.save_as(ev/'export.png')
  png=(ev/'export.png').read_bytes()
  assertcase('export',[len(png),int.from_bytes(png[16:20],'big'),int.from_bytes(png[20:24],'big')],len(png)>10000 and png[16:24]==bytes.fromhex('000003e8000002d0'))
  ctx.set_offline(True)
  page.goto((ref/'index.html').as_uri());snap('file')
  offline=pick(560,374)
  assertcase('offline_file',offline,val('#error','hidden') and offline=='P04')
  page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
  page.reload();snap('no-webgl')
  assertcase('no_webgl_simulation',page.locator('#error').inner_text(),not val('#error','hidden') and val('#save','disabled'))
  log('console_warnings',warnings)
  assertcase('console_and_external',[failures,external],not failures and not external)
  browser.close()
finally:
 server.terminate();server.wait(timeout=15)
 (ev/'measurements.json').open('x',encoding='utf8').write(json.dumps(report,ensure_ascii=False,indent=2))
print('COMPLETE',flush=True)
