const fs=require('node:fs'),path=require('node:path');
const pattern=/^[a-f0-9]{64}\.(jpg|png|webp|gif)$/;
function audit(dir,states,now=Date.now()){
 const refs=new Set(); function visit(v){if(typeof v==='string'&&v.startsWith('/api/photos/'))refs.add(v.slice(12));else if(v&&typeof v==='object')for(const x of Object.values(v))visit(x);}
 for(const state of states)visit(state);
 const candidates=[];let bytes=0;for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(!e.isFile()||!pattern.test(e.name)||refs.has(e.name))continue;const s=fs.statSync(path.join(dir,e.name));if(now-s.mtimeMs<7*86400000)continue;candidates.push({name:e.name,bytes:s.size});bytes+=s.size;}
 return {referenced:refs.size,candidates,bytes,graceDays:7};
}
function quarantine(dir,hold,states,names,now=Date.now()){
 if(!Array.isArray(names)||names.length>1000||names.some(n=>typeof n!=="string"||!pattern.test(n)))throw Error('Selezione non valida');
 fs.mkdirSync(hold,{recursive:true});const allowed=new Set(audit(dir,states,now).candidates.map(x=>x.name)),moved=[];
 for(const n of new Set(names)){if(!allowed.has(n)||fs.existsSync(path.join(hold,n)))continue;fs.renameSync(path.join(dir,n),path.join(hold,n));fs.utimesSync(path.join(hold,n),new Date(now),new Date(now));moved.push(n);}return moved;
}
function held(hold){if(!fs.existsSync(hold))return [];return fs.readdirSync(hold,{withFileTypes:true}).filter(e=>e.isFile()&&pattern.test(e.name)).map(e=>{const s=fs.statSync(path.join(hold,e.name));return {name:e.name,bytes:s.size,since:s.mtimeMs};});}
function restore(dir,hold,n){if(typeof n!=="string"||!pattern.test(n))throw Error('Nome non valido');const src=path.join(hold,n),dest=path.join(dir,n);if(!fs.existsSync(src))return false;if(fs.existsSync(dest)){if(!fs.readFileSync(src).equals(fs.readFileSync(dest)))throw Error('Conflitto foto');fs.unlinkSync(src);}else fs.renameSync(src,dest);fs.utimesSync(dest,new Date(),new Date());return true;}
module.exports={audit,quarantine,held,restore};
