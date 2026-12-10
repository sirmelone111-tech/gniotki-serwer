/* Gniotki — zaawansowany serwer gry przez internet (Miasteczka 4–10 graczy, wszystkie 17 gier, Szkoła Online, Eventy w Mieście).
   Uruchom: npm install && npm start   (port: zmienna PORT, domyślnie 8080)
   Serwuje też pliki gry z folderu ../ (albo GAME_DIR), więc wystarczy otworzyć http://localhost:8080 */
const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer}=require('ws');
const PORT=+process.env.PORT||8080,DIR=path.resolve(process.env.GAME_DIR||path.join(__dirname,'..'));
const MIME={
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon',
  '.css':'text/css','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav'
};
const SAVES=path.join(__dirname,'zapisy');try{fs.mkdirSync(SAVES,{recursive:true})}catch(e){}
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',newCode=(n=8)=>Array.from({length:n},()=>ABC[Math.floor(Math.random()*ABC.length)]).join('');

function api(req,res){
  const H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Content-Type':'application/json'};
  if(req.method==='OPTIONS'){res.writeHead(204,H);return res.end()}
  if(req.method==='GET'&&req.url==='/api/miasteczka'){
    const list=[...rooms.entries()].filter(([,R])=>R.pub).map(([code,R])=>({code,host:R.hostName,n:R.size,max:R.maxP,ev:R.ev?R.ev.kind:null}));
    res.writeHead(200,H);return res.end(JSON.stringify({list}));
  }
  const m=req.url.match(/^\/api\/zapis\/([A-Z2-9]{8})$/);
  if(req.method==='GET'&&m){
    return fs.readFile(path.join(SAVES,m[1]+'.json'),(e,d)=>{
      if(e){res.writeHead(404,H);return res.end('{"blad":"Nie ma zapisu o tym kodzie"}')}
      res.writeHead(200,H);res.end(d);
    });
  }
  if(req.method==='POST'&&req.url==='/api/zapis'){
    let body='',big=false;
    req.on('data',c=>{body+=c;if(body.length>450000){big=true;req.destroy()}});
    req.on('end',()=>{
      if(big)return;let o;try{o=JSON.parse(body)}catch(e){res.writeHead(400,H);return res.end('{"blad":"Zły format"}')}
      if(!o||!Array.isArray(o.own)){res.writeHead(400,H);return res.end('{"blad":"To nie jest zapis Gniotków"}')}
      const code=newCode(8);
      fs.writeFile(path.join(SAVES,code+'.json'),JSON.stringify(o),e=>{
        if(e){res.writeHead(500,H);return res.end('{"blad":"Nie udało się zapisać"}')}
        res.writeHead(200,H);res.end(JSON.stringify({kod:code}));
      });
    });
    return;
  }
  res.writeHead(404,H);res.end('{}');
}

const srv=http.createServer((req,res)=>{
  if(req.url.startsWith('/api/'))return api(req,res);
  let p=decodeURIComponent((req.url||'/').split('?')[0]);
  if(p==='/')p='/index.html';
  const f=path.join(DIR,path.normalize(p));
  if(!f.startsWith(DIR)){res.writeHead(403);return res.end()}
  fs.readFile(f,(e,d)=>{
    if(e){res.writeHead(404);return res.end('Nie ma takiego pliku')}
    res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});
    res.end(d);
  });
});

const wss=new WebSocketServer({server:srv,maxPayload:120000});
const rooms=new Map();
let nextId=1;
const online=new Map();

const CHF=path.join(SAVES,'wyzwanie.json');
const weekKey=()=>{const d=new Date();d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10)};
const HMF=path.join(SAVES,'domki.json');
let HOMES={};try{HOMES=JSON.parse(fs.readFileSync(HMF,'utf8'))}catch(e){}
let hmDirty=false;setInterval(()=>{if(hmDirty){hmDirty=false;fs.writeFile(HMF,JSON.stringify(HOMES),()=>{})}},15000);
let CH={w:weekKey(),tot:0};try{CH=JSON.parse(fs.readFileSync(CHF,'utf8'))}catch(e){}
const CHGOAL=1000000;let chDirty=false;
setInterval(()=>{if(CH.w!==weekKey()){CH={w:weekKey(),tot:0};chDirty=true}if(chDirty){chDirty=false;fs.writeFile(CHF,JSON.stringify(CH),()=>{})}},10000);

// Czat: domyślnie tylko szybkie wiadomości z gry (bezpieczne dla dzieci). Własny tekst: CZAT_WOLNY=1
const CZAT_WOLNY=process.env.CZAT_WOLNY==='1';
