import React, { useState, useRef, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Send, ArrowUpRight, ArrowLeft, ArrowRight, Check, X, Loader2, RotateCcw, Minus, Plus } from 'lucide-react';
import AnimatedSection from '../animations/AnimatedSection';
import petalSoft from '../../assets/petal_2.png';
import petalDeep from '../../assets/petal_4.png';
import './rsvp.css';
import weddingLogo from '../assets/wedding-logo.webp';

// Google Apps Script Web App Endpoint for RSVP Submissions
const RSVP_ENDPOINT =
  import.meta.env.VITE_RSVP_ENDPOINT ||
  'https://script.google.com/macros/s/AKfycbx5hPIj0eewQZP5Spt3qPqYarJjFTaJIeEj6HasY6tKqgDC9cbdEaK4wwjDY6sOYZ9v/exec';

const WhatsAppIcon = ({ size = 16, className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}
    aria-hidden="true"
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

/**
 * Validates and normalizes Indian and international phone numbers
 */
const validateAndNormalizePhone = (rawPhone) => {
  if (!rawPhone) return { isValid: false, normalized: '' };
  const cleaned = rawPhone.replace(/[\s\-\(\)\.]/g, '');

  // Matches 10-digit Indian mobile numbers (with optional +91, 91, or 0 prefix)
  const indianMatch = cleaned.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  if (indianMatch) {
    return {
      isValid: true,
      normalized: indianMatch[1] // Clean 10-digit format (e.g., 9876543210)
    };
  }

  // Gracefully accept standard international numbers (+ followed by 8 to 15 digits)
  if (/^\+?\d{8,15}$/.test(cleaned)) {
    return {
      isValid: true,
      normalized: cleaned
    };
  }

  return { isValid: false, normalized: '' };
};

/*
 * RSVP in at most two pages, designed for phones first.
 *   Page 1: "Will you be joining us?" and the guest's name.
 *           Guests who can't come send their reply from here (an optional note is one tap away).
 *   Page 2: only for guests who are coming: how many (including them), which
 *           celebrations, an optional phone number and an optional message.
 * The Google Sheet columns and values are the same as before; the Blessing
 * column (I) is no longer asked and is sent blank.
 */

/** The three celebrations from the wedding schedule (same wording the sheet already uses) */
const EVENT_OPTIONS = [
  'Pre-Wedding Reception — 27 Jan',
  'Wedding Ceremony — 28 Jan',
  'Post-Wedding Reception — 7 Feb'
];
const MAX_GUESTS = 25;
const ACCEPT = 'Joyfully Accept';
const DECLINE = 'Regretfully Decline';

/** Venue direction links (same destinations as before), each with the celebrations held there */
const VENUES = [
  { name: 'Shri Umadri Mahal', city: 'Chennai', when: '27 & 28 Jan', url: 'https://maps.google.com/?q=Shri+Umadri+Mahal+Chennai' },
  { name: 'Anand Grand Palace', city: 'Hosur', when: '7 Feb', url: 'https://maps.google.com/?q=Anand+Grand+Palace+Hosur+Tamil+Nadu' }
];

/** WhatsApp number for guests who prefer to reply there */
const WHATSAPP_NUMBER = '919025228713';

/** The WhatsApp message follows the guest's answer and carries their name */
const whatsappHref = ({ attending, name, guests }) => {
  const who = name ? `, this is ${name}` : '';
  let text = `Hi Prithvi & Harshini${who}. About your wedding RSVP:`;
  if (attending === DECLINE) {
    text = `Hi Prithvi & Harshini${who}. Sadly I won't be able to make it to your wedding, but sending you both all my love and blessings!`;
  } else if (attending === ACCEPT) {
    const party = guests > 1 ? ` (${guests} of us)` : '';
    text = `Hi Prithvi & Harshini${who}. We joyfully confirm our presence for your wedding celebrations${party}!`;
  }
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
};

/** A gilded map pin with a small lotus inside: the venue buttons' icon */
function VenuePinIcon() {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg className="rsvp-venue-pin-svg" viewBox="0 0 24 30" width="20" height="25" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`vpGold${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f7e2a6" />
          <stop offset="48%" stopColor="#d2a74e" />
          <stop offset="100%" stopColor="#9a6b1f" />
        </linearGradient>
        <radialGradient id={`vpIvory${uid}`} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fffdf7" />
          <stop offset="100%" stopColor="#f6e6c8" />
        </radialGradient>
      </defs>
      <ellipse cx="12" cy="28.2" rx="4.2" ry="1.1" fill="rgba(80,30,20,0.22)" />
      <path
        d="M12 1.2C6.6 1.2 2.6 5.3 2.6 10.5c0 6.4 7.4 13.9 8.7 15.2a1 1 0 0 0 1.4 0c1.3-1.3 8.7-8.8 8.7-15.2 0-5.2-4-9.3-9.4-9.3Z"
        fill={`url(#vpGold${uid})`}
        stroke="#8a5d17"
        strokeWidth="0.6"
      />
      <path d="M6 6.2c1.3-1.9 3.4-3 6-3" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx="12" cy="10.4" r="5.4" fill={`url(#vpIvory${uid})`} stroke="rgba(138,93,23,0.55)" strokeWidth="0.5" />
      {/* lotus */}
      <path d="M12 6.9c1.1 1.1 1.5 2.5 0 4.6-1.5-2.1-1.1-3.5 0-4.6Z" fill="#7a1c2c" />
      <path d="M8.6 9.4c1.5-.1 2.6.6 3.1 2.3-1.9.3-2.8-.6-3.1-2.3Z" fill="#a8324a" />
      <path d="M15.4 9.4c-1.5-.1-2.6.6-3.1 2.3 1.9.3 2.8-.6 3.1-2.3Z" fill="#a8324a" />
      <path d="M8.7 12.6h6.6" stroke="#c9a24a" strokeWidth="0.8" strokeLinecap="round" />
    </svg>
  );
}

const ASSET_BASE = import.meta.env.BASE_URL;
const EASE_SOFT = [0.22, 1, 0.36, 1];

/** Hanging lantern for the ambient background (its glow flickers softly) */
function AmbientLantern({ className }) {
  return (
    <svg className={className} viewBox="0 0 60 200" aria-hidden="true">
      <path d="M30 0 L30 128" stroke="rgba(164,117,36,0.55)" strokeWidth="1.2" />
      <circle className="rsvp-amb-flame-glow" cx="30" cy="156" r="30" fill="url(#rsvpLanternGlow)" />
      <defs>
        <radialGradient id="rsvpLanternGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,222,150,0.9)" />
          <stop offset="100%" stopColor="rgba(255,222,150,0)" />
        </radialGradient>
      </defs>
      <path d="M22 128 L38 128 L35 136 L25 136 Z" fill="#c9a24a" />
      <path d="M21 136 L39 136 C42 150 42 164 39 176 L21 176 C18 164 18 150 21 136 Z" fill="rgba(255,236,190,0.92)" stroke="#a47524" strokeWidth="1.2" />
      <path d="M30 136 L30 176 M24 136 C22 150 22 164 24 176 M36 136 C38 150 38 164 36 176" stroke="rgba(164,117,36,0.45)" strokeWidth="0.8" fill="none" />
      <path className="rsvp-amb-flame" d="M30 166 C26 160 28 154 30 150 C32 154 34 160 30 166 Z" fill="#f4a340" />
      <path d="M23 176 L37 176 L33 184 L27 184 Z" fill="#c9a24a" />
    </svg>
  );
}

/** Ambient background: soft light, restrained bokeh, lanterns and a few drifting petals */
function RsvpAmbience({ targetRef, reduceMotion }) {
  const { scrollYProgress } = useScroll({ target: targetRef, offset: ['start end', 'end start'] });
  const yFar = useTransform(scrollYProgress, [0, 1], [36, -36]);
  const yNear = useTransform(scrollYProgress, [0, 1], [80, -80]);
  return (
    <div className="rsvp-ambience" aria-hidden="true">
      <div className="rsvp-amb-light" />
      <motion.div className="rsvp-amb-layer" style={reduceMotion ? undefined : { y: yFar }}>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={`rsvp-amb-bokeh rsvp-amb-bokeh--${i}`} />
        ))}
      </motion.div>
      <motion.div className="rsvp-amb-layer" style={reduceMotion ? undefined : { y: yNear }}>
        <AmbientLantern className="rsvp-amb-lantern rsvp-amb-lantern--left" />
        <AmbientLantern className="rsvp-amb-lantern rsvp-amb-lantern--right" />
      </motion.div>
      <div className="rsvp-amb-petals">
        {Array.from({ length: 5 }, (_, i) => (
          <img key={i} src={i % 2 ? petalDeep : petalSoft} alt="" className={`rsvp-amb-petal rsvp-amb-petal--${i}`} />
        ))}
      </div>
    </div>
  );
}

const INITIAL_FORM = {
  // Stored as 'Joyfully Accept' / 'Regretfully Decline' so the sheet's Attendance column stays consistent
  attending: '',
  fullName: '',
  // Includes the guest themself
  guestCount: 1,
  // All three start ticked: most guests come to all, the rest untick
  events: [...EVENT_OPTIONS],
  phoneNumber: '',
  wishesMessage: ''
};

export default function RSVP() {
  const reduceMotion = useReducedMotion();
  const [page, setPage] = useState(1);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [showDeclineNote, setShowDeclineNote] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false); // blocks a second tap before React re-renders
  const [isSuccess, setIsSuccess] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);
  const [error, setError] = useState(null); // { message, field }

  const shellRef = useRef(null);
  const focusRef = useRef(null);
  const hasNavigatedRef = useRef(false);

  const isAttending = formData.attending === ACCEPT;
  const isDeclining = formData.attending === DECLINE;

  // After a page change or sending, move focus to the new heading and bring it
  // into view on phones (clear of the fixed header)
  useEffect(() => {
    if (!hasNavigatedRef.current) return;
    const el = focusRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const top = el.getBoundingClientRect().top;
    if (top < 84 || top > window.innerHeight * 0.5) {
      window.scrollBy({ top: top - 96, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }, [page, isSuccess, reduceMotion]);

  const update = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const chooseAttendance = (value) => update('attending', value);

  const stepGuests = (delta) =>
    update('guestCount', Math.min(MAX_GUESTS, Math.max(1, (Number(formData.guestCount) || 1) + delta)));

  const toggleEvent = (eventName) =>
    update(
      'events',
      formData.events.includes(eventName)
        ? formData.events.filter((x) => x !== eventName)
        : EVENT_OPTIONS.filter((x) => x === eventName || formData.events.includes(x)) // keep schedule order
    );

  const validatePage1 = () => {
    if (!formData.attending) return { message: 'Please let us know if you can join us.', field: 'attending' };
    if (formData.fullName.trim().length < 2) return { message: 'Please enter your full name.', field: 'fullName' };
    return null;
  };

  const validatePage2 = () => {
    const guests = Number(formData.guestCount);
    if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) {
      return { message: `Please choose how many of you are coming (1 to ${MAX_GUESTS}).`, field: 'guestCount' };
    }
    if (formData.events.length === 0) return { message: 'Please choose at least one celebration.', field: 'events' };
    if (formData.phoneNumber.trim() && !validateAndNormalizePhone(formData.phoneNumber).isValid) {
      return { message: 'Please enter a valid mobile number (e.g. 9876543210 or +91 9876543210), or leave it blank.', field: 'phoneNumber' };
    }
    return null;
  };

  const goToPage = (n) => {
    hasNavigatedRef.current = true;
    setError(null);
    setPage(n);
  };

  const send = async () => {
    if (submittingRef.current) return; // no duplicate submissions
    const trimmedName = formData.fullName.trim();
    const guests = isAttending ? Number(formData.guestCount) : 0;
    const phone = isAttending && formData.phoneNumber.trim() ? validateAndNormalizePhone(formData.phoneNumber).normalized : '';
    const eventsText = !isAttending
      ? 'Not Attending'
      : formData.events.length === EVENT_OPTIONS.length
        ? 'All Events'
        : formData.events.join(', ');

    // Same fields and values the Google Sheet script already reads
    const payload = {
      fullName: trimmedName,
      mobile: phone,
      mobileNumber: phone,
      attendance: formData.attending,
      guests: String(guests),
      guestCount: guests,
      events: eventsText,
      wishes: formData.wishesMessage.trim(),
      source: 'Wedding Website',
      blessing: '' // column I is kept in the sheet but no longer asked
    };

    submittingRef.current = true;
    setIsSubmitting(true);
    setError(null);

    const succeed = () => {
      hasNavigatedRef.current = true;
      setSubmittedData(payload);
      setIsSuccess(true);
    };
    const fail = (message) =>
      setError({ message: message || 'Something went wrong while sending your RSVP. Please try again, or reply on WhatsApp.' });

    try {
      if (!RSVP_ENDPOINT || RSVP_ENDPOINT.includes('YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL')) {
        // Local preview without a sheet: simulate success
        await new Promise((r) => setTimeout(r, 600));
        succeed();
        return;
      }

      let response;
      try {
        // text/plain avoids a CORS preflight that Google Apps Script can't answer
        response = await fetch(RSVP_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
      } catch (networkErr) {
        // Only when the request itself failed: retry once in no-cors mode (reply can't be read)
        console.warn('RSVP request failed, retrying in no-cors mode:', networkErr);
        await fetch(RSVP_ENDPOINT, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        succeed();
        return;
      }

      let json = null;
      try {
        json = await response.json();
      } catch {
        // An unreadable reply after the redirect still means the script ran
      }
      // The sheet answered but said no (busy, or a field it rejected): show it, never resend
      if ((json && json.success === false) || (!json && !response.ok)) {
        fail(json?.message);
        return;
      }
      succeed();
    } catch (err) {
      console.error('RSVP submission failed:', err);
      fail();
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const onSubmitPage1 = (e) => {
    e.preventDefault();
    const problem = validatePage1();
    if (problem) return setError(problem);
    if (isDeclining) return send(); // guests who can't come are done here
    goToPage(2);
  };

  const onSubmitPage2 = (e) => {
    e.preventDefault();
    const problem = validatePage1() || validatePage2();
    if (problem) {
      if (problem.field === 'attending' || problem.field === 'fullName') goToPage(1);
      setError(problem);
      return;
    }
    send();
  };

  const startOver = () => {
    setIsSuccess(false);
    setSubmittedData(null);
    setShowDeclineNote(false);
    setFormData(INITIAL_FORM);
    goToPage(1);
  };

  const errorId = 'rsvpError';
  const invalid = (field) => (error?.field === field ? { 'aria-invalid': true, 'aria-describedby': errorId } : {});
  const errorBox = error && (
    <p id={errorId} className="rsvp2-error" role="alert">
      {error.message}
    </p>
  );

  const pageMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : {
        initial: { opacity: 0, x: 16 },
        animate: { opacity: 1, x: 0, transition: { duration: 0.28, ease: EASE_SOFT } },
        exit: { opacity: 0, x: -16, transition: { duration: 0.16, ease: 'easeIn' } }
      };

  const waLink = (data) =>
    whatsappHref({ attending: data.attending ?? data.attendance, name: (data.fullName || '').trim(), guests: Number(data.guestCount) || 0 });

  const guests = Number(formData.guestCount) || 1;

  return (
    <AnimatedSection className="section-block rsvp-section rsvp-lux" id="rsvp">
      <RsvpAmbience targetRef={shellRef} reduceMotion={reduceMotion} />
      <div className="section-container rsvp-compact-shell rsvp2-shell" ref={shellRef}>
        <div className="rsvp-editorial-card rsvp2-card">
          <span className="rsvp-card-frame" aria-hidden="true" />
          {['tl', 'tr', 'bl', 'br'].map((corner) => (
            <img
              key={corner}
              src={`${ASSET_BASE}assets/card-corner-floral.png`}
              alt=""
              aria-hidden="true"
              className={`rsvp-corner rsvp-corner--${corner}`}
            />
          ))}

          <header className="rsvp2-header">
            <img src={weddingLogo} alt="Prithvi Raj & Harshini wedding monogram" className="rsvp2-logo" width="64" height="64" />
            <h2 className="rsvp2-title">We&apos;d Love to Have You!</h2>
            <p className="rsvp2-lead">
              Your presence would make our celebrations complete. Kindly reply by <strong>15th January 2027</strong>.
            </p>
          </header>

          {!isSuccess ? (
            <AnimatePresence mode="wait" initial={false}>
              {page === 1 ? (
                <motion.form key="page1" className="rsvp2-form" onSubmit={onSubmitPage1} noValidate {...pageMotion}>
                  <p className="rsvp2-step" ref={focusRef} tabIndex={-1}>
                    {isDeclining ? 'Just one step' : 'Step 1 of 2'}
                  </p>

                  <fieldset className="rsvp2-fieldset" {...invalid('attending')}>
                    <legend className="rsvp2-question">Will you be joining us?</legend>
                    <div className="rsvp2-choices">
                      <button
                        type="button"
                        className={`rsvp2-choice${isAttending ? ' is-selected' : ''}`}
                        aria-pressed={isAttending}
                        onClick={() => chooseAttendance(ACCEPT)}
                      >
                        <span className="rsvp2-choice-mark" aria-hidden="true"><Check size={14} strokeWidth={2.6} /></span>
                        <span>Yes, I&apos;ll be there!</span>
                      </button>
                      <button
                        type="button"
                        className={`rsvp2-choice rsvp2-choice--no${isDeclining ? ' is-selected' : ''}`}
                        aria-pressed={isDeclining}
                        onClick={() => chooseAttendance(DECLINE)}
                      >
                        <span className="rsvp2-choice-mark" aria-hidden="true"><X size={14} strokeWidth={2.6} /></span>
                        <span>Sorry, I&apos;ll miss it.</span>
                      </button>
                    </div>
                  </fieldset>

                  <div className="rsvp2-field">
                    <label htmlFor="fullName" className="rsvp2-label">Full name</label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      className="rsvp2-input"
                      placeholder="Your full name"
                      value={formData.fullName}
                      onChange={(e) => update('fullName', e.target.value)}
                      autoComplete="name"
                      autoCapitalize="words"
                      enterKeyHint={isDeclining ? 'send' : 'next'}
                      disabled={isSubmitting}
                      {...invalid('fullName')}
                    />
                  </div>

                  {isDeclining && (
                    <div className="rsvp2-field">
                      {showDeclineNote ? (
                        <>
                          <label htmlFor="wishesMessage" className="rsvp2-label">
                            A note for the couple <span className="rsvp2-optional">(optional)</span>
                          </label>
                          <textarea
                            id="wishesMessage"
                            name="wishesMessage"
                            className="rsvp2-input rsvp2-textarea"
                            rows="3"
                            placeholder="A wish, a blessing, or anything you'd like to tell us."
                            value={formData.wishesMessage}
                            onChange={(e) => update('wishesMessage', e.target.value)}
                            disabled={isSubmitting}
                          />
                        </>
                      ) : (
                        <button type="button" className="rsvp2-link" onClick={() => setShowDeclineNote(true)}>
                          + Add a note for the couple (optional)
                        </button>
                      )}
                    </div>
                  )}

                  {errorBox}

                  <div className="rsvp2-actions">
                    <button type="submit" className="rsvp2-btn rsvp2-btn--primary" disabled={isSubmitting} aria-busy={isSubmitting}>
                      {isDeclining ? (
                        isSubmitting ? (
                          <><Loader2 size={16} className="btn-spinner-icon" aria-hidden="true" /><span>Sending…</span></>
                        ) : (
                          <><Send size={15} strokeWidth={2} aria-hidden="true" /><span>Send response</span></>
                        )
                      ) : (
                        <><span>Continue</span><ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" /></>
                      )}
                    </button>
                    {isDeclining && (
                      <a className="rsvp2-btn rsvp2-btn--whatsapp" href={waLink(formData)} target="_blank" rel="noreferrer">
                        <WhatsAppIcon size={17} />
                        <span>Reply on WhatsApp</span>
                      </a>
                    )}
                  </div>
                </motion.form>
              ) : (
                <motion.form key="page2" className="rsvp2-form" onSubmit={onSubmitPage2} noValidate {...pageMotion}>
                  <p className="rsvp2-step" ref={focusRef} tabIndex={-1}>Step 2 of 2</p>

                  <div className="rsvp2-field">
                    <p className="rsvp2-label" id="guestCountLabel">How many guests, including you?</p>
                    <div className="rsvp2-stepper" role="group" aria-labelledby="guestCountLabel">
                      <button
                        type="button"
                        className="rsvp2-stepper-btn"
                        onClick={() => stepGuests(-1)}
                        disabled={isSubmitting || guests <= 1}
                        aria-label="One fewer guest"
                      >
                        <Minus size={18} strokeWidth={2.2} aria-hidden="true" />
                      </button>
                      <output className="rsvp2-stepper-value" aria-live="polite" {...invalid('guestCount')}>
                        <strong>{guests}</strong> {guests === 1 ? 'guest' : 'guests'}
                      </output>
                      <button
                        type="button"
                        className="rsvp2-stepper-btn"
                        onClick={() => stepGuests(1)}
                        disabled={isSubmitting || guests >= MAX_GUESTS}
                        aria-label="One more guest"
                      >
                        <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <fieldset className="rsvp2-field rsvp2-fieldset" {...invalid('events')}>
                    <legend className="rsvp2-label">Which celebrations will you attend?</legend>
                    <div className="rsvp2-events">
                      {EVENT_OPTIONS.map((eventName) => {
                        const checked = formData.events.includes(eventName);
                        const [title, date] = eventName.split(' — ');
                        return (
                          <button
                            key={eventName}
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            className={`rsvp2-event${checked ? ' is-checked' : ''}`}
                            onClick={() => toggleEvent(eventName)}
                            disabled={isSubmitting}
                          >
                            <span className="rsvp2-event-box" aria-hidden="true">{checked && <Check size={13} strokeWidth={3} />}</span>
                            <span className="rsvp2-event-title">{title}</span>
                            <span className="rsvp2-event-date">{date}</span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="rsvp2-field">
                    <label htmlFor="phoneNumber" className="rsvp2-label">
                      Phone number <span className="rsvp2-optional">(optional)</span>
                    </label>
                    <input
                      id="phoneNumber"
                      name="phoneNumber"
                      type="tel"
                      className="rsvp2-input"
                      placeholder="So we can reach you on the day"
                      value={formData.phoneNumber}
                      onChange={(e) => update('phoneNumber', e.target.value)}
                      autoComplete="tel"
                      inputMode="tel"
                      enterKeyHint="next"
                      disabled={isSubmitting}
                      {...invalid('phoneNumber')}
                    />
                  </div>

                  <div className="rsvp2-field">
                    <label htmlFor="wishesMessage" className="rsvp2-label">
                      Message <span className="rsvp2-optional">(optional)</span>
                    </label>
                    <textarea
                      id="wishesMessage"
                      name="wishesMessage"
                      className="rsvp2-input rsvp2-textarea"
                      rows="3"
                      placeholder="A wish, a blessing, or anything you'd like to tell us."
                      value={formData.wishesMessage}
                      onChange={(e) => update('wishesMessage', e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>

                  {errorBox}

                  <div className="rsvp2-actions">
                    <button type="submit" className="rsvp2-btn rsvp2-btn--primary" disabled={isSubmitting} aria-busy={isSubmitting}>
                      {isSubmitting ? (
                        <><Loader2 size={16} className="btn-spinner-icon" aria-hidden="true" /><span>Sending…</span></>
                      ) : (
                        <><Send size={15} strokeWidth={2} aria-hidden="true" /><span>Send RSVP</span></>
                      )}
                    </button>
                    <a className="rsvp2-btn rsvp2-btn--whatsapp" href={waLink(formData)} target="_blank" rel="noreferrer">
                      <WhatsAppIcon size={17} />
                      <span>WhatsApp RSVP</span>
                    </a>
                    <button type="button" className="rsvp2-btn rsvp2-btn--ghost" onClick={() => goToPage(1)} disabled={isSubmitting}>
                      <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
                      <span>Back</span>
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          ) : (
            <motion.div className="rsvp2-success" role="status" {...pageMotion}>
              <span className="rsvp2-success-mark" aria-hidden="true"><Check size={26} strokeWidth={2.6} /></span>
              <h3 className="rsvp2-success-title" ref={focusRef} tabIndex={-1}>
                Thank you! Your response has been received.
              </h3>
              <p className="rsvp2-success-text">
                {submittedData?.attendance === ACCEPT
                  ? `Dear ${submittedData?.fullName}, we can't wait to celebrate with you.`
                  : `Dear ${submittedData?.fullName}, we'll miss you, and thank you for letting us know.`}
              </p>
              {submittedData?.attendance === ACCEPT && (
                <ul className="rsvp2-summary">
                  <li>{submittedData.guestCount} {submittedData.guestCount === 1 ? 'guest' : 'guests'}</li>
                  {(submittedData.events === 'All Events' ? EVENT_OPTIONS : submittedData.events.split(', ')).map((ev) => (
                    <li key={ev}>{ev}</li>
                  ))}
                </ul>
              )}
              <div className="rsvp2-actions">
                <a className="rsvp2-btn rsvp2-btn--whatsapp" href={waLink(submittedData || {})} target="_blank" rel="noreferrer">
                  <WhatsAppIcon size={17} />
                  <span>Also tell us on WhatsApp</span>
                </a>
                <button type="button" className="rsvp2-btn rsvp2-btn--ghost" onClick={startOver}>
                  <RotateCcw size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>Send another response</span>
                </button>
              </div>
            </motion.div>
          )}

          <nav className="rsvp2-venues" aria-label="Venue directions">
            <p className="rsvp2-venues-title">Venue directions</p>
            <div className="rsvp2-venue-list">
              {VENUES.map((venue) => (
                <a
                  key={venue.url}
                  href={venue.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rsvp2-venue"
                  aria-label={`${venue.name}, ${venue.city} (${venue.when}): open directions in Google Maps`}
                >
                  <span className="rsvp-venue-pin" aria-hidden="true"><VenuePinIcon /></span>
                  <span className="rsvp2-venue-text">
                    <span className="rsvp2-venue-name">{venue.name}</span>
                    <span className="rsvp2-venue-meta">{venue.city} · <span className="rsvp2-nowrap">{venue.when}</span></span>
                  </span>
                  <ArrowUpRight size={14} strokeWidth={1.8} className="rsvp2-venue-arrow" aria-hidden="true" />
                </a>
              ))}
            </div>
          </nav>
        </div>
      </div>
    </AnimatedSection>
  );
}
