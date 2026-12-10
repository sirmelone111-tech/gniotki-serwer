const QCHAT=['Hej wszystkim! 👋','Kto na Piłkę 3D? ⚽','Chodźcie na Wyścigi! 🏎️','Robimy Turniej Szkoły! 🎓','Startujemy Event w mieście! 🏃','Ale super mecz! 🔥','Odwiedźcie mój Domek! 🏠','Powodzenia! 🏆'];
const clean=(s,lim=20)=>String(s||'').replace(/[<>&"]/g,'').slice(0,lim);
const PTS=[10,7,5,3];
function send(ws,o){if(ws.readyState===1)ws.send(JSON.stringify(o))}
function bc(R,o,skip){for(const x of R)if(x!==skip)send(x,o)}
function peerInfo(o){return{id:o.id,name:o.name,gi:o.gi,of:o.of,loc:o.loc||'city',cx:o.cx||0,cz:o.cz||10,ca:o.ca||0,cmv:o.cmv||0}}

function tourNext(R){const T=R.tour;if(!T)return;T.round++;T.res={};bc(R,{t:'tour_go',round:T.round,of:T.of});clearTimeout(T.tm);T.tm=setTimeout(()=>tourClose(R),5000+200000)}
function tourClose(R){
  const T=R.tour;if(!T||T.closing)return;T.closing=1;clearTimeout(T.tm);
  const rs=Object.entries(T.res).sort((a,b)=>b[1].m-a[1].m);
  rs.forEach(([id],i)=>{T.pts[id]=(T.pts[id]||0)+(PTS[i]||2)});
  const table=Object.entries(T.pts).map(([id,p])=>[T.names[id]||'Gracz',p,T.res[id]?T.res[id].m:0,+id]).sort((a,b)=>b[1]-a[1]);
  T.closing=0;
  if(T.round<T.of){bc(R,{t:'tour_res',round:T.round,of:T.of,table});T.tm=setTimeout(()=>tourNext(R),12000)}
  else{bc(R,{t:'tour_end',table});R.tour=null}
}

function broadcastInvite(R){
  if(!R.inv)return;
  const I=R.inv;
  bc(R,{t:'inv_upd',gid:I.gid,gn:I.gn,by:I.by,byId:I.byId,opts:I.opts,bots:I.bots,ready:[...I.ready],decl:[...I.decl],maxP:R.maxP});
}

function broadcastSession(R){
  if(!R.sess)return;
  const rows=Object.values(R.sess.scores).sort((a,b)=>b.sc-a.sc);
  bc(R,{t:'sess_upd',gid:R.sess.gid,rows});
}

function endCityEvent(R){
  if(!R.ev)return;
  clearTimeout(R.ev.tm);
  const table=Object.values(R.ev.scores).sort((a,b)=>b.sc-a.sc);
  bc(R,{t:'ev_end',kind:R.ev.kind,table});
  R.ev=null;
}

wss.on('connection',ws=>{
  ws.id=nextId++;ws.room=null;ws.st=null;ws.msgs=0;ws.loc='city';ws.cx=0;ws.cz=10;ws.ca=0;ws.cmv=0;
  ws.on('message',buf=>{
    if(++ws.msgs>90)return;
    let m;try{m=JSON.parse(buf)}catch(e){return}

    if(m.t==='hello'){
      const code=clean(m.room,20).toUpperCase()||'GNIOT';
      let R=rooms.get(code);
      if(!R){
        R=new Set();R.rank=new Map();
        R.maxP=Math.max(4,Math.min(10,m.maxP|0||8));
        R.pub=m.pub!==false;
        R.hostId=ws.id;R.hostName=clean(m.name)||'Gniotek';
        R.inv=null;R.sess=null;R.ev=null;R.szk=null;
        rooms.set(code,R);
      }
      if(R.size>=R.maxP)return send(ws,{t:'full',max:R.maxP});
      ws.room=code;ws.name=clean(m.name)||'Gniotek';
      ws.fc=/^[A-Z2-9]{6}$/.test(m.fc||'')?m.fc:null;
      if(ws.fc)online.set(ws.fc,ws);
      ws.gi=Math.max(0,Math.min(66,m.gi|0));
      ws.of=Array.isArray(m.of)?m.of.slice(0,10).map(x=>x|0):[];
      R.add(ws);
      send(ws,{
        t:'welcome',id:ws.id,room:code,maxP:R.maxP,hostId:R.hostId,pub:R.pub,
        peers:[...R].filter(o=>o!==ws).map(peerInfo),
        ev:R.ev?{kind:R.ev.kind,seed:R.ev.seed,left:Math.max(0,Math.round((R.ev.endsAt-Date.now())/1000)),scores:Object.values(R.ev.scores)}:null
      });
      bc(R,{t:'join',...peerInfo(ws)},ws);
      if(R.inv)broadcastInvite(R);
      return;
    }

    const R=rooms.get(ws.room);if(!R)return;

    // Ustawienia miasteczka (host może zmienić limit 4-10 graczy i widoczność)
    if(m.t==='town_cfg'&&ws.id===R.hostId){
      if(m.maxP!=null)R.maxP=Math.max(4,Math.min(10,m.maxP|0));
      if(m.pub!=null)R.pub=!!m.pub;
      bc(R,{t:'town_cfg',maxP:R.maxP,pub:R.pub,hostId:R.hostId});
      return;
    }

    // Zmiana gniotka / stroju / lokalizacji w mieście
    if(m.t==='profile'){
      if(m.name)ws.name=clean(m.name)||ws.name;
      if(m.gi!=null)ws.gi=Math.max(0,Math.min(66,m.gi|0));
      if(Array.isArray(m.of))ws.of=m.of.slice(0,10).map(x=>x|0);
      if(m.loc)ws.loc=clean(m.loc,16);
      bc(R,{t:'peer_upd',...peerInfo(ws)},ws);
      return;
    }

    // Pozycja 3D gracza w Mieście Gniotków
