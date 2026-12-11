import { useEffect, useRef } from 'react';
import type { AnimationInfo } from '../../../shared/types';
import { getCatAPI } from '../../pet/browser-fallback';

/**
 * Live animation preview: steps through the frames of a sprite strip on a
 * plain canvas — the very same strips the desktop pet plays.
 */
export function CatPreview(props: {
  animation: AnimationInfo | null;
  height?: number;
}): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const anim = props.animation;
    if (!canvas || !anim) return;

    let raf = 0;
    let frame = 0;
    let last = performance.now();
    const ctx = canvas.getContext('2d')!;
    const img = new Image();
    img.src = getCatAPI().getAssetUrl(`cat/${anim.file}`);

    const draw = (now: number) => {
      const interval = 1000 / anim.fps;
      if (now - last >= interval) {
        last = now;
        frame = (frame + 1) % anim.frames;
      }
      const h = props.height ?? 220;
      const scale = h / anim.frameHeight;
      canvas.width = anim.frameWidth * scale;
      canvas.height = h;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(
          img,
          frame * anim.frameWidth,
          0,
          anim.frameWidth,
          anim.frameHeight,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [props.animation, props.height]);

  return (
    <div className="flex items-end justify-center min-h-[220px]">
      <canvas ref={canvasRef} className="drop-shadow-sm" />
    </div>
  );
}
