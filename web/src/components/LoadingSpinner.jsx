// From Uiverse.io by Li-Deheng - https://uiverse.io/Li-Deheng/bright-firefox-37
// MIT License, Copyright (c) Li-Deheng (李德恒)
import React from "react";
import "./gaint-loader.css";

export function LoadingSpinner({ large = false } = {}) {
  return <span aria-hidden="true" className={`gaint-brand-loader inline-flex shrink-0 items-center justify-center ${large ? "gaint-brand-loader-large" : ""}`}>
    {Array.from("GAINT", (letter, index) => <span key={letter} className="gaint-brand-loader-circle relative inline-flex items-center justify-center rounded-full border-current font-bold" style={{ "--gaint-delay": `${index * 0.3}s` }}><span>{letter}</span><span className="gaint-brand-loader-ripple absolute inset-0 rounded-full" /></span>)}
  </span>;
}
