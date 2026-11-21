import React,{useEffect,useState,useSyncExternalStore} from 'react';
import ComputerLoader from './ComputerLoader.jsx';
import {subscribeLoading,getLoadingCount} from './api.js';
export default function GlobalLoadingIndicator(){const count=useSyncExternalStore(subscribeLoading,getLoadingCount,()=>0),active=count>0,[visible,setVisible]=useState(false);useEffect(()=>{if(!active){setVisible(false);return;}const timer=setTimeout(()=>setVisible(true),180);return()=>clearTimeout(timer);},[active]);if(!active||!visible)return null;return <div className="global-computer-loading" role="status" aria-live="polite"><ComputerLoader inline label="Loading..."/></div>;}
