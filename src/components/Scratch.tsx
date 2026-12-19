import { useEffect, useRef, useState } from 'react';

type Stroke = [number, number][];

/** Finger/stylus scratch paper under a problem. Strokes live only as long as the problem is open. */
export function Scratch() {
  const [open, setOpen] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef<Stroke | null>(null);
  const [count, setCount] = useState(0);   // re-render the buttons when strokes change

  const ctx = () => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return null;
    g.lineWidth = 2.5; g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = getComputedStyle(c).color;
    return g;
  };
  const line = (g: CanvasRenderingContext2D, s: Stroke) => {
    g.beginPath();
    s.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    if (s.length === 1) g.lineTo(s[0][0] + 0.1, s[0][1]);
    g.stroke();
  };
  const redraw = () => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = ctx();
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    strokes.current.forEach(s => line(g, s));
  };

  useEffect(() => {
    if (!open || !canvas.current) return;
    redraw();
    const ro = new ResizeObserver(redraw);
    ro.observe(canvas.current);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', redraw);
    return () => { ro.disconnect(); mq.removeEventListener('change', redraw); };
  }, [open]);

  const at = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = [at(e)];
    strokes.current.push(drawing.current);
    const g = ctx(); if (g) line(g, drawing.current);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = drawing.current;
    if (!s) return;
    const p = at(e), q = s[s.length - 1];
    s.push(p);
    const g = ctx(); if (g) line(g, [q, p]);
  };
  const up = () => { if (drawing.current) { drawing.current = null; setCount(strokes.current.length); } };

  if (!open) return <button className="link" onClick={() => setOpen(true)}>Open scratch paper</button>;
  return (
    <div className="scratch">
      <div className="scratch-bar">
        <span className="mute small">Scratch paper</span>
        <button className="chip" disabled={!count} onClick={() => { strokes.current.pop(); setCount(strokes.current.length); redraw(); }}>Undo</button>
        <button className="chip" disabled={!count} onClick={() => { strokes.current = []; setCount(0); redraw(); }}>Clear</button>
        <button className="chip ghost" onClick={() => setOpen(false)}>Hide</button>
      </div>
      <canvas ref={canvas} aria-label="Scratch paper for working" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </div>
  );
}
