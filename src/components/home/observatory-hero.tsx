"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { CoverReel } from "@/components/home/cover-reel";
import { SeamlessLoop } from "@/components/home/seamless-loop";
import { useHydrated } from "@/lib/use-hydrated";
import { useHeroScene, setHeroScene } from "@/lib/hero-scene";
import type { ObservatoryArtwork, HeroMainCover } from "@/data/observatory-artwork";
import type { CoverReelEntry } from "@/data/cover-reel";

export function ObservatoryHero({artwork,mainCover,films}:{artwork:ObservatoryArtwork;mainCover:HeroMainCover;films:CoverReelEntry[]}) {
  const hydrated=useHydrated();
  const {reducedMotion,experienceMode,documentVisible,forcedColors}=useExperienceQuality();
  // Start off-screen until the IntersectionObserver confirms visibility: this
  // also lets the experience provider settle reduced-motion before any loop is
  // allowed to fetch a frame, so a reduce reader never downloads video bytes.
  const [visible,setVisible]=useState(false);
  // Two kept designs: "arch" is the owner's Gemini locked-off cover (the main
  // screen), "depth" is the owner's Kling hypnotic film over its still plate.
  // The choice crossfades and is remembered between visits (external store).
  const scene=useHeroScene();
  const root=useRef<HTMLElement>(null);
  // Motion is governed by the reader's system preference and the site-wide
  // quality widget (lite stops it) — no per-hero pause button is needed.
  const canMove=hydrated&&!reducedMotion&&experienceMode!=="lite"&&!forcedColors;
  const motion=canMove;
  const inView=visible&&documentVisible;
  useEffect(()=>{
    if(!root.current||typeof IntersectionObserver==="undefined")return;
    const observer=new IntersectionObserver(entries=>setVisible(entries[0].isIntersecting));
    observer.observe(root.current);
    return ()=>observer.disconnect();
  },[]);
  // Premium depth: on a fine pointer with full motion the Arch cover drifts a
  // few pixels against the cursor (rAF-throttled, CSS variables only — no
  // re-render). The Depth plate stays perfectly static; reduced-motion, lite,
  // forced-colors and touch readers skip this entirely.
  useEffect(()=>{
    const node=root.current;
    if(!node||!motion||typeof window==="undefined")return;
    if(!window.matchMedia("(hover: hover) and (pointer: fine)").matches)return;
    let frame=0;
    const reset=()=>{node.style.setProperty("--par-x","0");node.style.setProperty("--par-y","0");};
    const onMove=(event:PointerEvent)=>{
      if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        const rect=node.getBoundingClientRect();
        const x=((event.clientX-rect.left)/rect.width-.5)*2;
        const y=((event.clientY-rect.top)/rect.height-.5)*2;
        node.style.setProperty("--par-x",x.toFixed(3));
        node.style.setProperty("--par-y",y.toFixed(3));
      });
    };
    node.addEventListener("pointermove",onMove);
    node.addEventListener("pointerleave",reset);
    return ()=>{node.removeEventListener("pointermove",onMove);node.removeEventListener("pointerleave",reset);if(frame)cancelAnimationFrame(frame);reset();};
  },[motion]);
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
        <SeamlessLoop className="heroSceneVideo" src={mainCover.video} poster={mainCover.poster}
          width={mainCover.width} height={mainCover.height} playing={scene==="arch"&&motion&&inView}/>
        <div className="heroSceneShade"/>
      </div>
      <div className="heroScene heroSceneDepth" data-active={scene==="depth"}>
        <picture className="observatoryPicture">
          {artwork.mobile?<source media="(max-width:760px)" srcSet={artwork.mobile} sizes="100vw"/>:null}
          {/* Native art direction: each WebP is already encoded and sized; do not generate a second optimization or preload both crops. */}
          <img src={artwork.src} srcSet={artwork.desktop} sizes="100vw" alt="" fetchPriority="high" decoding="async"/>
        </picture>
        {artwork.video?<SeamlessLoop className="heroDepthVideo" src={artwork.video.src} poster={artwork.src}
          width={artwork.video.width} height={artwork.video.height} playing={scene==="depth"&&motion&&inView}/>:null}
        <div className="observatoryShade"/>
      </div>
      {/* Cinematic finishing shared by both designs: a gentle vignette deepens
          the frame and a fine film-grain texture gives the image analog body.
          Both are static textures (the owner's film supplies the motion), so
          they never substitute for the footage and cost no extra bytes. */}
      <div className="heroVignette"/>
      <div className="heroGrain"/>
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
        {/* The design switch sits quietly under the CTA in the text column, so
            the cover keeps its full height — no footer strip, no overlay on
            the artwork. */}
        <div className="heroSceneSwitch" role="group" aria-label="Дизайн стартового экрана">
          <button type="button" aria-pressed={scene==="arch"} onClick={()=>setHeroScene("arch")}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20v-7a8 8 0 0 1 16 0v7"/><path d="M9 20v-6a3 3 0 0 1 6 0v6"/></svg>Арка
          </button>
          <button type="button" aria-pressed={scene==="depth"} onClick={()=>setHeroScene("depth")}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 8c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 3-2M3 14c2.5 0 2.5 2 5 2s2.5-2 5-2 2.5 2 5 2 2.5-2 3-2"/></svg>Глубина
          </button>
        </div>
      </div>
    </div>
  </section>
  {/* The film choice lives BELOW the start cover on its own dark plane, so the
      cover stays a clean standalone screen — the cards never overlap the art. */}
  {films.length?<div id="films" tabIndex={-1} className="coverReelSection" aria-label="Выбор фильма"><CoverReel films={films} motion={motion&&documentVisible}/></div>:null}
  </>;
}
