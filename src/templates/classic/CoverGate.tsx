"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./classic.module.css";
import bouquet from "./assets/bouquet.png";

type Props = {
  coupleName: string;
  title: string;
  guestName: string | null;
  coverImage: React.ReactNode;
  portraitImage: React.ReactNode;
  musicUrl: string;
  themeId: string;
  ornament: string;
  style: React.CSSProperties;
  startOpen?: boolean;
  children: React.ReactNode;
};

export function CoverGate({ coupleName, title, guestName, coverImage, portraitImage, musicUrl, themeId, ornament, style, startOpen = false, children }: Props) {
  const [opening, setOpening] = useState(startOpen);
  const [opened, setOpened] = useState(startOpen);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const coverRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (opened) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [opened]);

  useEffect(() => {
    if (opened) contentRef.current?.focus({ preventScroll: true });
  }, [opened]);

  useEffect(() => {
    if (!opening || !coverRef.current) return;
    const finish = () => setOpened(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    // Completion belongs to this animation, not bubbling transition events from the button.
    const animation = coverRef.current.animate(
      [{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }],
      { duration: 1500, easing: "linear", fill: "forwards" },
    );
    animation.onfinish = finish;
    return () => { animation.onfinish = null; animation.cancel(); };
  }, [opening]);

  async function playMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    await audio.play().then(() => setPlaying(true), () => setPlaying(false));
  }

  function toggleMute() {
    const audio = audioRef.current;
    if (!audio) return;
    const nextMuted = playing && !muted;
    audio.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted) void playMusic();
  }

  function open() {
    if (opening) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    setOpening(true);
    void playMusic();
  }

  return (
    <div className={styles.shell} data-template={themeId} data-ornament={ornament} style={style}>
      {!opened && (
        <section ref={coverRef} className={styles.coverOverlay} data-cover aria-labelledby="couple-name">
          <div className={styles.cover}>
            <div className={styles.coverBackground}>{coverImage}</div>
            <div className={styles.coverGlow} />
            <div className={styles.coverScrim} />
            <div className={styles.coverArtwork}>
              <div className={styles.coverPortrait}>{portraitImage}</div>
              <img className={styles.coverBouquet} src={bouquet.src} alt="" />
              <div className={styles.coverCopy}>
                <p className={styles.eyebrow}>{title}</p>
                <h1 id="couple-name">{coupleName}</h1>
                <p className={styles.recipientLabel}>Kepada Yth.</p>
                <p className={styles.recipient}>{guestName ?? "Tamu Undangan"}</p>
                <p className={styles.coverMessage}>Kami mengundang anda untuk hadir<br />di acara pernikahan kami</p>
                <button type="button" onClick={open} disabled={opening} className={styles.openButton}>Buka Undangan</button>
              </div>
            </div>
          </div>
        </section>
      )}
      <div ref={contentRef} tabIndex={-1} className={styles.content} hidden={!opening} inert={!opened} aria-label="Isi undangan">
        {children}
      </div>
      {musicUrl && (
        <>
          <audio ref={audioRef} src={musicUrl} loop preload="none"
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setPlaying(false)} />
          {opened && (
            <button type="button" onClick={toggleMute} aria-pressed={muted || !playing}
              aria-label={muted || !playing ? "Nyalakan musik" : "Bisukan musik"}
              title={muted || !playing ? "Nyalakan musik" : "Bisukan musik"} className={styles.musicButton}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                {muted || !playing ? <path d="m16 9 5 6m0-6-5 6" /> : <><path d="M15 8a6 6 0 0 1 0 8" /><path d="M18 5a10 10 0 0 1 0 14" /></>}
              </svg>
            </button>
          )}
        </>
      )}
    </div>
  );
}
