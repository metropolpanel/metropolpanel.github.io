// Metropol Business reklam filmi – kare kare 4K render
// Kullanım: node render.js [--scale 2] [--from 0] [--to 30] [--out video.mp4] [--stills 1,6,12]
// Gereken: Node, Playwright (Chromium), ffmpeg ve aynı klasörde npm i react@18.3.1 react-dom@18.3.1 htm@3.1.1 @fontsource/outfit @fontsource/inter
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),http=require('http'),{spawn}=require('child_process');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>0?process.argv[i+1]:d};
const SCALE=+arg('scale',2),FROM=+arg('from',0),TO=+arg('to',30),FPS=30,OUT=arg('out','video_raw.mp4'),STILLS=arg('stills','');
const NM=path.resolve(arg('nm',path.join(__dirname,'node_modules')))+'/';const ROOT=path.resolve(__dirname,'..','..');
const FONT_CSS=['outfit:500,600,700','inter:400,500,600'].map(s=>{const[f,ws]=s.split(':');return ws.split(',').map(w=>['latin','latin-ext'].map(sub=>`@font-face{font-family:'${f[0].toUpperCase()+f.slice(1)}';font-weight:${w};font-display:block;src:url(https://fonts.googleapis.com/fs/${f}/files/${f}-${sub}-${w}-normal.woff2) format('woff2')}`).join('')).join('')}).join('');
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});r.end(b)})}).listen(+arg('port',8765));
(async()=>{
  const b=await chromium.launch({args:['--force-color-profile=srgb','--disable-gpu-vsync']});
  const p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:SCALE});
  p.on('pageerror',e=>console.error('SAYFA HATASI',e.message));
  await p.context().route('**/*',r=>{const u=r.request().url();
    if(u.includes('react-dom'))return r.fulfill({body:fs.readFileSync(NM+'react-dom/umd/react-dom.production.min.js'),contentType:'text/javascript'});
    if(u.includes('/react/'))return r.fulfill({body:fs.readFileSync(NM+'react/umd/react.production.min.js'),contentType:'text/javascript'});
    if(u.includes('htm.umd'))return r.fulfill({body:fs.readFileSync(NM+'htm/dist/htm.umd.js'),contentType:'text/javascript'});
    if(u.includes('fonts.googleapis.com/fs/'))return r.fulfill({body:fs.readFileSync(NM+'@fontsource/'+u.split('/fs/')[1]),contentType:'font/woff2'});
    if(u.includes('fonts.googleapis.com'))return r.fulfill({body:FONT_CSS,contentType:'text/css'});
    if(u.startsWith('http://localhost'))return r.continue();return r.abort()});
  await p.goto('http://localhost:'+arg('port',8765)+'/business/film/index.html');await p.evaluate(()=>window.ready());await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(800);
  if(STILLS){for(const s of STILLS.split(',')){await p.evaluate(()=>{});}
    let t0=0;for(const s of STILLS.split(',').map(Number)){for(let f=Math.round(t0*FPS);f<=Math.round(s*FPS);f++)await p.evaluate(t=>window.seek(t),f/FPS);t0=s;await p.screenshot({path:`kare_${s}.png`});console.log('kare',s)}
    fs.writeFileSync(path.join(__dirname,'sfx.json'),JSON.stringify(await p.evaluate(()=>window.SFX.sort((a,b)=>a.t-b.t))));
    await b.close();srv.close();return}
  const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',FPS,'-c:v','mjpeg','-i','-','-c:v','libx264','-preset','slow','-crf','14','-pix_fmt','yuv420p','-profile:v','high','-level','5.2','-movflags','+faststart',OUT],{stdio:['pipe','inherit','inherit']});
  const n0=Math.round(FROM*FPS),n1=Math.round(TO*FPS);
  for(let f=0;f<n0;f++)await p.evaluate(t=>window.seek(t),f/FPS); // durumu sırayla kur
  const st=Date.now();
  for(let f=n0;f<n1;f++){await p.evaluate(t=>window.seek(t),f/FPS);const buf=await p.screenshot({type:'jpeg',quality:94});if(!ff.stdin.write(buf))await new Promise(r=>ff.stdin.once('drain',r));if(f%30===0)console.log(`kare ${f}/${n1} ${((Date.now()-st)/1000).toFixed(0)}sn`)}
  fs.writeFileSync(path.join(__dirname,'sfx.json'),JSON.stringify(await p.evaluate(()=>window.SFX.filter((v,i,a)=>a.findIndex(x=>x.t===v.t&&x.k===v.k)===i).sort((a,b)=>a.t-b.t))));
  ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();srv.close();console.log('bitti',OUT);
})();
