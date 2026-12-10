    if(m.t==='city_st'){
      ws.cx=+m.x||0;ws.cz=+m.z||0;ws.ca=+m.a||0;ws.cmv=m.mv?1:0;
      if(m.loc)ws.loc=clean(m.loc,16);
      return;
    }

    // Emotki i szybki czat w mieście
    if(m.t==='emote'){
      bc(R,{t:'emote',id:ws.id,name:ws.name,em:clean(m.em,8)});
      return;
    }
    if(m.t==='chat'){
      const txt=clean(m.s,80);if(txt&&(CZAT_WOLNY||QCHAT.includes(txt)))bc(R,{t:'chat',id:ws.id,name:ws.name,s:txt});
      return;
    }

    // Zaproszenia do WSZYSTKICH 17 gier!
    if(m.t==='inv_open'){
      R.inv={
        gid:clean(m.gid,16),gn:clean(m.gn,32),by:ws.name,byId:ws.id,
        opts:m.opts||{},bots:m.bots!==false,
        ready:new Set([ws.id]),decl:new Set()
      };
      broadcastInvite(R);
      return;
    }
    if(m.t==='inv_resp'&&R.inv){
      if(m.ok){R.inv.ready.add(ws.id);R.inv.decl.delete(ws.id)}
      else{R.inv.decl.add(ws.id);R.inv.ready.delete(ws.id)}
      broadcastInvite(R);
      return;
    }
    if(m.t==='inv_cancel'&&R.inv&&(ws.id===R.inv.byId||ws.id===R.hostId)){
      R.inv=null;bc(R,{t:'inv_cancel'});return;
    }
    if(m.t==='inv_start'&&R.inv&&(ws.id===R.inv.byId||ws.id===R.hostId)){
      const I=R.inv,seed=Math.floor(Math.random()*999999)+1;
      R.sess={gid:I.gid,gn:I.gn,seed,opts:I.opts,bots:I.bots,scores:{}};
      for(const x of R){
        if(I.ready.has(x.id))R.sess.scores[x.id]={id:x.id,name:x.name,gi:x.gi,sc:0,done:0};
      }
      bc(R,{t:'inv_go',gid:I.gid,gn:I.gn,seed,opts:I.opts,bots:I.bots,maxP:R.maxP,players:Object.values(R.sess.scores)});
      R.inv=null;
      return;
    }

    // Postępy i wyniki na żywo w dowolnej z 17 gier (w tym Szkoła Online!)
    if(m.t==='game_prog'&&R.sess){
      R.sess.scores[ws.id]={id:ws.id,name:ws.name,gi:ws.gi,sc:Math.max(0,Math.min(1e7,+m.sc||0)),done:m.done?1:0,info:clean(m.info,24)};
      broadcastSession(R);
      return;
    }

    // Eventy biegania po mapie w Mieście 3D!
    if(m.t==='ev_start'){
      if(R.ev)return send(ws,{t:'ev_busy'});
      const kind=['race_city','crumb_rush','king_zone','hide_seek','relay_island'].includes(m.kind)?m.kind:'race_city';
      const dur=kind==='race_city'||kind==='relay_island'?70:kind==='hide_seek'?55:45;
      const seed=Math.floor(Math.random()*999999)+1;
      R.ev={kind,seed,by:ws.name,endsAt:Date.now()+dur*1000,scores:{}};
      for(const x of R)R.ev.scores[x.id]={id:x.id,name:x.name,gi:x.gi,sc:0};
      R.ev.tm=setTimeout(()=>endCityEvent(R),dur*1000);
      bc(R,{t:'ev_go',kind,seed,dur,by:ws.name});
      return;
    }
    if(m.t==='ev_score'&&R.ev){
      R.ev.scores[ws.id]={id:ws.id,name:ws.name,gi:ws.gi,sc:Math.max(0,Math.min(1e5,+m.sc||0))};
      bc(R,{t:'ev_upd',table:Object.values(R.ev.scores).sort((a,b)=>b.sc-a.sc)});
      if(m.fin&&R.ev.kind==='race_city'){
        // Pierwszy na mecie skraca czas pozostałym do 8s!
        const rem=R.ev.endsAt-Date.now();
        if(rem>9000){clearTimeout(R.ev.tm);R.ev.endsAt=Date.now()+8000;R.ev.tm=setTimeout(()=>endCityEvent(R),8000)}
      }
      return;
    }


    // === PRAWDZIWE PvP 1 na 1 (Szachy 3D, Warcaby 3D, Pojedynek Kart) ===
    if(m.t==='pvp_ask'){
      const tgt=[...R].find(o=>o.id===m.to&&o!==ws);
      if(!tgt)return send(ws,{t:'pvp_err',msg:'Gracz nie jest dostępny w pokoju'});
      send(tgt,{t:'pvp_ask',from:ws.id,name:ws.name,game:clean(m.game,16),gi:ws.gi});
      return;
    }
    if(m.t==='pvp_ans'){
      const host=[...R].find(o=>o.id===m.to&&o!==ws);
      if(!host)return;
      if(!m.ok)return send(host,{t:'pvp_no',name:ws.name});
      const pid='pvp_'+Date.now()+'_'+ws.id;
      const g=clean(m.game,16);
      send(host,{t:'pvp_start',pid,game:g,opp:{id:ws.id,name:ws.name,gi:ws.gi},side:'w'});
      send(ws,{t:'pvp_start',pid,game:g,opp:{id:host.id,name:host.name,gi:host.gi},side:'b'});
      return;
    }
