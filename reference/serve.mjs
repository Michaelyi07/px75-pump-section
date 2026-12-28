import http from 'node:http';
import {readFile} from 'node:fs/promises';
const types={'index.html':'text/html','style.css':'text/css','core.js':'text/javascript','viewer.js':'text/javascript','data.js':'text/javascript'};
const server=http.createServer(async(req,res)=>{
 const name=req.url==='/'?'index.html':req.url.slice(1);
 if(name==='favicon.ico'){res.writeHead(204).end();return}
 if(!Object.hasOwn(types,name)||req.method!=='GET'){res.writeHead(404).end();return}
 try{
  const body=await readFile(new URL(name,import.meta.url));
  res.writeHead(200,{'Content-Type':types[name]+'; charset=utf-8','Cache-Control':'no-store'}).end(body);
 }catch{res.writeHead(500).end('Missing local file')}
});
server.requestTimeout=10000;
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'));
