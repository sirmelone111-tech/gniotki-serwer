    if(m.t==='pvp_move'){
      const opp=[...R].find(o=>o.id===m.to&&o!==ws);
      if(opp)send(opp,{t:'pvp_move',pid:m.pid,game:m.game,data:m.data,from:ws.id});
      return;
    }
    if(m.t==='pvp_end'){
      const opp=[...R].find(o=>o.id===m.to&&o!==ws);
      if(opp)send(opp,{t:'pvp_end',pid:m.pid,by:ws.name});
      return;
    }

    // === WYŚCIGI 3D ONLINE NA JEDNYM TORZE ===
    if(m.t==='race_st'){
      ws.rst=[+m.tr|0,+m.x||0,+m.y||0,+m.z||0,+m.a||0,+m.lap|0,+m.car|0,m.boost?1:0,m.fin?+m.fin:0];
      return;
    }
    if(m.t==='race_off'){ws.rst=null;return}

    // === WYMIANA KART 1 ZA 1 ONLINE ===
    if(m.t==='trade_ask'){
      const tgt=[...R].find(o=>o.id===m.to&&o!==ws);
      if(!tgt)return;
      send(tgt,{t:'trade_ask',from:ws.id,name:ws.name,offer:clean(m.offer,24),want:clean(m.want,24)});
      return;
    }
    if(m.t==='trade_ans'){
      const host=[...R].find(o=>o.id===m.to&&o!==ws);
      if(!host)return;
      if(m.ok){
        send(host,{t:'trade_done',with:ws.name,give:clean(m.want,24),get:clean(m.offer,24)});
        send(ws,{t:'trade_done',with:host.name,give:clean(m.offer,24),get:clean(m.want,24)});
      }else send(host,{t:'trade_no',name:ws.name});
      return;
    }

    // Synchronizacja Areny 3D (st, ate, gain)
    if(m.t==='st'){ws.st=[+m.x||0,+m.z||0,Math.max(1,Math.min(1e5,+m.m||10)),+m.a||0,m.al?1:0,m.h?1:0];const r=R.rank.get(ws.name)||{b:0,e:0};r.b=Math.max(r.b,Math.round(ws.st[2]));R.rank.set(ws.name,r);return}
    if(m.t==='ate'){for(const o of R)if(o.id===m.v)send(o,{t:'eaten',by:ws.id,name:ws.name});const r=R.rank.get(ws.name)||{b:0,e:0};r.e++;R.rank.set(ws.name,r);return}
    if(m.t==='gain'){for(const o of R)if(o.id===m.v)send(o,{t:'gain',m:Math.max(0,Math.min(5e4,+m.m||0)),from:ws.id});return}

    // Znajomi, domki, turniej areny, wyzwanie tygodnia
    if(m.t==='who'&&Array.isArray(m.l)){const r={};for(const c of m.l.slice(0,50)){const o=online.get(String(c));r[c]=o&&o.readyState===1?{name:o.name,room:o.room}:null}return send(ws,{t:'who',r})}
    if(m.t==='home'&&ws.fc&&m.d&&typeof m.d==='object'){const js=JSON.stringify(m.d);if(js.length<95000){HOMES[ws.fc]={name:ws.name,d:m.d,ts:Date.now(),v:(HOMES[ws.fc]&&HOMES[ws.fc].v)||0};hmDirty=true}return}
    if(m.t==='gethome'){const fc=String(m.fc||'');const h=HOMES[fc];if(!h)return send(ws,{t:'visit',fc,none:1});h.v=(h.v||0)+1;hmDirty=true;send(ws,{t:'visit',fc,name:h.name,d:h.d,v:h.v});const o=online.get(fc);if(o&&o!==ws)send(o,{t:'visited',by:ws.name});return}
    if(m.t==='tour_start'){if(R.tour)return send(ws,{t:'tour_busy'});R.tour={round:0,of:3,pts:{},res:{},names:{}};bc(R,{t:'tour_new',by:ws.name});setTimeout(()=>tourNext(R),3000);return}
    if(m.t==='tour_res'&&R.tour&&R.tour.round){R.tour.res[ws.id]={m:Math.max(0,Math.min(1e6,m.m|0))};R.tour.names[ws.id]=ws.name;if(Object.keys(R.tour.res).length>=R.size)tourClose(R);return}
    if(m.t==='cr'){const v=Math.max(0,Math.min(3000,m.v|0));if(CH.w!==weekKey())CH={w:weekKey(),tot:0};CH.tot+=v;chDirty=true;return}
  });

  ws.on('close',()=>{
    if(ws.fc&&online.get(ws.fc)===ws)online.delete(ws.fc);
    const R=rooms.get(ws.room);if(!R)return;
    R.delete(ws);
    if(R.hostId===ws.id&&R.size){const nxt=[...R][0];R.hostId=nxt.id;R.hostName=nxt.name;bc(R,{t:'town_cfg',maxP:R.maxP,pub:R.pub,hostId:R.hostId})}
    if(R.tour&&R.tour.round&&Object.keys(R.tour.res).length>=R.size&&R.size)tourClose(R);
    if(!R.size){if(R.tour)clearTimeout(R.tour.tm);if(R.ev)clearTimeout(R.ev.tm);rooms.delete(ws.room);return}
    bc(R,{t:'leave',id:ws.id});
  });
});

// Synchronizacja pozycji Areny (15 Hz) i Miasta 3D (12 Hz)
setInterval(()=>{
  for(const R of rooms.values()){
    const st=[...R].filter(o=>o.st).map(o=>[o.id,...o.st]);
    const cst=[...R].map(o=>[o.id,Math.round(o.cx*10)/10,Math.round(o.cz*10)/10,Math.round(o.ca*100)/100,o.cmv,o.loc]);
    const rst=[...R].filter(o=>o.rst).map(o=>[o.id,...o.rst]);
