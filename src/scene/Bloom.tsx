// ── Glow, built for integrated GPUs ───────────────────────────────────────
// The stock bloom chain runs several full-resolution float passes: on an Intel
// UHD 630 it took this scene from 33 to 13 fps. Here the scene goes straight to
// the canvas, and only the bright objects are drawn again into a small buffer,
// blurred there, and added on top. Objects flagged `userData.noGlow` are left
// out of that second draw. The outline of a picked object is drawn here too.
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { AdditiveBlending, Color, LinearFilter, MeshBasicMaterial, HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type Mesh, type Object3D, type Scene, type WebGLRenderer } from 'three';
import { CUT } from './kit';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const BLACK = new Color(0, 0, 0);
const SHADOW = new MeshBasicMaterial({ color: '#000000' });

/** Render layers that mark what to outline. */
export const OUTLINE = { selected: 5, hovered: 6 } as const;

/** Line width in px. It grows with the window, as the model does: 2.4 on a phone, 3.6 at 1080p, 6 on a wall. */
export const outlinePx = (w: number, h: number) => Math.min(6, Math.max(2.4, Math.min(w, h) / 300));

/** Flat shape of the picked object, then a line just outside its edge. */
function createOutline() {
  const mask = new WebGLRenderTarget(1, 1, { samples: 4, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  const line = new ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true,
    uniforms: { t: { value: mask.texture }, px: { value: new Vector2() }, width: { value: 2 }, alpha: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform float width; uniform float alpha; varying vec2 vUv;
      float ring(float r) { float m = 0.0; for (int i = 0; i < 16; i++) { float a = float(i) * 0.392699; m = max(m, texture2D(t, vUv + vec2(cos(a), sin(a)) * r * px).r); } return m; }
      void main() {
        float inside = texture2D(t, vUv).r;
        float edge = max(ring(width), ring(width * 0.5)) * (1.0 - inside);
        float shade = ring(width + 2.0) * (1.0 - inside) * (1.0 - edge); // a dark hairline keeps it clear of pale walls
        gl_FragColor = vec4(mix(vec3(0.01, 0.03, 0.06), vec3(0.94, 0.98, 1.0), edge), alpha * max(edge, shade * 0.55));
      }`,
  });
  return { mask, line, flat: new MeshBasicMaterial({ color: '#ffffff', depthTest: false, depthWrite: false, clippingPlanes: CUT }), quad: new FullScreenQuad(line) };
}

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

export function Bloom({ glow }: { glow: boolean }) {
  const size = useThree((s) => s.size);
  const g = useMemo(createGlow, []);
  const o = useMemo(createOutline, []);
  const buffer = useMemo(() => new Vector2(), []);

  useEffect(() => {
    const w = Math.ceil(size.width / 3), h = Math.ceil(size.height / 3);
    [g.src, g.a, g.b].forEach((t) => t.setSize(w, h));
    [g.c, g.d].forEach((t) => t.setSize(Math.ceil(w / 3), Math.ceil(h / 3)));
  }, [g, size]);
  useEffect(() => () => {
    [g.src, g.a, g.b, g.c, g.d].forEach((t) => t.dispose());
    g.blur.dispose(); g.add.dispose(); g.blurQuad.dispose(); g.addQuad.dispose();
    o.mask.dispose(); o.line.dispose(); o.flat.dispose(); o.quad.dispose();
  }, [g, o]);

  // Priority > 0 takes over rendering from r3f.
  useFrame(({ gl, scene, camera }) => {
    gl.setRenderTarget(null);
    gl.render(scene, camera);
    if (glow) drawGlow(gl, scene, camera);

    gl.getDrawingBufferSize(buffer);
    const dpr = buffer.x / size.width;
    for (const kind of ['hovered', 'selected'] as const) {
      let any = false;
      scene.traverseVisible((m) => { any ||= m.layers.isEnabled(OUTLINE[kind]); });
      if (!any) continue;
      if (o.mask.width !== buffer.x || o.mask.height !== buffer.y) o.mask.setSize(buffer.x, buffer.y);
      const was = camera.layers.mask, bg = scene.background;
      camera.layers.set(OUTLINE[kind]);
      scene.background = BLACK;
      scene.overrideMaterial = o.flat;
      gl.setRenderTarget(o.mask);
      gl.render(scene, camera);
      camera.layers.mask = was;
      scene.background = bg;
      scene.overrideMaterial = null;
      o.line.uniforms.px.value.set(1 / buffer.x, 1 / buffer.y);
      o.line.uniforms.width.value = outlinePx(size.width, size.height) * (kind === 'selected' ? 1 : 0.6) * dpr;
      o.line.uniforms.alpha.value = kind === 'selected' ? 1 : 0.7;
      gl.setRenderTarget(null);
      gl.autoClear = false;
      o.quad.render(gl);
      gl.autoClear = true;
    }
  }, 1);

  const drawGlow = (gl: WebGLRenderer, scene: Scene, camera: Camera) => {
    const hidden: Object3D[] = [], solid: Mesh[] = [];
    scene.traverseVisible((o) => { if (o.userData.solid) solid.push(o as Mesh); else if (o.userData.noGlow) hidden.push(o); });
    const own = solid.map((o) => o.material);
    solid.forEach((o) => { o.material = SHADOW; });
    hidden.forEach((o) => { o.visible = false; });
    const bg = scene.background;
    scene.background = BLACK;
    gl.setRenderTarget(g.src);
    gl.render(scene, camera);
    scene.background = bg;
    hidden.forEach((o) => { o.visible = true; });
    solid.forEach((o, i) => { o.material = own[i]; });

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
  };
  return null;
}
