// À lancer après chaque modification : node version.cjs
const fs=require('fs'),p=f=>__dirname+'/'+f,lire=f=>fs.readFileSync(p(f),'utf8');
const neutre=f=>lire(f).replace(/\?v=[0-9a-f]+/g,'?v=0').replace(/name="version" content="[0-9a-f]+"/,'name="version" content="0"').replace(/const V="[0-9a-f]+"/,'const V="0"');
const h=require('crypto').createHash('sha256');for(const f of['index.html','config.js','depot.js','app.js','manifest.webmanifest','sw.js'])h.update(neutre(f));for(const f of fs.readdirSync(__dirname).filter(f=>/\.(png|woff2)$/.test(f)).sort())h.update(fs.readFileSync(p(f)));
const V=h.digest('hex').slice(0,10);
fs.writeFileSync(p('index.html'),neutre('index.html').replace(/\?v=0/g,'?v='+V).replace('name="version" content="0"',`name="version" content="${V}"`));
fs.writeFileSync(p('sw.js'),neutre('sw.js').replace('const V="0"',`const V="${V}"`));console.log(V);
