import React, { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { statusCropRect } from '../lib/status';
import { X } from 'lucide-react';

interface Props {
  imageDataUrl: string;
  onExport: (dataUrl: string) => void;
  onClose: () => void;
}

interface Stroke { color: string; size: number; points: { x: number; y: number }[]; }
interface Sticker { emoji: string; x: number; y: number; size: number; }

const W = 320;
const H = 480;
const STICKERS = ['❤️', '⭐', '😊', '🔥', '👍', '🎉'];

export const StatusImageEditor: React.FC<Props> = ({ imageDataUrl, onExport, onClose }) => {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [current, setCurrent] = useState<Stroke | null>(null);
  const [mode, setMode] = useState<'draw' | 'sticker'>('draw');
  const [color, setColor] = useState('#ff3b30');
  const [brush, setBrush] = useState(6);
  const [stickerEmoji, setStickerEmoji] = useState(STICKERS[0]);
  const [stickerSize, setStickerSize] = useState(40);
  const [crop, setCrop] = useState<'square' | 'phone'>('phone');
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [dragSticker, setDragSticker] = useState<number | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => { imgRef.current = img; draw(); };
    img.src = imageDataUrl;
  }, [imageDataUrl]);

  const draw = () => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    // crop clip
    ctx.beginPath();
    if (crop === 'square') {
      const rect = statusCropRect('square', W, H);
      if (rect) ctx.rect(rect.x, rect.y, rect.width, rect.height);
    } else {
      const r = 24;
      ctx.roundRect(8, 8, W - 16, H - 16, r);
    }
    ctx.clip();
    // image
    const scale = Math.max(W / img.width, H / img.height) * zoom;
    const iw = img.width * scale;
    const ih = img.height * scale;
    const ix = (W - iw) / 2 + panX;
    const iy = (H - ih) / 2 + panY;
    ctx.drawImage(img, ix, iy, iw, ih);
    // strokes
    const allStrokes = current ? [...strokes, current] : strokes;
    for (const st of allStrokes) {
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      st.points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }
    // stickers
    ctx.font = '32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const sk of stickers) {
      ctx.font = `${sk.size}px sans-serif`;
      ctx.fillText(sk.emoji, sk.x, sk.y);
    }
    ctx.restore();
  };

  useEffect(() => { draw(); }, [strokes, current, stickers, crop, zoom, panX, panY, color, brush]);

  const getPos = (e: React.MouseEvent | React.TouchEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const cx = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const cy = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    return { x: cx - rect.left, y: cy - rect.top };
  };

  const handleDown = (e: React.MouseEvent | React.TouchEvent) => {
    const pos = getPos(e);
    if (mode === 'draw') {
      setCurrent({ color, size: brush, points: [pos] });
    } else {
      // try drag existing
      let found = -1;
      for (let i = stickers.length - 1; i >= 0; i--) {
        const s = stickers[i];
        if (Math.hypot(s.x - pos.x, s.y - pos.y) < s.size) { found = i; break; }
      }
      if (found >= 0) {
        setDragSticker(found);
      } else {
        setStickers((prev) => [...prev, { emoji: stickerEmoji, x: pos.x, y: pos.y, size: stickerSize }]);
      }
    }
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    const pos = getPos(e);
    if (mode === 'draw' && current) {
      setCurrent({ ...current, points: [...current.points, pos] });
    } else if (dragSticker !== null) {
      setStickers((prev) => prev.map((s, i) => i === dragSticker ? { ...s, x: pos.x, y: pos.y } : s));
    }
  };

  const handleUp = () => {
    if (current) {
      setStrokes((prev) => [...prev, current]);
      setCurrent(null);
    }
    setDragSticker(null);
  };

  const undo = () => {
    if (strokes.length > 0) setStrokes((prev) => prev.slice(0, -1));
    else if (stickers.length > 0) setStickers((prev) => prev.slice(0, -1));
  };

  const exportCanvas = () => {
    const img = imgRef.current;
    if (!img) return;
    const longEdge = 1600;
    const scale = longEdge / Math.max(W, H);
    const outW = Math.round(W * scale);
    const outH = Math.round(H * scale);
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = scale;
    ctx.save();
    ctx.beginPath();
    if (crop === 'square') {
      const rect = statusCropRect('square', outW, outH);
      if (rect) ctx.rect(rect.x, rect.y, rect.width, rect.height);
    } else {
      ctx.roundRect(8 * s, 8 * s, outW - 16 * s, outH - 16 * s, 24 * s);
    }
    ctx.clip();
    const baseScale = Math.max(W / img.width, H / img.height) * zoom;
    const iw = img.width * baseScale * s;
    const ih = img.height * baseScale * s;
    const ix = (outW - iw) / 2 + panX * s;
    const iy = (outH - ih) / 2 + panY * s;
    ctx.drawImage(img, ix, iy, iw, ih);
    for (const st of strokes) {
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.size * s;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      st.points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x * s, p.y * s);
        else ctx.lineTo(p.x * s, p.y * s);
      });
      ctx.stroke();
    }
    for (const sk of stickers) {
      ctx.font = `${sk.size * s}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sk.emoji, sk.x * s, sk.y * s);
    }
    ctx.restore();
    onExport(canvas.toDataURL('image/jpeg', 0.85));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-2" onClick={onClose}>
      <div className="surface rounded-2xl p-3 w-full max-w-sm space-y-2" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold">{t('statussocial.imageEditor')}</h2>
          <button type="button" onClick={onClose} aria-label={t('common.close')}><X className="w-4 h-4" /></button>
        </div>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="w-full rounded-xl bg-slate-900 touch-none"
          onMouseDown={handleDown}
          onMouseMove={handleMove}
          onMouseUp={handleUp}
          onMouseLeave={handleUp}
          onTouchStart={handleDown}
          onTouchMove={handleMove}
          onTouchEnd={handleUp}
        />
        <div className="flex flex-wrap gap-2 text-xs">
          <button type="button" onClick={() => setMode('draw')} className={`px-2 py-1 rounded border ${mode === 'draw' ? 'accent-bg text-white' : 'border-line'}`}>{t('statussocial.draw')}</button>
          <button type="button" onClick={() => setMode('sticker')} className={`px-2 py-1 rounded border ${mode === 'sticker' ? 'accent-bg text-white' : 'border-line'}`}>{t('statussocial.stickers')}</button>
          <button type="button" onClick={undo} className="px-2 py-1 rounded border border-line">{t('statussocial.undo')}</button>
        </div>
        {mode === 'draw' && (
          <div className="flex items-center gap-2 text-xs">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-8" />
            <input type="range" min={2} max={24} value={brush} onChange={(e) => setBrush(Number(e.target.value))} className="flex-1" />
          </div>
        )}
        {mode === 'sticker' && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1">
              {STICKERS.map((em) => (
                <button key={em} type="button" onClick={() => setStickerEmoji(em)} className={`px-2 py-1 rounded ${stickerEmoji === em ? 'accent-bg text-white' : 'bg-[var(--surface-2)]'}`}>{em}</button>
              ))}
            </div>
            <input type="range" min={20} max={80} value={stickerSize} onChange={(e) => setStickerSize(Number(e.target.value))} className="w-full" />
          </div>
        )}
        <div className="flex items-center gap-2 text-xs">
          <span>{t('statussocial.crop')}</span>
          <button type="button" onClick={() => setCrop('square')} className={`px-2 py-1 rounded border ${crop === 'square' ? 'accent-bg text-white' : 'border-line'}`}>{t('statussocial.square')}</button>
          <button type="button" onClick={() => setCrop('phone')} className={`px-2 py-1 rounded border ${crop === 'phone' ? 'accent-bg text-white' : 'border-line'}`}>{t('statussocial.phone')}</button>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span>{t('statussocial.zoom')}</span>
          <input type="range" min={1} max={3} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1" />
        </div>
        <button type="button" onClick={exportCanvas} className="btn btn-primary w-full text-xs">{t('statussocial.export')}</button>
      </div>
    </div>
  );
};
