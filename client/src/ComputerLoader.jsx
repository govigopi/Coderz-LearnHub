import React from 'react';
import ComputerSymbol from './ComputerSymbol.jsx';
export default function ComputerLoader({label='Loading...',inline=false,fullscreen=false,className=''}){const Element=inline?'span':'div';return <Element className={`computer-loader ${inline?'computer-loader-inline':''} ${fullscreen?'computer-loader-fullscreen loading-screen':''} ${className}`} role={inline?undefined:'status'} aria-live={inline?undefined:'polite'}><ComputerSymbol className="computer-loader-symbol" loading/><span>{label}</span></Element>;}
