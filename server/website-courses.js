const http=require("node:http"),https=require("node:https"),dns=require("node:dns/promises"),net=require("node:net");
const cheerio=require("cheerio");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
function publicAddress(address){
  if(net.isIP(address)===4){const [a,b,c]=address.split(".").map(Number);return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0||b===2))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));}
  return net.isIP(address)===6 && /^[23]/i.test(address) && !/^2001:db8:/i.test(address);
}
async function fetchPage(value,redirects=0,kind="page"){
  let url;try{url=new URL(value);}catch{throw fail("Enter the academy's full public website URL.");}
  if(!["https:","http:"].includes(url.protocol)||url.username||url.password||url.port && !["80","443"].includes(url.port))throw fail("Use a public HTTP/HTTPS website without credentials or custom ports.");
  if(/(^|\.)(localhost|local|internal)$/i.test(url.hostname))throw fail("Local and internal website addresses are not allowed.");
  const hostname=url.hostname.replace(/^\[|\]$/g,"");
  let addresses;try{addresses=net.isIP(hostname)?[{address:hostname,family:net.isIP(hostname)}]:await dns.lookup(hostname,{all:true});}catch{throw fail("The website address could not be resolved.",502);}
  if(!addresses.length || addresses.some(item=>!publicAddress(item.address)))throw fail("The website must resolve only to public internet addresses.");
  const selected=addresses[0];
  return new Promise((resolve,reject)=>{
    const request=(url.protocol==="https:"?https:http).get(url,{agent:false,headers:{"User-Agent":"CoderzCourseImporter/1.0","Accept":"text/html,application/ld+json","Accept-Encoding":"identity"},lookup:(_host,options,callback)=>options.all?callback(null,[selected]):callback(null,selected.address,selected.family)},response=>{
      if([301,302,303,307,308].includes(response.statusCode)){response.resume();if(redirects>=3 || !response.headers.location)return reject(fail("The website redirected too many times."));return fetchPage(new URL(response.headers.location,url).href,redirects+1,kind).then(resolve,reject);}
      if(response.statusCode!==200){response.resume();return reject(fail("The website could not be read. Check the URL or paste the course names manually.",502));}
      const type=response.headers["content-type"] || "";if(!(kind==="script"?/javascript|ecmascript|text\/plain|octet-stream/i.test(type):/text\/html|application\/(ld\+)?json/i.test(type))){response.resume();return reject(fail("Choose a website page containing course information."));}
      const encoding=response.headers["content-encoding"];const zlib=require("node:zlib");
      const decoder=encoding==="gzip"?zlib.createGunzip():encoding==="br"?zlib.createBrotliDecompress():encoding==="deflate"?zlib.createInflate():null;
      if(encoding && encoding!=="identity" && !decoder){response.resume();return reject(fail("Unsupported website compression."));}
      const stream=decoder?response.pipe(decoder):response;const limit=(kind==="script"?12:1)*1024*1024;
      let bytes=0;const chunks=[];stream.on("data",chunk=>{bytes+=chunk.length;if(bytes>limit){request.destroy();stream.destroy();reject(fail("The website resource is too large to import."));}else chunks.push(chunk);});
      stream.on("end",()=>resolve({url:url.href,html:Buffer.concat(chunks).toString("utf8")}));stream.on("error",()=>reject(fail("The website connection was interrupted.",502)));response.on("error",()=>reject(fail("The website connection was interrupted.",502)));
    });request.setTimeout(12000,()=>request.destroy());request.on("error",()=>reject(fail("The website could not be reached. Check its address and try again.",502)));
  });
}
function extractCourses(html,url){
  const $=cheerio.load(html);const names=[];const add=value=>{if(typeof value!=="string")return;const name=value.replace(/\s+/g," ").trim();if(names.length>=100)return;if(name.length>=4&&name.length<=160&&!names.some(n=>n.toLowerCase()===name.toLowerCase()))names.push(name);};
  function walk(value,depth=0){if(depth>15||!value||typeof value!=="object")return;if(Array.isArray(value)){value.forEach(v=>walk(v,depth+1));return;}const type=value["@type"];if(type==="Course"||Array.isArray(type)&&type.includes("Course"))add(value.name);for(const key of ["@graph","itemListElement","item","hasCourse","offers"])walk(value[key],depth+1);}
  $('script[type="application/ld+json"]').each((_i,el)=>{try{walk(JSON.parse($(el).text()));}catch{}});
  if(!names.length){$('h1,h2,h3,h4,.course-title,.course-name,[class*="course"] a,[class*="Course"] a').each((_i,el)=>{const title=$(el).text().replace(/\s+/g," ").trim();if(/certificat|diploma|programming|full[ -]?stack|data (science|anal|engineering)|web (design|develop)|computer|accounting|tally|python|java|excel|office|cyber|machine learning|cloud computing/i.test(title))add(title);});}
  const links=[];$('a[href]').each((_i,el)=>{try{const next=new URL($(el).attr('href'),url);if(next.origin===new URL(url).origin&&/course|program|training/i.test(next.pathname)&&!links.includes(next.href)&&!next.hash)links.push(next.href);}catch{}});
  return{names:names.slice(0,100),links:links.slice(0,3)};
}
function suggestSubjects(name,catalog,expandGroups=true){
  const groups=require("./course-groups");for(const [pattern,id] of [[/full[ -]?stack/i,"full-stack"],[/data analys/i,"data-analyst"],[/data science/i,"data-science"]])if(expandGroups && pattern.test(name))return(groups.find(g=>g.id===id)?.subjectIds || []).filter(id=>Object.hasOwn(catalog,id));
  const aliases={python:/\bpython\b/i,c:/\bc\b(?!\+|#)/i,cpp:/c\+\+|\bcpp\b/i,java:/\bjava\b(?!script)/i,javascript:/javascript|\bJS\b/i,"ms-excel":/excel/i,"ms-word":/\bword\b/i,mysql:/mysql|\bsql\b/i,html:/\bhtml\b/i,css:/\bcss\b/i,react:/\breact\b/i,mongodb:/mongo/i,nodejs:/\bnode(?:\.?js)?\b/i,django:/django/i,"computer-basics":/computer (?:fundamental|basic)/i,notepad:/notepad/i,"advanced-excel":/advanced excel|pivot table|power query/i,"power-bi":/power\s?bi/i,statistics:/statistic|probability/i,"numpy-pandas":/numpy|pandas/i,"data-visualization":/matplotlib|seaborn|data visualization/i,"science-math":/mathematic|linear algebra|calculus/i,"machine-learning":/machine learning/i,"model-evaluation":/model (?:evaluation|optimization)|cross.validation/i,springboot:/spring\s?boot/i,express:/express(?:\.?js)?/i};
  return Object.keys(catalog).filter(id=>aliases[id]?.test(name));
}
function extractScriptCourses(code,catalog){
  const tree=require("@babel/parser").parse(code,{sourceType:"unambiguous",attachComment:false});
  function plain(node,depth=0){if(!node||depth>20)return undefined;if(["StringLiteral","NumericLiteral","BooleanLiteral"].includes(node.type))return node.value;if(node.type==="ArrayExpression")return node.elements.map(n=>plain(n,depth+1)).filter(n=>n!==undefined);if(node.type==="ObjectExpression"){const out=Object.create(null);for(const p of node.properties){if(p.type==="ObjectProperty"&&!p.computed){const key=p.key.name||p.key.value;if(["__proto__","constructor","prototype"].includes(key))continue;const value=plain(p.value,depth+1);if(value!==undefined)out[key]=value;}}return out;}return undefined;}
  const courses=[],stack=[tree];while(stack.length){const node=stack.pop();if(!node||typeof node!=="object")continue;
    if(node.type==="ObjectExpression"){const keys=node.properties.map(p=>p.key?.name||p.key?.value);if(keys.includes("title")&&keys.includes("duration")&&(keys.includes("category")||keys.includes("syllabus"))){const value=plain(node);if(typeof value?.title==="string"&&value.title.length<=160&&!courses.some(c=>c.name===value.title)){
      const syllabus=Array.isArray(value.syllabus)?value.syllabus:[];
      const coverage=syllabus.length?syllabus.flatMap(m=>[m?.title,...(Array.isArray(m?.topics)?m.topics:[])]).filter(t=>typeof t==="string"):(Array.isArray(value.tools)?value.tools.filter(t=>typeof t==="string"):[]);
      const hint=[value.title,...coverage].join(" ");
      courses.push({name:value.title,sourceName:value.title,sourceId:typeof value.id==="string"?value.id:undefined,subjectIds:suggestSubjects(hint,catalog,false),moduleRules:[]});
    }}}
    for(const [key,value]of Object.entries(node)){if(["loc","start","end","comments","extra"].includes(key))continue;if(Array.isArray(value))stack.push(...value.filter(x=>x&&typeof x==="object"));else if(value&&typeof value==="object")stack.push(value);}
  }
  return courses.slice(0,100);
}
async function previewImport(url,catalog,fetcher=fetchPage){
  const root=await fetcher(url);const pages=[root];const extracted=extractCourses(root.html,root.url);
  for(const link of extracted.links.filter(link=>link!==root.url).slice(0,3)){try{pages.push(await fetcher(link));}catch{}}
  const courses=[];
  for(const page of pages)for(const name of extractCourses(page.html,page.url).names)if(!courses.some(c=>c.name.toLowerCase()===name.toLowerCase()))courses.push({name,sourceName:name,subjectIds:suggestSubjects(name,catalog),moduleRules:[],sourceUrl:page.url});
  let scriptResourcesRead=0;
  if(!courses.length){const $=cheerio.load(root.html);const scripts=[];$("script[src]").each((_i,el)=>{try{const next=new URL($(el).attr("src"),root.url);if(next.origin===new URL(root.url).origin&&/\.m?js(?:$|\?)/.test(next.href)&&!scripts.includes(next.href))scripts.push(next.href);}catch{}});
    for(const script of scripts.slice(0,2)){try{const source=await fetcher(script,0,"script");scriptResourcesRead++;for(const c of extractScriptCourses(source.html,catalog))if(!courses.some(item=>item.name.toLowerCase()===c.name.toLowerCase()))courses.push({...c,sourceUrl:root.url});}catch{}}
  }
  return{websiteUrl:root.url,courses:courses.slice(0,100),pagesRead:pages.length,scriptResourcesRead};
}
module.exports={publicAddress,fetchPage,extractCourses,extractScriptCourses,suggestSubjects,previewImport};
