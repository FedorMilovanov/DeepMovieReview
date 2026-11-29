"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { CoverReel } from "@/components/home/cover-reel";
import { useHydrated } from "@/lib/use-hydrated";
import { useHeroScene, setHeroScene } from "@/lib/hero-scene";
import type { ObservatoryArtwork, HeroMainCover } from "@/data/observatory-artwork";
import type { CoverReelEntry } from "@/data/cover-reel";

export function ObservatoryHero({artwork,mainCover,films}:{artwork:ObservatoryArtwork;mainCover:HeroMainCover;films:CoverReelEntry[]}) {
  const hydrated=useHydrated();
  const {reducedMotion,experienceMode,documentVisible,forcedColors}=useExperienceQuality();
  const [paused,setPaused]=useState(false);
  // Start off-screen until the IntersectionObserver confirms visibility: this
  // also lets the experience provider settle reduced-motion before any loop is
  // allowed to fetch a frame, so a reduce reader never downloads video bytes.
  const [visible,setVisible]=useState(false);
  // Two kept designs: "arch" is the owner's Gemini locked-off cover (the main
  // screen), "depth" is the Kling caustic column with programmatic light. The
  // choice crossfades and is remembered between visits (external store).
  const scene=useHeroScene();
  const [archPlaying,setArchPlaying]=useState(false);
  const root=useRef<HTMLElement>(null);
  const archVideoRef=useRef<HTMLVideoElement>(null);
  const canMove=hydrated&&!reducedMotion&&experienceMode!=="lite"&&!forcedColors;
  const motion=canMove&&!paused;
  const inView=visible&&documentVisible;
  useEffect(()=>{
    if(!root.current||typeof IntersectionObserver==="undefined")return;
    const observer=new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting));
    observer.observe(root.current);
    return ()=>observer.disconnect();
  },[]);
  // The main cover is the owner's locked-off loop: it fades in over its poster
  // only while the arch design is active, motion is allowed and the hero is on
  // screen. preload="none" + a lazy src keep lite/reduced-motion readers on the
  // still poster — no video bytes are fetched until playback is permitted.
  useEffect(()=>{
    const video=archVideoRef.current;
    if(!video)return;
    if(scene==="arch"&&motion&&inView){
      if(!video.getAttribute("src"))video.src=mainCover.video;
      video.muted=true;
      void video.play().catch(()=>setArchPlaying(false));
    }else{
      video.pause();
    }
  },[scene,motion,inView,mainCover.video]);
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
  return <><section ref={root} className="observatoryHero" data-art={artwork.original?"observatory":"fallback"} data-scene={scene} data-motion={motion?"on":"off"} data-visible={inView} aria-labelledby="hero-title">
    <div className="observatoryScene" aria-hidden="true">
      <div className="heroScene heroSceneArch" data-active={scene==="arch"}>
        <picture className="heroScenePicture"><img src={mainCover.poster} alt="" width={mainCover.width} height={mainCover.height} fetchPriority="high" decoding="async"/></picture>
        <video ref={archVideoRef} className="heroSceneVideo" data-playing={archPlaying||undefined} poster={mainCover.poster}
          width={mainCover.width} height={mainCover.height} muted loop playsInline preload="none"
          disablePictureInPicture disableRemotePlayback tabIndex={-1} aria-hidden="true"
          onPlay={()=>setArchPlaying(true)} onPause={()=>setArchPlaying(false)}/>
        <div className="heroSceneShade"/>
      </div>
      <div className="heroScene heroSceneDepth" data-active={scene==="depth"}>
        <picture className="observatoryPicture">
          {artwork.mobile?<source media="(max-width:760px)" srcSet={artwork.mobile} sizes="100vw"/>:null}
          {/* Native art direction: each WebP is already encoded and sized; do not generate a second optimization or preload both crops. */}
          <img src={artwork.src} srcSet={artwork.desktop} sizes="100vw" alt="" fetchPriority="high" decoding="async"/>
        </picture>
        <div className="observatoryLight"/>
        {artwork.original?<div className="observatoryWater">
          <svg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" className="observatorySuspension" aria-hidden="true">
            <g fill="#b9e2f2" opacity=".45">
              {[[318,184,1.2],[393,112,.9],[482,247,1.4],[546,141,.8],[590,203,1.3],[618,276,1.1],[654,164,.8],[685,225,1.5],[731,110,1.3],[754,304,1.1],[804,188,.8],[360,313,.9],[447,339,1.2],[692,350,1.1]].map(([x,y,r],i)=><circle key={i} cx={x} cy={y} r={r}/>)}
            </g>
          </svg>
          <div className="observatoryCaustics"/>
          <div className="observatoryCaustics2"/>
        </div>:null}
        <div className="observatoryShade"/>
      </div>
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
      <div className="observatoryFeatureTitle"><div><small>CAUSTICS · ЖУРНАЛ</small><p>История. Человек. Смысл.</p></div></div>
      <div className="observatoryControls">
        <div className="heroSceneSwitch" role="group" aria-label="Дизайн стартового экрана">
          <button type="button" aria-pressed={scene==="arch"} onClick={()=>setHeroScene("arch")}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20v-7a8 8 0 0 1 16 0v7"/><path d="M9 20v-6a3 3 0 0 1 6 0v6"/></svg>Арка
          </button>
          <button type="button" aria-pressed={scene==="depth"} onClick={()=>setHeroScene("depth")}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 8c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 3-2M3 14c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 3-2"/></svg>Глубина
          </button>
        </div>
        {canMove?<button type="button" className="observatoryPause" aria-label={paused?"Оживить движение":"Остановить движение"} onClick={()=>setPaused(v=>!v)}>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">{paused?<path d="m9 5 11 7-11 7z" fill="currentColor" stroke="none"/>:<><path d="M9 5v14M15 5v14"/></>}</svg><span>{paused?"Оживить движение":"Остановить движение"}</span>
        </button>:null}
      </div>
    </div>
  </section>
  {/* The film choice lives BELOW the start cover on its own dark plane, so the
      cover stays a clean standalone screen — the cards never overlap the art. */}
  {films.length?<div className="coverReelSection"><CoverReel films={films} motion={motion&&documentVisible}/></div>:null}
  </>;
}
