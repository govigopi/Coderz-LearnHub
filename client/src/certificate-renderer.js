export const CERTIFICATE_WIDTH=2400,CERTIFICATE_HEIGHT=1697;
const imageCache=new Map();
let brandFontReady;
function loadBrandFont(){if(!brandFontReady)brandFontReady=(async()=>{const faces=await document.fonts.load('700 43px Montserrat');if(!faces.length){const face=new FontFace('Montserrat','url("/branding/montserrat-latin-variable.woff2")',{weight:'100 900',style:'normal'});document.fonts.add(await face.load());}})();return brandFontReady.catch(()=>{brandFontReady=null;throw Error('The certificate logo font could not load. Refresh and try again.');});}

function loadImage(url){if(!imageCache.has(url))imageCache.set(url,new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>{imageCache.delete(url);reject(new Error('The certificate logo or signature could not load. Refresh and try again.'));};image.src=url;}));return imageCache.get(url);}
function drawBrandSymbol(context,logo,color){
 const symbol=document.createElement('canvas');
 symbol.width=104;symbol.height=101;
 const ink=symbol.getContext('2d');
 ink.drawImage(logo,0,0,symbol.width,symbol.height);
 ink.globalCompositeOperation='source-in';
 ink.fillStyle=color;ink.fillRect(0,0,symbol.width,symbol.height);
 context.drawImage(symbol,160,165);
}

function lines(context,text,width){const output=[];let line='';for(const word of String(text).trim().split(/\s+/)){if(context.measureText((line?line+' ':'')+word).width<=width){line+=(line?' ':'')+word;continue;}if(line){output.push(line);line='';}if(context.measureText(word).width<=width){line=word;continue;}for(const ch of word){if(context.measureText(line+ch).width>width){output.push(line);line='';}line+=ch;}}if(line)output.push(line);return output;}
function fitted(context,text,{x,y,width,size,minSize,maxLines,font='Arial',weight='normal',lineHeight=1.2}){let result=[];for(;size>=minSize;size-=2){context.font=`${weight} ${size}px ${font}`;result=lines(context,text,width);if(result.length<=maxLines)break;}context.font=`${weight} ${Math.max(size,minSize)}px ${font}`;result.forEach((line,index)=>context.fillText(line,x,y+index*Math.max(size,minSize)*lineHeight));return result.length;}
const date=value=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(value));
export async function renderCertificate(certificate){
 if(certificate.templateVersion!=='clh-v1')throw Error('This certificate format is unavailable. Please contact your administrator.');
 const [logo,signature]=await Promise.all([loadImage('/branding/computer-symbol.svg'),loadImage('/certificates/govindarajan-signature-v1.png'),loadBrandFont()]);
 const canvas=document.createElement('canvas');canvas.width=CERTIFICATE_WIDTH;canvas.height=CERTIFICATE_HEIGHT;const c=canvas.getContext('2d');if(!c)throw Error('Certificate downloads require canvas support in your browser.');
 c.fillStyle='#f1faee';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#003049';c.fillRect(0,0,42,canvas.height);c.fillStyle='#003049';c.fillRect(42,0,12,canvas.height);c.fillStyle='#a88748';c.beginPath();c.moveTo(2190,0);c.lineTo(2400,0);c.lineTo(2400,210);c.closePath();c.fill();c.fillStyle='#003049';c.beginPath();c.moveTo(2270,0);c.lineTo(2400,0);c.lineTo(2400,130);c.closePath();c.fill();
 c.strokeStyle='#003049';c.lineWidth=2;c.strokeRect(92,92,2216,1513);c.strokeStyle='#bacdc3';c.lineWidth=1;c.strokeRect(111,111,2178,1475);
 const brandColor='#003049';drawBrandSymbol(c,logo,brandColor);c.fillStyle=brandColor;c.textAlign='left';c.font='800 43px Montserrat';c.fillText('CODERZ',298,201);c.font='700 43px Montserrat';c.fillText('LearnHub',298,253);c.fillStyle='#3f535a';c.font='500 19px Montserrat';c.fillText('By Coderz Academy',298,291);
 c.textAlign='center';c.fillStyle='#003049';c.font='600 76px Montserrat';c.fillText('Certificate of Completion',1200,409);c.fillStyle='#3f535a';c.font='24px Arial';c.fillText('THIS CERTIFICATE IS PRESENTED TO',1200,497);
 c.fillStyle='#003049';fitted(c,certificate.studentName,{x:1200,y:610,width:1990,size:92,minSize:42,maxLines:2,font:'Montserrat',weight:'700',lineHeight:1.12});
 c.fillStyle='#3f535a';c.font='29px Arial';c.fillText('for successfully completing',1200,742);c.fillStyle='#003049';fitted(c,certificate.courseTitle,{x:1200,y:825,width:1990,size:49,minSize:28,maxLines:2,weight:'bold',lineHeight:1.15});
 const subjects=certificate.subjects.map(s=>s.title).join('  |  ');const summary=subjects.length<=220?'Subjects: '+subjects:'Completed all '+certificate.subjects.length+' assigned subjects and '+certificate.moduleCount+' module assessments.';
 c.fillStyle='#3f535a';fitted(c,summary,{x:1200,y:985,width:1920,size:26,minSize:22,maxLines:3,lineHeight:1.35});c.font='25px Arial';c.fillText('Passed every assigned module assessment with a score of 80% or higher.',1200,1115);
 c.strokeStyle='#bacdc3';c.beginPath();c.moveTo(180,1176);c.lineTo(2220,1176);c.stroke();
 c.textAlign='left';c.fillStyle='#003049';c.font='bold 25px Arial';c.fillText('Completed '+date(certificate.completedAt),180,1306);c.font='24px Arial';c.fillStyle='#3f535a';c.fillText('Issued '+date(certificate.issuedAt),180,1355);c.font='22px Arial';if(certificate.rollNo)c.fillText('Roll number: '+certificate.rollNo,180,1394);c.fillText('Certificate ID: '+certificate.certificateId,180,1434);c.font='23px Arial';c.fillText('Awarded through Coderz LearnHub',180,1515);
 c.drawImage(signature,1870,1203,263,205);c.strokeStyle='#849d96';c.beginPath();c.moveTo(1760,1420);c.lineTo(2240,1420);c.stroke();c.textAlign='center';c.fillStyle='#003049';c.font='bold 30px Arial';c.fillText(certificate.signerName,2000,1470);c.fillStyle='#3f535a';c.font='25px Arial';c.fillText(certificate.signerRole,2000,1514);
 return canvas;
}
export function canvasBlob(canvas){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('The certificate image could not be generated.')),'image/png'));}
export async function certificateFile(certificate,format){if(!['pdf','png'].includes(format))throw Error('Choose PDF or PNG.');const canvas=await renderCertificate(certificate);const png=await canvasBlob(canvas);if(format==='png')return png;const {PDFDocument}=await import('pdf-lib');const pdf=await PDFDocument.create();pdf.setTitle('Certificate of Completion - '+certificate.courseTitle);pdf.setAuthor('Coderz Academy');pdf.setSubject(certificate.certificateId);pdf.setCreationDate(new Date(certificate.issuedAt));const image=await pdf.embedPng(await png.arrayBuffer());const page=pdf.addPage([841.89,595.28]);page.drawImage(image,{x:0,y:0,width:841.89,height:595.28});return new Blob([await pdf.save()],{type:'application/pdf'});}
export async function downloadCertificate(certificate,format){const blob=await certificateFile(certificate,format);const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=certificate.certificateId+'.'+format;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
