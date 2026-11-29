"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { useHydrated } from "@/lib/use-hydrated";
import type { ObservatoryArtwork } from "@/data/observatory-artwork";

export function ObservatoryHero({artwork}:{artwork:ObservatoryArtwork}) {
  const hydrated=useHydrated();
  const {reducedMotion,experienceMode,documentVisible,forcedColors}=useExperienceQuality();
  const [paused,setPaused]=useState(false);
  const [visible,setVisible]=useState(true);
  const root=useRef<HTMLElement>(null);
  const videoRef=useRef<HTMLVideoElement>(null);
  const [videoReady,setVideoReady]=useState(false);
  // A hardware-decoded MP4 does not need the GPU tier used by the 3D scenes.
  const canMove=hydrated&&!reducedMotion&&experienceMode!=="lite"&&!forcedColors;
  const motion=canMove&&!paused;
  useEffect(()=>{
    if(!root.current||typeof IntersectionObserver==="undefined")return;
    const observer=new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting));
    observer.observe(root.current);
    return ()=>observer.disconnect();
  },[]);
  const videoSources=artwork.video;
  const [videoAtSeam,setVideoAtSeam]=useState(true);
  useEffect(()=>{
    const video=videoRef.current;
    if(!video||!videoSources)return;
    const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
    const dataSaver=connection?.saveData||["slow-2g","2g"].includes(connection?.effectiveType??"");
    const allowed=motion&&visible&&documentVisible&&!dataSaver;
    if(!allowed){video.pause();return;}
    const media=window.matchMedia("(max-width:760px)");
    let active=true;
    function playSelected(){
      if(!video||!videoSources||!active)return;
      const src=media.matches?videoSources.mobile:videoSources.desktop;
      if(video.getAttribute("src")!==src){setVideoAtSeam(true);video.setAttribute("src",src);video.load();}
      if(video.error)return;
      video.muted=true;
      void video.play().catch((error: unknown)=>{if(active && !(error instanceof DOMException && error.name==="AbortError"))setVideoReady(false);});
    }
    playSelected();
    media.addEventListener("change",playSelected);
    return ()=>{active=false;media.removeEventListener("change",playSelected);video.pause();};
  },[motion,visible,documentVisible,videoSources]);
  // Navigation fix adapted from GM-02 bc5c4f7; retain the current artwork.
  const journalFocusFrame=useRef<number|null>(null);
  useEffect(()=>()=>{if(journalFocusFrame.current!==null)cancelAnimationFrame(journalFocusFrame.current);},[]);
  function focusJournal(event: MouseEvent<HTMLAnchorElement>) {
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    if(journalFocusFrame.current!==null)cancelAnimationFrame(journalFocusFrame.current);
    const deadline=performance.now()+5000;
    const attempt=()=>{
      journalFocusFrame.current=null;
      if(window.location.hash==="#films"){
        const target=document.getElementById("films");
        target?.focus({preventScroll:true});
        if(target&&document.activeElement===target)return;
      }
      if(performance.now()<deadline)journalFocusFrame.current=requestAnimationFrame(attempt);
    };
    journalFocusFrame.current=requestAnimationFrame(attempt);
  }
  return <section ref={root} className="observatoryHero" data-art={artwork.original?"observatory":"fallback"} data-motion={motion?"on":"off"} data-visible={visible&&documentVisible} data-video-ready={videoReady&&canMove} data-video-seam={videoAtSeam} aria-labelledby="hero-title">
    <div className="observatoryScene" aria-hidden="true">
      <picture className="observatoryPicture">
        {artwork.mobile?<source media="(max-width:760px)" srcSet={artwork.mobile} sizes="100vw"/>:null}
        {/* Native art direction: each WebP is already encoded and sized; do not generate a second optimization or preload both crops. */}
        <img src={artwork.src} srcSet={artwork.desktop} sizes="100vw" alt="" fetchPriority="high" decoding="async"/>
      </picture>
      {videoSources?<video ref={videoRef} className="observatoryVideo" muted loop playsInline preload="none" aria-hidden="true"
        disablePictureInPicture disableRemotePlayback
        onLoadStart={()=>{setVideoReady(false);setVideoAtSeam(true);}} onPlaying={()=>setVideoReady(true)}
        onTimeUpdate={event=>{const video=event.currentTarget;setVideoAtSeam(Number.isFinite(video.duration)&&(video.currentTime<.45||video.duration-video.currentTime<1.15));}}
        onError={()=>setVideoReady(false)}/>:null}
      <div className="observatoryLight"/>
      {artwork.original?<div className="observatoryWater">
        <svg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" className="observatorySuspension" aria-hidden="true">
          <g fill="#b9e2f2" opacity=".45">
            {[[318,184,1.2],[393,112,.9],[482,247,1.4],[546,141,.8],[590,203,1.3],[618,276,1.1],[654,164,.8],[685,225,1.5],[731,110,1.3],[754,304,1.1],[804,188,.8],[360,313,.9],[447,339,1.2],[692,350,1.1]].map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r}/>)}
          </g>
        </svg>
        <div className="observatoryCaustics"/>
      </div>:null}
      <div className="observatoryShade"/>
    </div>
    <div className="observatoryMain">
      <div className="observatoryEditorial">
        <p className="observatoryKicker" lang="en"><span aria-hidden="true"/> CINEMA · HUMAN NATURE · WORLDVIEW</p>
        <h1 id="hero-title" lang="en"><span>Look beyond</span><em>the frame.</em></h1>
        <p className="observatoryPromise">Здесь кино становится исследованием.</p>
        <p className="observatoryIntro">Мы разбираем, как устроена сцена, почему мы верим герою и какой нравственный вопрос фильм оставляет зрителю.</p>
        <div className="observatoryActions">
          {/* A Next Link, not a bare anchor: a native fragment navigation would
              leave a null-state history entry that the App Router cannot restore
              when the reader returns from a film. Routing it through the router
              keeps back/forward restoration intact; focus lands on the journal. */}
          <Link className="buttonPrimary observatoryCta" href="#films" onClick={focusJournal}>
            <span className="observatoryCtaIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="12" r="2.6"/></svg></span>
            <span className="observatoryCtaCopy"><strong>Выбрать фильм</strong><small lang="en">EXPLORE THE JOURNAL</small></span>
            <svg className="observatoryCtaArrow" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h15m-6-5 5 5-5 5"/></svg>
          </Link>
          <Link className="observatoryRead" href="/methodology"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v15M3 4c4 0 6 0 9 2 3-2 5-2 9-2v14c-4 0-6 0-9 2-3-2-5-2-9-2z"/></svg>О журнале</Link>
        </div>
      </div>
    </div>
    <div className="observatoryFeature">
      <div className="observatoryFeatureTitle"><div><small>DEEP WATERS · ЖУРНАЛ</small><p>История. Человек. Смысл.</p></div></div>
      {canMove?<button type="button" className="observatoryPause" aria-label={paused?"Оживить фон":"Остановить фон"} onClick={()=>setPaused(v=>!v)}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">{paused?<path d="m9 5 11 7-11 7z" fill="currentColor" stroke="none"/>:<><path d="M9 5v14M15 5v14"/></>}</svg><span>{paused?"Оживить фон":"Остановить фон"}</span>
      </button>:null}
    </div>
  </section>;
}
