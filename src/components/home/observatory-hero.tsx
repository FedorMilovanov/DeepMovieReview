"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useExperienceQuality } from "@/components/experience/experience-quality-provider";
import { CoverReel } from "@/components/home/cover-reel";
import { SeamlessLoop } from "@/components/home/seamless-loop";
import { useHydrated } from "@/lib/use-hydrated";
import type { ObservatoryArtwork } from "@/data/observatory-artwork";
import type { CoverReelEntry } from "@/data/cover-reel";

// РЕД.49: the owner made Depth the one and only start cover. The Arch design
// and the Арка/Глубина switch are gone from the homepage — the Arch plate now
// opens the methodology page instead. The Depth plate stays perfectly static;
// the owner's film supplies all the motion through the seamless crossfade loop.
export function ObservatoryHero({artwork,films}:{artwork:ObservatoryArtwork;films:CoverReelEntry[]}) {
  const hydrated=useHydrated();
  const {reducedMotion,experienceMode,documentVisible,forcedColors}=useExperienceQuality();
  // Start off-screen until the IntersectionObserver confirms visibility: this
  // also lets the experience provider settle reduced-motion before any loop is
  // allowed to fetch a frame, so a reduce reader never downloads video bytes.
  const [visible,setVisible]=useState(false);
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
  return <><section ref={root} className="observatoryHero" data-art={artwork.original?"observatory":"fallback"} data-scene="depth" data-motion={motion?"on":"off"} data-visible={inView} aria-labelledby="hero-title">
    <div className="observatoryScene" aria-hidden="true">
      <div className="heroScene heroSceneDepth" data-active="true">
        <picture className="observatoryPicture">
          {artwork.mobile?<source media="(max-width:760px)" srcSet={artwork.mobile} sizes="100vw"/>:null}
          {/* Native art direction: each WebP is already encoded and sized; do not generate a second optimization or preload both crops. */}
          <img src={artwork.src} srcSet={artwork.desktop} sizes="100vw" alt="" fetchPriority="high" decoding="async"/>
        </picture>
        {artwork.video?<SeamlessLoop className="heroDepthVideo" src={artwork.video.src} poster={artwork.src}
          width={artwork.video.width} height={artwork.video.height} playing={motion&&inView}/>:null}
        <div className="observatoryShade"/>
      </div>
      {/* Cinematic finishing: a gentle vignette deepens the frame and a fine
          film-grain texture gives the image analog body. Both are static
          textures (the owner's film supplies the motion), so they never
          substitute for the footage and cost no extra bytes. */}
      <div className="heroVignette"/>
      <div className="heroGrain"/>
    </div>
    <div className="observatoryMain">
      <div className="observatoryEditorial">
        <p className="observatoryKicker" lang="en"><span aria-hidden="true"/> CINEMA · HUMAN NATURE · WORLDVIEW</p>
        {/* РЕД.49: the owner asked for no trailing period on the headline. */}
        {/* РЕД.59 — a real space between the two block lines so the heading's
            accessible name (and SEO text) reads «Look beyond the frame», not
            «Look beyondthe frame» (SEXTANT DOM read). The span/em are display:block,
            so the whitespace collapses visually and the two-line layout is unchanged. */}
        <h1 id="hero-title" lang="en"><span>Look beyond</span>{" "}<em>the frame</em></h1>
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
  </section>
  {/* The film choice lives BELOW the start cover on its own dark plane, so the
      cover stays a clean standalone screen — the cards never overlap the art. */}
  {films.length?<div id="films" tabIndex={-1} className="coverReelSection" aria-label="Выбор фильма"><CoverReel films={films} motion={motion&&documentVisible}/></div>:null}
  </>;
}
