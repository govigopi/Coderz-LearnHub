const net=require('node:net'),fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
function listening(port){return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});const finish=value=>{socket.destroy();resolve(value);};socket.setTimeout(500,()=>finish(false));socket.once('connect',()=>finish(true));socket.once('error',()=>finish(false));});}
async function ensureLocalMongo(uri){
 if(process.env.LOCAL_MONGODB_WORKSPACE!=='true'||process.env.NODE_ENV==='production'||process.platform!=='win32')return;
 let parsed;try{parsed=new URL(uri);}catch{return;}if(parsed.protocol!=='mongodb:'||parsed.hostname!=='127.0.0.1'||parsed.port!=='27019')return;
 if(await listening(27019))return;
 const root=path.resolve(__dirname,'..'),data=path.join(root,'.local/mongo-app-data'),log=path.join(root,'.local/mongo-app.log');const binary=process.env.LOCAL_MONGODB_BINARY||'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe';
 if(!fs.existsSync(path.join(data,'WiredTiger'))||!fs.existsSync(binary))throw Error('The workspace database or MongoDB binary is missing. Check local database setup.');
 const child=spawn(binary,['--dbpath',data,'--port','27019','--bind_ip','127.0.0.1','--wiredTigerCacheSizeGB','0.25','--logpath',log,'--logappend'],{cwd:root,detached:true,stdio:'ignore',windowsHide:true});let startupError;child.on('error',error=>{startupError=error;});child.unref();
 const deadline=Date.now()+25000;while(Date.now()<deadline){if(startupError)throw Error('The workspace MongoDB process could not start.');if(await listening(27019))return;await new Promise(resolve=>setTimeout(resolve,250));}throw Error('The workspace database did not start. Check .local/mongo-app.log.');
}
module.exports={ensureLocalMongo};
