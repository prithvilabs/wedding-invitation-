import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useMusic } from '../../context/MusicContext';

export default function MusicPlayer() {
  const { isPlaying, isMuted, playBlocked, toggleMusic } = useMusic();

  const isAudible = isPlaying && !isMuted;
  // The browser blocked autoplay: invite one tap (a user gesture) to start the music
  const needsTap = playBlocked && !isAudible;

  // Phones: step aside while the RSVP card is on screen or a field has the keyboard,
  // so the button never covers a form field (the CSS only applies this on small screens)
  const [rsvpInView, setRsvpInView] = useState(false);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    let observer;
    let tries = 0;
    let timer;
    const watch = () => {
      const card = document.querySelector('.rsvp-editorial-card');
      if (!card) {
        if (tries++ < 20) timer = setTimeout(watch, 500);
        return;
      }
      observer = new IntersectionObserver(([entry]) => setRsvpInView(entry.isIntersecting), { threshold: 0.05 });
      observer.observe(card);
    };
    watch();

    const isField = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    const onFocusIn = (e) => setTyping(isField(e.target));
    const onFocusOut = () => setTyping(false);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  const tucked = rsvpInView || typing;

  const label = isAudible ? 'Pause wedding music' : needsTap ? 'Tap to play wedding music' : 'Resume wedding music';

  return (
    <aside className={`floating-music-dock${tucked ? ' is-tucked' : ''}`} aria-label="Music Control">
      {needsTap && (
        <span className="music-tap-hint" aria-hidden="true">
          Tap for music
        </span>
      )}
      <button
        type="button"
        className={`floating-music-icon-btn ${isAudible ? 'is-playing' : 'is-paused'}${needsTap ? ' needs-tap' : ''}`}
        id="floatingMusicBtn"
        onClick={toggleMusic}
        aria-label={label}
        aria-pressed={isAudible}
      >
        {isAudible ? (
          <Volume2 size={22} strokeWidth={2} className="music-svg-icon" />
        ) : (
          <VolumeX size={22} strokeWidth={2} className="music-svg-icon" />
        )}
      </button>
    </aside>
  );
}
