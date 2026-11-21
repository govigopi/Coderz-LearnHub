import ComputerSymbol from "./ComputerSymbol.jsx";
import React from "react";
export default function BrandLogo({className=""}) {
 return <span className={`learnhub-brand ${className}`} role="img" aria-label="Coderz LearnHub"><ComputerSymbol className="learnhub-brand-symbol"/><span className="learnhub-brand-wordmark" aria-hidden="true"><strong>CODERZ</strong><span>LearnHub</span></span></span>;
}
