/**
 * Playback volume for the player: how loud the preview is while you edit.
 * It does not change the clips or the exported video.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Icon } from '../ui/Icon';

const KEY = 'bee.previewVolume';

export function loadPreviewVolume(): { volume: number; muted: boolean } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && typeof v.volume === 'number') return { volume: Math.max(0, Math.min(1, v.volume)), muted: !!v.muted };
  } catch {
    /* storage blocked or bad value: use the default */
  }
  return { volume: 1, muted: false };
}

function savePreviewVolume(volume: number, muted: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ volume, muted }));
  } catch {
    /* storage blocked: the setting just isn't remembered */
  }
}

export function VolumeControl({ onChange }: { onChange: (level: number) => void }) {
  const [{ volume, muted }, setState] = useState(loadPreviewVolume);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({});
  // Keep the pop-up on screen: above the button, slid sideways if it would run off an edge.
  useLayoutEffect(() => {
    if (!open || !root.current) return;
    const place = () => {
      const b = root.current!.getBoundingClientRect();
      const w = Math.min(220, innerWidth - 16);
      const left = Math.max(8, Math.min(innerWidth - w - 8, b.right - w));
      setPos({ position: 'fixed', width: w, left, right: 'auto', bottom: innerHeight - b.top + 8 });
    };
    place();
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
    return () => {
      removeEventListener('resize', place);
      removeEventListener('scroll', place, true);
    };
  }, [open]);
  const level = muted ? 0 : volume;

  useEffect(() => {
    onChange(level);
    savePreviewVolume(volume, muted);
  }, [level, volume, muted, onChange]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pct = Math.round(level * 100);
  return (
    <div className="volume-control" ref={root}>
      <button
        className={`icon-btn ${muted ? 'on' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Playback volume ${pct}%`}
        title={`Playback volume: ${pct}% (only while editing; exports are not changed)`}
      >
        <Icon name={level === 0 ? 'volumeOff' : 'volume'} />
      </button>
      {open && (
        <div className="volume-pop" role="group" aria-label="Playback volume" style={pos}>
          <button
            className="icon-btn"
            onClick={() => setState((s) => ({ volume: s.volume || 1, muted: !s.muted && s.volume > 0 }))}
            aria-label={level === 0 ? 'Unmute playback' : 'Mute playback'}
            title={level === 0 ? 'Unmute' : 'Mute'}
          >
            <Icon name={level === 0 ? 'volumeOff' : 'volume'} size={16} />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={level}
            onChange={(e) => setState({ volume: Number(e.target.value), muted: false })}
            aria-label="Playback volume"
          />
          <span className="volume-pct">{pct}%</span>
        </div>
      )}
    </div>
  );
}
