// Serwer jest w czesci/1.js, 2.js… (strona GitHuba nie przyjmuje dlugich plikow); tu sklejamy go i uruchamiamy.
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'czesci');
const src=fs.readdirSync(dir).filter(f=>/^\d+\.js$/.test(f)).sort((a,b)=>parseInt(a)-parseInt(b)).map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('');
const out=path.join(__dirname,'server.js');
fs.writeFileSync(out,src);
require(out);
