    for(const o of R){o.msgs=0;if(st.length)send(o,{t:'S',s:st});send(o,{t:'CS',s:cst});if(rst.length)send(o,{t:'RS',s:rst})}
  }
},80);

setInterval(()=>{
  for(const R of rooms.values()){
    const r=[...R.rank.entries()].map(([n,v])=>[n,v.b,v.e]).sort((a,b)=>b[1]-a[1]).slice(0,10);
    for(const o of R){send(o,{t:'rank',r});send(o,{t:'ch',tot:CH.tot,goal:CHGOAL})}
  }
},2500);

srv.listen(PORT,()=>console.log(`Gniotki Online: serwer miasteczek (4-10 graczy) działa na http://localhost:${PORT}`));
