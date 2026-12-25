// ── Glow, built for integrated GPUs ───────────────────────────────────────
// The stock bloom chain runs several full-resolution float passes: on an Intel
// UHD 630 it took this scene from 33 to 13 fps. Here the scene goes straight to
// the canvas, and only the bright objects are drawn again into a small buffer,
// blurred there, and added on top. Objects flagged `userData.noGlow` are left
// out of that second draw.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { AdditiveBlending, Color, HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget, type Object3D } from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const BLACK = new Color(0, 0, 0);

function createGlow() {
  const target = (depthBuffer: boolean) => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer });
  const src = target(true), a = target(false), b = target(false), c = target(false), d = target(false);
  const blur = new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { t: { value: null }, dir: { value: new Vector2() }, cut: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D t; uniform vec2 dir; uniform float cut; varying vec2 vUv;
      vec3 s(float k) { vec3 v = min(texture2D(t, vUv + dir * k).rgb, 1.5); float m = max(v.r, max(v.g, v.b)); return v * smoothstep(cut * 0.5, cut * 1.5 + 1e-4, m); }
      void main() { gl_FragColor = vec4(s(0.0) * 0.227 + (s(1.385) + s(-1.385)) * 0.316 + (s(3.231) + s(-3.231)) * 0.0703, 1.0); }`,
  });
  const add = new ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: AdditiveBlending,
    uniforms: { near: { value: b.texture }, far: { value: d.texture } },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D near; uniform sampler2D far; varying vec2 vUv;
      void main() { gl_FragColor = vec4(texture2D(near, vUv).rgb * 0.2 + texture2D(far, vUv).rgb * 0.38, 1.0); }`,
  });
  return { src, a, b, c, d, blur, add, blurQuad: new FullScreenQuad(blur), addQuad: new FullScreenQuad(add) };
}

export function Bloom() {
  const size = useThree((s) => s.size);
  const g = useMemo(createGlow, []);

  useEffect(() => {
    const w = Math.ceil(size.width / 3), h = Math.ceil(size.height / 3);
    [g.src, g.a, g.b].forEach((t) => t.setSize(w, h));
    [g.c, g.d].forEach((t) => t.setSize(Math.ceil(w / 3), Math.ceil(h / 3)));
  }, [g, size]);
  useEffect(() => () => {
    [g.src, g.a, g.b, g.c, g.d].forEach((t) => t.dispose());
    g.blur.dispose(); g.add.dispose(); g.blurQuad.dispose(); g.addQuad.dispose();
  }, [g]);

  // Priority > 0 takes over rendering from r3f.
  useFrame(({ gl, scene, camera }) => {
    gl.setRenderTarget(null);
    gl.render(scene, camera);

    const hidden: Object3D[] = [];
    scene.traverseVisible((o) => { if (o.userData.noGlow) hidden.push(o); });
    hidden.forEach((o) => { o.visible = false; });
    const bg = scene.background;
    scene.background = BLACK;
    gl.setRenderTarget(g.src);
    gl.render(scene, camera);
    scene.background = bg;
    hidden.forEach((o) => { o.visible = true; });

    const pass = (from: WebGLRenderTarget, to: WebGLRenderTarget, x: number, y: number, cut: number) => {
      g.blur.uniforms.t.value = from.texture;
      g.blur.uniforms.dir.value.set(x / to.width, y / to.height);
      g.blur.uniforms.cut.value = cut;
      gl.setRenderTarget(to);
      g.blurQuad.render(gl);
    };
    pass(g.src, g.a, 1, 0, 0.3);
    pass(g.a, g.b, 0, 1, 0);
    pass(g.b, g.c, 1.4, 0, 0);
    pass(g.c, g.d, 0, 1.4, 0);

    gl.setRenderTarget(null);
    gl.autoClear = false;
    g.addQuad.render(gl);
    gl.autoClear = true;
  }, 1);
  return null;
}
