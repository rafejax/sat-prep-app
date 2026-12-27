"use client";

import { useState, useEffect, useRef } from "react";
import { useBackgroundMusic } from "@/hooks/useAudio";

export default function AudioControls() {
  const [muted, setMuted] = useState(false);
  const [started, setStarted] = useState(false);
  const music = useBackgroundMusic();
  const musicRef = useRef(music);
  musicRef.current = music;

  // Start music on first user interaction if not already started
  useEffect(() => {
    const start = () => {
      if (!started) {
        musicRef.current.start();
        setStarted(true);
      }
      window.removeEventListener("click", start);
      window.removeEventListener("keydown", start);
    };
    window.addEventListener("click", start, { once: true });
    window.addEventListener("keydown", start, { once: true });
    return () => {
      window.removeEventListener("click", start);
      window.removeEventListener("keydown", start);
    };
  }, [started]);

  function toggle() {
    const next = !muted;
    setMuted(next);
    musicRef.current.setMuted(next);
    if (!started) {
      musicRef.current.start();
      setStarted(true);
    }
  }

  return (
    <button onClick={toggle} title={muted ? "Unmute music" : "Mute music"} aria-label={muted ? "Unmute music" : "Mute music"} className="s-sound">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9v6h4l5 4V5L7 9z" />
        {muted ? (
          <path d="m15 9 6 6m0-6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M14 8v8a4.5 4.5 0 0 0 0-8z" />
        )}
      </svg>
    </button>
  );
}
