import {useSyncExternalStore} from 'react';
const key='coderz-auto-next-correct',listeners=new Set();
let enabled=false;try{enabled=localStorage.getItem(key)==='true';}catch{}
export function setAutoNext(value){enabled=Boolean(value);try{localStorage.setItem(key,String(enabled));}catch{}listeners.forEach(fn=>fn());}
window.addEventListener('storage',event=>{if(event.key===key||event.key===null){enabled=event.newValue==='true';listeners.forEach(fn=>fn());}});
const subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn);};
export function useAutoNext(){return useSyncExternalStore(subscribe,()=>enabled);}
