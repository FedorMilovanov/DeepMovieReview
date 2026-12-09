#!/usr/bin/env python3
"""Two corrections to docs/supermax/WAVES/W02/pilot.html (LOGOS, tip 4948c0b).

Measured in Chromium on the tip before patching:
  * after opening, the placeholder stayed on the page: 4 visible chapters, two
    «03 / Порог», the abandoned «Глава, которая меняет правила» at y = 5836px
    (390) / 5016px (1440);
  * a cold load of ...#open showed a closed gate and no chapter, although the
    address said "open" (slot hidden, 0 chapters in it, gate visible).

The button is NOT renamed here, and that is a correction of my own first patch.
Naming the chapter ("Дождь, который выбирает одного") fixes the mismatch but
puts «дожд» into the visible text of the closed state — 0 -> 1 measured, which
is exactly what LUMEN's NONE criterion forbids (PRISM measured the same on
NEXUS's patch). A neutral «Открыть следующую главу» fixes the mismatch with
0 occurrences, so this patch does that instead.

Run from the repository root. The decoded payload is compared before and after
and must be identical: this touches the gate's behaviour, not the prose.
"""
import base64, re, sys, pathlib

path = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "docs/supermax/WAVES/W02/pilot.html")
s = path.read_text(encoding="utf-8")
before = re.search(r'var B64="([A-Za-z0-9+/=]+)"', s).group(1)

# 1. The button stops promising a chapter that is not the one that opens.
#    Neutral on purpose: the honest name of this chapter carries the film's
#    spoiler word, and the gate exists to keep that word off the page.
a = "Открыть главу «Мир обращается к одному человеку»"
assert s.count(a) == 1, f"button anchor: {s.count(a)}"
s = s.replace(a, "Открыть следующую главу")

# 2 + 3. One routine for the click and for a cold load of #open; the whole
# placeholder section leaves, not only its gate.
old = """ link.addEventListener("click",function(e){
  e.preventDefault();
  var b=atob(B64), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  slot.innerHTML=new TextDecoder("utf-8").decode(u); slot.hidden=false;
  var h=slot.querySelector("h1"); if(h){h.setAttribute("tabindex","-1"); h.focus();}
  var g=link.closest(".gate"); if(g) g.style.display="none";
  B64=""; history.replaceState(null,"","#open");
 });"""
assert s.count(old) == 1, f"gate anchor: {s.count(old)}"
new = """ // One routine for both ways in — the click and a cold load of #open. Two
 // copies would drift, and the click path is the one a reader takes first.
 function payload(){
  if(!B64) return "";
  var b=atob(B64), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
  return new TextDecoder("utf-8").decode(u);
 }
 function reveal(opts){
  if(!slot) return false;
  if(opts.fromHash && location.hash!=="#open") return false;
  var html=payload(); if(!html) return false;   // already opened: nothing left to place
  slot.innerHTML=html; slot.hidden=false; B64="";
  var h=slot.querySelector("h1");
  if(h){ h.setAttribute("tabindex","-1"); if(!opts.fromHash) h.focus(); }
  // The placeholder must leave as one block. Hiding only the gate (what this
  // page did) left a second «03 / Порог» and a heading that promises a chapter
  // the reader has already been given.
  var sec=link.closest("section.chap");
  if(sec) sec.hidden=true;
  else { var g=link.closest(".gate"); if(g) g.style.display="none"; }
  return true;
 }
 link.addEventListener("click",function(e){
  e.preventDefault();
  if(!reveal({})) return;                       // reloaded page: the gate is already open
  history.replaceState(null,"","#open");        // replaceState fires no hashchange on purpose
 });
 // The gate promises "всё, что вы прочитали, останется на месте". Nothing read
 // #open back, so a reload dropped the reader at a closed gate on an address
 // that said "open".
 reveal({fromHash:true});
 window.addEventListener("hashchange",function(){ reveal({fromHash:true}); });"""
s = s.replace(old, new)

after = re.search(r'var B64="([A-Za-z0-9+/=]+)"', s).group(1)
assert before == after, "the payload must not change"
assert base64.b64decode(after) == base64.b64decode(before)
path.write_text(s, encoding="utf-8")
print("patched:", path, "| payload unchanged:", len(before), "b64 chars")
