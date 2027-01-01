"use client";
import { useEffect, useState } from "react";
import {appearanceKey,themeScript,readStorageItem,writeStorageItem} from "@/lib/progressStore";
export function ThemeBoot(){
  return <script dangerouslySetInnerHTML={{__html:themeScript}}/>;
}
export function Appearance(){
  const [choice,set]=useState("system");
  useEffect(()=>{
    const mq=window.matchMedia?.("(prefers-color-scheme:dark)");
    const sync=async()=>{
      let v="system";
      try{v=await readStorageItem(appearanceKey)||v}catch{}
      set(["dark","light"].includes(v)?v:"system");
      document.documentElement.dataset.ozTheme=v==="dark"||(v!=="light"&&mq?.matches)?"dark":"light";
    };
    sync();mq?.addEventListener("change",sync);window.addEventListener("storage",sync);
    return ()=>{mq?.removeEventListener("change",sync);window.removeEventListener("storage",sync)};
  },[]);
  return <select value={choice} aria-label="Appearance" onChange={e=>{
    const v=e.target.value; set(v);
    document.documentElement.dataset.ozTheme=v==="system"?(window.matchMedia?.("(prefers-color-scheme:dark)").matches?"dark":"light"):v;
    void writeStorageItem(appearanceKey,v).catch(()=>{});
  }}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select>
}
