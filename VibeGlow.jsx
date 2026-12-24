import React, { useEffect, useRef } from "react";

// Original flowing light field inspired by Aman Shakya's Velaris preview.
// Transparent light lets the active theme supply the underlying paper color.
const vertex = `
attribute vec2 position;
varying vec2 uv;
void main(){
  uv = position * .5 + .5;
  gl_Position = vec4(position,0.,1.);
}`;
const fragment = `
precision highp float;
varying vec2 uv;
uniform float time;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float bloom(vec2 p,vec2 scale){
  p/=scale;
  return exp(-dot(p,p));
}
void main(){
  vec2 p=uv-.5;
  float t=time*.18;
  vec2 drift=vec2(sin(t),cos(.78*t));
  vec2 bend=vec2(noise(uv*3.+drift),noise(uv*3.7-drift.yx))-.5;
  vec2 q=p+.18*bend+.055*drift;
  q.y+=.095*sin(7.*q.x+t);
  float upper=bloom(q-vec2(.09,.44),vec2(.31,.17));
  float lower=bloom(q+vec2(.16,.43),vec2(.22,.19));
  float rim=bloom(q-vec2(.54,-.17),vec2(.18,.39))
           +bloom(q+vec2(.52,-.14),vec2(.17,.37));
  float field=upper+lower*.86+rim*.55;
  float edge=smoothstep(.14,.46,length(p*vec2(.94,1.)));
  float grain=hash(gl_FragCoord.xy)-.5;
  float alpha=clamp(.045+field*(.15+.78*edge)+grain*.045,0.,1.);
  vec3 color=mix(vec3(.36,.12,.81),vec3(.78,.52,1.),smoothstep(.3,1.,field));
  gl_FragColor=vec4(color,alpha);
}`;

export default function VibeGlow() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false,
    });
    if (!gl) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let program,
      buffer,
      clock,
      frame,
      last = 0;
    function draw(now = 0) {
      cancelAnimationFrame(frame);
      if (document.hidden || gl.isContextLost()) return;
      if (!now || now - last >= 1000 / 24) {
        last = now;
        gl.uniform1f(clock, motion.matches ? 0 : now / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (!motion.matches) frame = requestAnimationFrame(draw);
    }
    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      const scale = Math.min(
        devicePixelRatio,
        1.5,
        Math.sqrt(1100000 / (w * h)),
      );
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    }
    function init() {
      program = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return false;
      }
      gl.useProgram(program);
      clock = gl.getUniformLocation(program, "time");
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
      );
      const pos = gl.getAttribLocation(program, "position");
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
      resize();
      canvas.dataset.ready = "true";
      return true;
    }
    if (!init()) return;
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const refresh = () => draw();
    const lost = (e) => {
      e.preventDefault();
      cancelAnimationFrame(frame);
      delete canvas.dataset.ready;
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", init);
    motion.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", refresh);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", init);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);
  return <canvas className="vibeGlow" ref={ref} aria-hidden="true" />;
}
