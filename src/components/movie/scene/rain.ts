/**
 * A private rain shower. The water, reflected shaft, ripples and spray share
 * a world-space origin and camera. No photographed or remote assets.
 */
const uniforms = `
precision highp float;
uniform vec2 size;
uniform vec3 eye, right, up, forward;
uniform float time;
uniform sampler2D grain;
const float focal=1.24;
float sq(float x) { return x*x; }
float gate(float x) { return clamp(x,0.,1.); }
`;

const surfaceVertex = `#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*p-1.,0.,1.);
}`;

const surfaceFragment = `#version 300 es
${uniforms}
out vec4 frag;
const vec3 ice=vec3(.26,.7,.84);
const vec3 gold=vec3(1.,.51,.19);
vec4 noise2d(vec2 p){return textureLod(grain,p/256.,0.);}
vec3 mist(vec3 ray) {
  vec2 uv=vec2(ray.x,ray.y);
  vec2 p=uv*vec2(4.,8.)+vec2(time*.03,0.);
  float clouds=noise2d(p).x*.56+noise2d(p*2.7).g*.28+noise2d(p*6.).b*.16;
  float horizon=exp(-abs(ray.y)*8.);
  float veil=exp(-sq((ray.x+.14)*2.1));
  vec3 c=vec3(.002,.011,.018)+vec3(.012,.065,.076)*(.2+clouds)*(horizon+.36)*veil;
  c+=vec3(.019,.066,.094)*pow(gate(ray.y+.45),2.);
  return c;
}
// Deliberately defocused points on a far bank. Their mirror image is sampled
// with the disturbed reflection direction, not stamped onto the water.
vec3 bank(vec3 ray, float soften){
  float a=atan(ray.x,-ray.z);
  float q=a*12.8;
  float id=floor(q);
  vec3 colour=vec3(0.);
  for(int i=-1;i<=1;i++){
    float cell=id+float(i);
    vec4 r=noise2d(vec2(cell*3.+.5,145.5));
    vec2 d=vec2((q-cell-.16-.68*r.g)/12.8,ray.y-.012-r.r*.061);
    float radius=.0018+.0085*r.w*r.w+soften;
    float dd=dot(d,d)/(radius*radius);
    vec3 tint=mix(gold,ice,step(.49,r.b));
    float brightness=.04+pow(r.g,3.)*1.25;
    colour+=tint*brightness*(.64*(1.-smoothstep(.26,1.26,dd))+.55/(1.+dd*2.1));
    colour+=tint*brightness*.12*exp(-abs(d.x)*33.-abs(d.y)*52.);
  }
  return colour;
}
// Radial wave packets: analytic derivative of a travelling, damped ring.
vec2 wave(vec2 p,vec2 origin,float age,float strength,float blur){
  vec2 v=p-origin;
  float r=max(length(v),.0001);
  float d=r-.09-age*1.68;
  float s=gate(1.-abs(d+.13)*2.55);
  s=s*s*(3.-2.*s)*smoothstep(0.,.09,age)*(1.-smoothstep(.52,1.,age));
  float derivative=(sin(d*51.)+.4*sin(d*78.))*s*strength;
  return v/r*(derivative*blur);
}
vec3 water(vec3 view,vec3 hit){
  vec2 p=hit.xz;
  float dist=length(p);
  float f=1.-smoothstep(2.5,8.,dist);
  float wet=exp(-.79*dist*dist);
  vec2 n=noise2d(p*5.+vec2(.13,time*.33)).xy-.5;
  n+=.44*(noise2d(p*19.-vec2(time*.54,.5)).xz-.5);
  vec2 slope=mix(.034,.091,smoothstep(3.,16.,dist))*n;
  vec2 micro=noise2d(p*68.+vec2(-time*1.87,time*1.25)).zw-.5;
  slope+=micro*(.009+.158*wet);
  float fade=1.-smoothstep(.026,.11,length(fwidth(p)));
  vec2 waves=vec2(0.);
  if(dist<3.6){
    for(int i=0;i<8;i++){
      float k=float(i);
      vec4 r=noise2d(vec2(12.5+5.*k,34.5));
      vec2 o=(r.xy-.5)*1.6;
      float age=fract(.36*k+.49*time+r.z);
      waves+=wave(p,o,age,.052+.041*r.w,fade);
    }
    waves+=wave(p,vec2(.47,.32),fract(.36*time+.54),.168,fade);
    waves+=wave(p,vec2(-.34,.38),fract(.38*time+.8),.13,fade);
  }
  slope+=waves;
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 reflectRay=reflect(view,normal);
  float facing=dot(-view,normal);
  float fresnel=.14+.86*pow(1.-gate(facing),3.);
  float farBank=smoothstep(5.,22.,dist);
  vec3 c=mist(reflectRay)*.45 + bank(reflectRay,.0018+.0025*farBank)*.75;
  // Reflection of a vertical luminous volume. Its width narrows with depth.
  float t=max(0.,-dot(p,reflectRay.xz)/max(.001,dot(reflectRay.xz,reflectRay.xz)));
  float beam=length(p+reflectRay.xz*t);
  float shaft=exp(-beam*beam*3.5);
  float cuts=noise2d(vec2(beam*14.,t*19.+time)).r;
  c+=ice*shaft*gate(t*6.)*(.105+.32*cuts+.1*wet);
  c*=fresnel;
  vec3 key=normalize(vec3(.06,1.65,-1.33)-hit);
  float spec=pow(max(0.,dot(key,reflectRay)),48.);
  c+=ice*spec*.34;
  // The grazing light catches the moving crests and the small spray.
  vec2 radial=p/max(dist,.001);
  float crest=dot(waves,radial);
  float ripple=max(0.,crest-.011);
  float glint=smoothstep(.03,.16,abs(crest)+abs(micro.y)*wet*.12);
  c+=ice*(ripple*.89+glint*glint*.49)*f;
  c+=gold*glint*ripple*3.2*gate(-p.x*.94);
  c+=ice*(.013+.16*wet)*(.3+cuts*.7);
  float fan=exp(-sq((dist-.72)*2.2));
  c+=ice*sq(max(0.,micro.x*1.7))*(fan*.36+wet*.28);
  c+=vec3(.003,.01,.015);
  float range=distance(eye,hit);
  c=mix(c,mist(view)*.73,smoothstep(7.,18.,range)*.58);
  return mix(c,mist(view)+bank(view,0.),smoothstep(20.,90.,range));
}
void main() {
  vec2 screen=(gl_FragCoord.xy-.5*size)/size.y;
  vec3 view=normalize(forward*focal+screen.x*right+screen.y*up);
  float floorDistance=eye.y/max(.0001,-view.y);
  vec3 base;
  if(view.y<-.001) {
    vec3 hit=eye+floorDistance*view;
    base=water(view,hit);
  } else {
    base=mist(view)+bank(view,0.);
  }
  // Integrate an inhomogeneous backlit column near its closest approach.
  float t=max(0.,-dot(eye.xz,view.xz)/max(.001,dot(view.xz,view.xz)));
  vec3 local=eye+t*view;
  float d=length(local.xz);
  float front=smoothstep(-1.,1.,floorDistance-t);
  float core=exp(-sq(d*1.31));
  float halo=exp(-sq(d*.74));
  vec2 uv=vec2(dot(local,right),local.y);
  float curtain=noise2d(uv*vec2(24.,.39)+vec2(.07*time,time*.77)).r;
  float light=(.064+curtain*.105)*core+.061*halo;
  light*=.48+.38*smoothstep(0.,3.4,local.y)+1.2*exp(-abs(local.y)*6.);
  base+=ice*light*front;
  base+=ice*.21*exp(-sq(local.y*5.)-sq(d*.85))*front;
  base+=gold*.042*exp(-sq((uv.x+.89)*2.1)-sq(local.y*1.25))*front;
  base*=1.-.78*smoothstep(.16,.76,length(screen*vec2(1.,.96)));
  vec3 col=pow(max(vec3(0.),1.-exp(-base*1.26)),vec3(.52));
  float grainVal=texelFetch(grain,ivec2(gl_FragCoord.xy)&255,0).w-.5;
  frag=vec4(col+grainVal*.019,1.);
}`;

const rainVertex = `#version 300 es
${uniforms}
out vec2 uv;
out vec3 tint;
flat out float spray;
void main(){
  int i=gl_InstanceID;
  vec4 a=texelFetch(grain,ivec2(i&255,i>>8),0);
  vec4 b=texelFetch(grain,ivec2(i&255,64+(i>>8)),0);
  vec2 p=vec2(cos(a.x*6.283),sin(a.x*6.283))*sqrt(a.y)*(.63+b.w*.34);
  spray=step(.51,b.g);
  float age=fract(a.z+time*mix(.24+.27*b.x,1.2+b.x*.88,spray));
  float y=(1.-age)*5.5;
  vec3 world=vec3(p.x+.045*y,y,p.y);
  float tail=.049+.33*sq(b.z);
  float width=.0019+.003*a.w;
  float value=(.056+.69*pow(a.w,3.))*(.8+.21*sin(age*12.+b.y*27.));
  if (spray>.5) {
    vec2 dir=vec2(sin(b.z*6.283),cos(b.z*6.283));
    p+=dir*age*(.13+.73*b.x);
    y=4.*age*(1.-age)*(.024+.32*pow(b.w,3.));
    world=vec3(p.x,y,p.y);
    tail=.004+.009*a.w;
    width*=1.24;
    value=(.24+.74*a.w)*(1.-age*age);
  }
  vec3 eyeSpace=world-eye;
  float z=dot(eyeSpace,forward);
  vec2 pos=vec2(dot(eyeSpace,right),dot(eyeSpace,up));
  vec3 axis=vec3(.045,1.,0.);
  vec2 drop=vec2(dot(axis,right),dot(axis,up))-pos/z*dot(axis,forward);
  vec2 along=normalize(drop);
  vec2 across=vec2(-along.y,along.x);
  float minWidth=z/(size.y*focal);
  float w=max(width,minWidth*.92);
  float h=max(.5*tail*length(drop),w);
  uv=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vec2 clip=(pos+uv.x*across*w+uv.y*along*h)*2.*focal;
  gl_Position=vec4(clip*vec2(size.y/size.x,1.),0.,z);
  vec3 cold=mix(vec3(.29,.7,.88),vec3(.94,1.,1.),a.w);
  vec3 warm=vec3(.96,.65,.31);
  tint=mix(cold,warm,step(.95,b.w)*.9)*value*min(1.,width/w);
}`;

const rainFragment = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 tint;
flat in float spray;
out vec4 frag;
void main(){
  float narrow=max(0.,1.-uv.x*uv.x);
  float trail=narrow*(1.-smoothstep(.25,1.,abs(uv.y+.1)))*(.64-.32*uv.y);
  float sparkle=max(0.,1.-dot(uv,uv));
  frag=vec4(tint*mix(trail,sparkle,spray),0.);
}`;

export function mountRain(
  canvas: HTMLCanvasElement,
  onLost: () => void,
): {
  focus: (index: number, immediate?:boolean) => void;
  pause: (value: boolean) => void;
  dispose: () => void;
} {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!context) {
    onLost();
    return { focus() {}, pause() {}, dispose() {} };
  }
  const gl = context;
  const programs: WebGLProgram[] = [];
  function makeProgram(vertex: string, fragment: string) {
    const program = gl.createProgram();
    if (!program) throw new Error("Cannot initialise the rain surface");
    programs.push(program);
    for (const [kind, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(kind);
      if (!shader) throw new Error("No shader available");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "Rain surface could not initialise");
    }
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    return {
      program,
      time: uniform("time"),
      size: uniform("size"),
      eye: uniform("eye"),
      right: uniform("right"),
      up: uniform("up"),
      forward: uniform("forward"),
    };
  }
  const texture = gl.createTexture();
  const data = new Uint8Array(256 * 256 * 4);
  let seed = 8734;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  // The projection is identical in both passes. Only the fine
  // particles uses additive blending, without touching the backdrop's alpha.
  let surface: ReturnType<typeof makeProgram>, rain: ReturnType<typeof makeProgram>;
  function destroy() {
    gl.useProgram(null);
    gl.deleteTexture(texture);
    for (const p of programs) gl.deleteProgram(p);
  }
  try {
    surface = makeProgram(surfaceVertex, surfaceFragment);
    rain = makeProgram(rainVertex, rainFragment);
  } catch {
    destroy();
    onLost();
    return { focus() {}, pause() {}, dispose() {} };
  }
  const cameras = [
    [0.03, 7.15, 1.88, 0.94],
    [-0.47, 4.18, 0.68, 0.39],
    [0.57, 3.15, 5.08, 0.32],
  ];
  const pose = cameras[0].slice();
  let selected = 0,
    clock = 0,
    frame = 0,
    previous = 0,
    running = true,
    paused = false,
    visible = true;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function render() {
    const [angle, distance, elevation, target] = pose;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const pitch = Math.atan2(elevation - target, distance);
    const cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    function begin(pass: typeof surface) {
      gl.useProgram(pass.program);
      gl.uniform2f(pass.size, canvas.width, canvas.height);
      gl.uniform1f(pass.time, clock);
      gl.uniform3f(pass.eye, s * distance, elevation, c * distance);
      gl.uniform3f(pass.right, c, 0, -s);
      gl.uniform3f(pass.forward, -s * cp, -sp, -c * cp);
      gl.uniform3f(pass.up, -sp * s, cp, -sp * c);
    }
    gl.disable(gl.BLEND);
    begin(surface);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    begin(rain);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, canvas.width < 600 ? 2600 : 5350);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !running) return;
    const budget = w < 550 ? 240000 : 810000;
    const scale = Math.min(devicePixelRatio, Math.sqrt(budget / (w * h)), 1.6);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    render();
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (previous && now - previous < 31) return;
    const dt = previous ? Math.min(0.067, (now - previous) / 1000) : 0.016;
    previous = now;
    clock += dt;
    const weight = 1 - Math.exp(-dt * 4.9);
    for (let i = 0; i < pose.length; i++) pose[i] += (cameras[selected][i] - pose[i]) * weight;
    render();
  }
  function schedule() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (!running || paused || !visible || document.hidden || reduced.matches) return;
    frame = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(resize);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  function dispose() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    viewport.disconnect();
    document.removeEventListener("visibilitychange", schedule);
    reduced.removeEventListener("change", schedule);
    canvas.removeEventListener("webglcontextlost", lost);
    destroy();
  }
  function lost() {
    dispose();
    onLost();
  }
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
  observer.observe(canvas);
  viewport.observe(canvas);
  resize();
  schedule();
  return {
    pause(value) {
      paused = value;
      schedule();
    },
    focus(index, immediate = false) {
      if (!running || !Number.isInteger(index) || !cameras[index]) return;
      selected = index;
      if (immediate || reduced.matches) {
        for (let i = 0; i < pose.length; i++) pose[i] = cameras[index][i];
        render();
      }
    },
    dispose,
  };
}
