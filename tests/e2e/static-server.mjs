// Tiny static file server for the end-to-end tests. Serves one directory under an optional URL prefix ("/" or "/back-to-2000s/"), so a build can be
// tested exactly as it would behave when deployed at the site root or in a sub-directory. No dependencies.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.json':'application/json','.webmanifest':'application/manifest+json','.ico':'image/x-icon'}

/** Ports Chromium refuses to connect to (net::ERR_UNSAFE_PORT) - the "restricted ports" list of net/base/port_util.cc. An OS-assigned port can land on one of them
 *  (6665-6669 were hit in practice), which made whole tests fail before the page even loaded. We keep OS-assigned ports and simply never accept one of these. */
export const UNSAFE_PORTS=new Set([1,7,9,11,13,15,17,19,20,21,22,23,25,37,42,43,53,69,77,79,87,95,101,102,103,104,109,110,111,113,115,117,119,123,135,137,139,143,161,179,389,427,465,512,513,514,515,526,530,531,532,540,548,554,556,563,587,601,636,989,990,993,995,1719,1720,1723,2049,3659,4045,4190,5060,5061,6000,6566,6665,6666,6667,6668,6669,6679,6697,10080])
export const isUnsafePort=port=>UNSAFE_PORTS.has(port)

/** Starts one server on 127.0.0.1 and resolves with its port; rejects if the port is taken. */
function listen(server,port){return new Promise((resolve,reject)=>{const onError=e=>reject(e);server.once('error',onError);server.listen(port,'127.0.0.1',()=>{server.off('error',onError);resolve(server.address().port)})})}
const stop=server=>new Promise(r=>{server.closeAllConnections?.();server.close(()=>r())})

/** @param {{pickPort?:()=>number,maxTries?:number}} [opts] pickPort: the port to ask for on each try (default 0 = let the OS choose; tests inject restricted ports to prove they are skipped)
 *  @returns {Promise<{url:string,port:number,close:()=>Promise<void>}>} */
export async function serve(dir,prefix='/',{pickPort=()=>0,maxTries=25}={}){
  if(!prefix.startsWith('/')||!prefix.endsWith('/'))throw Error('prefix must start and end with "/"')
  const root=path.resolve(dir)
  const handler=(req,res)=>{
    const pathname=decodeURIComponent(new URL(req.url,'http://x').pathname)
    if(!pathname.startsWith(prefix)){res.writeHead(404).end('outside prefix');return}
    let rel=pathname.slice(prefix.length);if(rel===''||rel.endsWith('/'))rel+='index.html'
    const file=path.resolve(root,rel)
    if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404).end('not found');return}
    res.writeHead(200,{'Content-Type':types[path.extname(file).toLowerCase()]??'application/octet-stream'});fs.createReadStream(file).pipe(res)
  }
  const skipped=[]
  for(let attempt=1;attempt<=maxTries;attempt++){
    const server=http.createServer(handler),wanted=pickPort()
    let port
    try{port=await listen(server,wanted)}catch(e){await stop(server);skipped.push(wanted+' ('+(e.code||e.message)+')');continue}    // taken / not allowed: release the server and try again
    if(isUnsafePort(port)){await stop(server);skipped.push(port+' (restricted by Chromium)');continue}                                  // never keep a port Chromium would refuse
    console.log(`[static-server] ${path.basename(root)} at http://127.0.0.1:${port}${prefix}`+(skipped.length?`  (skipped: ${skipped.join(', ')})`:''))
    let closed=null
    return {url:'http://127.0.0.1:'+port+prefix,port,close:()=>closed??=stop(server)}
  }
  throw Error(`static-server: no usable port after ${maxTries} tries; skipped ${skipped.join(', ')}`)
}
