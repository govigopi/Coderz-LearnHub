import {useEffect} from "react";
export function allowNavigation(){return window.dispatchEvent(new Event("coderz:before-navigation",{cancelable:true}));}
export default function useUnsavedChanges(dirty){
 useEffect(()=>{if(!dirty)return;const unload=e=>{e.preventDefault();e.returnValue="";};const navigate=e=>{if(!window.confirm("You have unsaved changes. Leave without saving?"))e.preventDefault();};window.addEventListener("beforeunload",unload);window.addEventListener("coderz:before-navigation",navigate);return()=>{window.removeEventListener("beforeunload",unload);window.removeEventListener("coderz:before-navigation",navigate);};},[dirty]);
}
