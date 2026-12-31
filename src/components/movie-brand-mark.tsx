"use client";

import { useEffect, useId, useRef } from "react";
import { SITE_SUBTITLE } from "@/data/site-identity";

/** V7: one small SVG mark, no media downloads. The shell's ambient-media
 * policy owns motion permission. The letters and subtitle have fixed bounds. */
export function MovieBrandMark({ active, motionAllowed }: { active: boolean; motionAllowed: boolean }) {
  const root = useRef<HTMLSpanElement>(null);
  const instance = useId();
  const id = (name: string) => `movie-${instance}-${name}`;
  const paint = (name: string) => `url(#${id(name)})`;
  const motor = useRef({ speed: 0, angles: [0, 0] });
  useEffect(() => {
    const state = motor.current;
    const reels = root.current?.querySelectorAll<SVGGElement>(".movieReel");
    if (!motionAllowed || !reels || reels.length !== 2) {
      state.speed = 0;
      return;
    }
    if (!active && state.speed === 0) return;
    let frame = 0;
    let last = performance.now();
    function tick(now: number) {
      // Integrate the motor over elapsed time. Capping the braking interval
      // made both reels coast indefinitely on a busy GPU.
      const elapsed = Math.max(0, (now - last) / 1000);
      const dt = active ? Math.min(elapsed, .05) : elapsed;
      last = now;
      const target = active ? 1 : 0;
      const rate = active ? 5.5 : 3.4;
      const change = (target - state.speed) * -Math.expm1(-dt * rate);
      const travel = target * dt - change / rate;
      state.speed += change;
      if (!active && state.speed < .008) state.speed = 0;
      reels!.forEach((reel, index) => {
        const angle = (state.angles[index] + travel * (index === 0 ? 104 : 77)) % 360;
        state.angles[index] = angle;
        reel.setAttribute("transform", `rotate(${angle.toFixed(3)} ${reel.dataset.cx} ${reel.dataset.cy})`);
      });
      if (active || state.speed > 0) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, motionAllowed]);

  return (
    <span ref={root} className="movieBrandMark" aria-hidden="true"
      data-active={active && motionAllowed || undefined} data-motion-allowed={motionAllowed || undefined}>
      <svg className="movieCamera" viewBox="0 0 76 72" aria-hidden="true">
      <defs>
      <linearGradient id={id("header-metal")} x1="0" y1="0" x2=".8" y2="1">
      <stop stopColor="#f3dfb2"/>
      <stop offset=".28" stopColor="#d9c297"/>
      <stop offset=".56" stopColor="#ae9265"/>
      <stop offset=".8" stopColor="#d0b482"/>
      <stop offset="1" stopColor="#98794f"/>
      </linearGradient>
      <radialGradient id={id("header-glass")} cx=".32" cy=".24" r=".84">
      <stop stopColor="#90b8d2"/>
      <stop offset=".28" stopColor="#446779"/>
      <stop offset=".64" stopColor="#172e39"/>
      <stop offset="1" stopColor="#101413"/>
      </radialGradient>
      <linearGradient id={id("header-iris")} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor="#c3d9e8"/>
      <stop offset=".48" stopColor="#608498"/>
      <stop offset="1" stopColor="#1b313b"/>
      </linearGradient>
      <linearGradient id={id("header-beam")}>
      <stop stopColor="#ffe4b2" stopOpacity=".44"/>
      <stop offset=".32" stopColor="#e4bd7e" stopOpacity=".17"/>
      <stop offset="1" stopColor="#e4bd7e" stopOpacity="0"/>
      </linearGradient>
      <radialGradient id={id("header-halo")}>
      <stop stopColor="#ffeac4" stopOpacity=".38"/>
      <stop offset="1" stopColor="#ffeac4" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={id("header-body")} x2="0" y2="1">
      <stop stopColor="#303432"/>
      <stop offset=".14" stopColor="#232826"/>
      <stop offset=".78" stopColor="#171b1b"/>
      <stop offset="1" stopColor="#101413"/>
      </linearGradient>
      </defs>
      <ellipse className="movieLensHalo" cx="64" cy="47" rx="8" ry="13" fill={paint("header-halo")}/>
      <path className="movieBeam" d="M64 42 88 31V59L64 53Z" fill={paint("header-beam")}/>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 29v5m23-5v5" strokeWidth="1.9"/>
      <g>
      <circle cx="16" cy="19" r="10.7" fill="#151918" stroke={paint("header-metal")} strokeWidth="1.7"/>
      <circle cx="16" cy="19" r="8.6" stroke="currentColor" strokeWidth=".65" opacity=".55"/>
      <g className="movieReel movieReelSmall" data-cx="16" data-cy="19">
      <g fill="currentColor" stroke="none" opacity=".9">
      <circle cx="16.000" cy="12.794" r="2.375"/>
      <circle cx="21.902" cy="17.082" r="2.375"/>
      <circle cx="19.648" cy="24.021" r="2.375"/>
      <circle cx="12.352" cy="24.021" r="2.375"/>
      <circle cx="10.098" cy="17.082" r="2.375"/>
      <circle cx="16" cy="19" r="1.7"/>
      </g>
      <path d="M16 9.200000000000001v1.15" stroke="#fff0c8" strokeWidth=".7" opacity=".8"/>
      </g>
      </g>
      <g>
      <circle cx="41" cy="15" r="13.3" fill="#151918" stroke={paint("header-metal")} strokeWidth="1.7"/>
      <circle cx="41" cy="15" r="11.200000000000001" stroke="currentColor" strokeWidth=".65" opacity=".55"/>
      <g className="movieReel movieReelLarge" data-cx="41" data-cy="15">
      <g fill="currentColor" stroke="none" opacity=".9">
      <circle cx="41.000" cy="7.286" r="2.953"/>
      <circle cx="48.336" cy="12.616" r="2.953"/>
      <circle cx="45.534" cy="21.241" r="2.953"/>
      <circle cx="36.466" cy="21.241" r="2.953"/>
      <circle cx="33.664" cy="12.616" r="2.953"/>
      <circle cx="41" cy="15" r="1.7"/>
      </g>
      <path d="M41 2.599999999999999v1.15" stroke="#fff0c8" strokeWidth=".7" opacity=".8"/>
      </g>
      </g>
      <path d="M9 34H45L49 38V56L45 60H9L5 56V38Z" fill={paint("header-body")} stroke={paint("header-metal")} strokeWidth="1.8"/>
      <path d="M11 38H42L45 41V53L42 56H11L9 54V41Z" strokeWidth=".75" opacity=".64"/>
      <path d="M49 42h5l8-5h3v20h-3l-8-5h-5" fill="#161a19" stroke={paint("header-metal")} strokeWidth="1.65"/>
      <path d="M62 38v18M54 43v8" strokeWidth=".75" opacity=".6"/>
      <path className="movieGlass" d="M58.6 41.5 62.3 39V55L58.6 52.5Z" fill={paint("header-glass")} stroke={paint("header-iris")} strokeWidth=".65"/>
      <path className="movieLensReflection" d="M60 42.2v4.3" stroke="#c6e0ef" strokeWidth=".85" opacity=".8"/>
      <path d="M59.6 40.2v13.6M61.1 39.5v15" strokeWidth=".55" opacity=".65"/>
      <path d="M12 36H42" stroke="#ffeac2" strokeWidth=".75" opacity=".64"/>
      <path d="M12 58H42" stroke="#080b0c" strokeWidth=".75" opacity=".8"/>
      <path d="M11 40v12" stroke="#9db2b6" strokeWidth=".55" opacity=".36"/>
      <path className="movieLens" d="M64 40v14" stroke="#ffe2a8" strokeWidth="2.3"/>
      <path d="M15 44h12m-12 5h8" strokeWidth="1.3"/>
      <circle cx="38" cy="44" r="2.3" strokeWidth=".9" opacity=".7"/>
      <circle className="movieRecord" cx="38" cy="44" r="1.7" fill="#e19b72" stroke="none"/>
      <path d="M16 60v3h23v-3M13 63h29" strokeWidth="1.25"/>
      <path d="M8 39v9" stroke="#ffe0a2" strokeWidth=".65" opacity=".45"/>
      </g>
      </svg>
      {/* No <title> here: the mark is aria-hidden and the link carries the
          name. A <title> counts as visible text for the label-in-name check
          and glued "MOVIE" to the subtitle, failing it on every page. */}
      <svg className="movieWordmark" viewBox="0 0 244 80" aria-hidden="true">
      <defs>
      <linearGradient id={id("word1-ivory")} x1="0" y1="0" x2="0" y2="1">
      <stop stopColor="#fff8e9"/>
      <stop offset=".48" stopColor="#f3ebdc"/>
      <stop offset=".51" stopColor="#efe6d5"/>
      <stop offset="1" stopColor="#ded1bb"/>
      </linearGradient>
      <linearGradient id={id("word1-rim")} x1="0" y1="0" x2=".2" y2="1">
      <stop stopColor="#fff8e9"/>
      <stop offset=".58" stopColor="#d4b68a"/>
      <stop offset="1" stopColor="#8d7450"/>
      </linearGradient>
      <linearGradient id={id("word1-warm")} x1="0" y1="0" x2="1" y2=".2">
      <stop stopColor="#f7d8a1"/>
      <stop offset=".55" stopColor="#fff5da"/>
      <stop offset="1" stopColor="#e8b675"/>
      </linearGradient>
      <linearGradient id={id("word1-exposure")} x1="0" y1=".2" x2="1" y2=".02">
      <stop stopColor="#b27c3e" stopOpacity="0"/>
      <stop offset=".27" stopColor="#e5b977" stopOpacity=".25"/>
      <stop offset=".45" stopColor="#ffdda6" stopOpacity=".55"/>
      <stop offset=".54" stopColor="#fff7de" stopOpacity=".86"/>
      <stop offset=".62" stopColor="#c9e0ea" stopOpacity=".35"/>
      <stop offset="1" stopColor="#fff3d4" stopOpacity="0"/>
      </linearGradient>
      <clipPath id={id("word1-letter-0")} clipPathUnits="userSpaceOnUse">
      <path d="M1 2H13L27 32 41 2H53V56H42V23L30 48H24L12 23V56H1Z" clipRule="evenodd"/>
      </clipPath>
      <clipPath id={id("word1-letter-1")} clipPathUnits="userSpaceOnUse">
      <path d="M90 1C106 1 117 12 117 29S106 57 90 57 63 46 63 29 74 1 90 1ZM90 12C80 12 74 19 74 29S80 46 90 46 106 39 106 29 100 12 90 12Z" clipRule="evenodd"/>
      </clipPath>
      <clipPath id={id("word1-letter-2")} clipPathUnits="userSpaceOnUse">
      <path d="M125 2H137L151 42 165 2H177L157 56H145Z" clipRule="evenodd"/>
      </clipPath>
      <clipPath id={id("word1-letter-3")} clipPathUnits="userSpaceOnUse">
      <path d="M187 2H198V56H187Z" clipRule="evenodd"/>
      </clipPath>
      <clipPath id={id("word1-letter-4")} clipPathUnits="userSpaceOnUse">
      <path d="M210 2H243V12H221V23H241V33H221V46H243V56H210Z" clipRule="evenodd"/>
      </clipPath>
      </defs>
      <g className="movieLetters">
      <g className="movieLetter" fillRule="evenodd">
      <path className="movieLetterDepth" d="M1 2H13L27 32 41 2H53V56H42V23L30 48H24L12 23V56H1Z" fill="#9c8158" transform="translate(.55 1.05)"/>
      <path className="movieLetterFace" d="M1 2H13L27 32 41 2H53V56H42V23L30 48H24L12 23V56H1Z" fill={paint("word1-ivory")}/>
      <path className="movieLetterWarm" d="M1 2H13L27 32 41 2H53V56H42V23L30 48H24L12 23V56H1Z" fill={paint("word1-warm")}/>
      <path className="movieLetterRim" d="M1 2H13L27 32 41 2H53V56H42V23L30 48H24L12 23V56H1Z" fill="none" stroke={paint("word1-rim")} strokeWidth=".58" strokeLinejoin="round"/>
      <g clipPath={paint("word1-letter-0")}>
      <rect className="movieExposure" x="-92" y="-5" width="92" height="70" fill={paint("word1-exposure")}/>
      </g>
      </g>
      <g className="movieLetter" fillRule="evenodd">
      <path className="movieLetterDepth" d="M90 1C106 1 117 12 117 29S106 57 90 57 63 46 63 29 74 1 90 1ZM90 12C80 12 74 19 74 29S80 46 90 46 106 39 106 29 100 12 90 12Z" fill="#9c8158" transform="translate(.55 1.05)"/>
      <path className="movieLetterFace" d="M90 1C106 1 117 12 117 29S106 57 90 57 63 46 63 29 74 1 90 1ZM90 12C80 12 74 19 74 29S80 46 90 46 106 39 106 29 100 12 90 12Z" fill={paint("word1-ivory")}/>
      <path className="movieLetterWarm" d="M90 1C106 1 117 12 117 29S106 57 90 57 63 46 63 29 74 1 90 1ZM90 12C80 12 74 19 74 29S80 46 90 46 106 39 106 29 100 12 90 12Z" fill={paint("word1-warm")}/>
      <path className="movieLetterRim" d="M90 1C106 1 117 12 117 29S106 57 90 57 63 46 63 29 74 1 90 1ZM90 12C80 12 74 19 74 29S80 46 90 46 106 39 106 29 100 12 90 12Z" fill="none" stroke={paint("word1-rim")} strokeWidth=".58" strokeLinejoin="round"/>
      <g clipPath={paint("word1-letter-1")}>
      <rect className="movieExposure" x="-92" y="-5" width="92" height="70" fill={paint("word1-exposure")}/>
      </g>
      </g>
      <g className="movieLetter" fillRule="evenodd">
      <path className="movieLetterDepth" d="M125 2H137L151 42 165 2H177L157 56H145Z" fill="#9c8158" transform="translate(.55 1.05)"/>
      <path className="movieLetterFace" d="M125 2H137L151 42 165 2H177L157 56H145Z" fill={paint("word1-ivory")}/>
      <path className="movieLetterWarm" d="M125 2H137L151 42 165 2H177L157 56H145Z" fill={paint("word1-warm")}/>
      <path className="movieLetterRim" d="M125 2H137L151 42 165 2H177L157 56H145Z" fill="none" stroke={paint("word1-rim")} strokeWidth=".58" strokeLinejoin="round"/>
      <g clipPath={paint("word1-letter-2")}>
      <rect className="movieExposure" x="-92" y="-5" width="92" height="70" fill={paint("word1-exposure")}/>
      </g>
      </g>
      <g className="movieLetter" fillRule="evenodd">
      <path className="movieLetterDepth" d="M187 2H198V56H187Z" fill="#9c8158" transform="translate(.55 1.05)"/>
      <path className="movieLetterFace" d="M187 2H198V56H187Z" fill={paint("word1-ivory")}/>
      <path className="movieLetterWarm" d="M187 2H198V56H187Z" fill={paint("word1-warm")}/>
      <path className="movieLetterRim" d="M187 2H198V56H187Z" fill="none" stroke={paint("word1-rim")} strokeWidth=".58" strokeLinejoin="round"/>
      <g clipPath={paint("word1-letter-3")}>
      <rect className="movieExposure" x="-92" y="-5" width="92" height="70" fill={paint("word1-exposure")}/>
      </g>
      </g>
      <g className="movieLetter" fillRule="evenodd">
      <path className="movieLetterDepth" d="M210 2H243V12H221V23H241V33H221V46H243V56H210Z" fill="#9c8158" transform="translate(.55 1.05)"/>
      <path className="movieLetterFace" d="M210 2H243V12H221V23H241V33H221V46H243V56H210Z" fill={paint("word1-ivory")}/>
      <path className="movieLetterWarm" d="M210 2H243V12H221V23H241V33H221V46H243V56H210Z" fill={paint("word1-warm")}/>
      <path className="movieLetterRim" d="M210 2H243V12H221V23H241V33H221V46H243V56H210Z" fill="none" stroke={paint("word1-rim")} strokeWidth=".58" strokeLinejoin="round"/>
      <g clipPath={paint("word1-letter-4")}>
      <rect className="movieExposure" x="-92" y="-5" width="92" height="70" fill={paint("word1-exposure")}/>
      </g>
      </g>
      </g>
      <text className="movieTag" x="3" y="74" fontSize="14" textLength="238" lengthAdjust="spacing">{SITE_SUBTITLE}</text>
      </svg>
    </span>
  );
}
