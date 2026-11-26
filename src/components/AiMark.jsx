// Figma "AI" glyphs: a four-point star with a small star (hero tile), and the text mark "Ai" with a spark (Reports).
export function AiStars({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M10 7C10.7 11 12.2 12.6 16.2 13.5C12.2 14.4 10.7 16 10 20C9.3 16 7.8 14.4 3.8 13.5C7.8 12.6 9.3 11 10 7Z" />
      <path d="M18.2 2.8C18.5 4.4 19.1 5 20.7 5.3C19.1 5.6 18.5 6.2 18.2 7.8C17.9 6.2 17.3 5.6 15.7 5.3C17.3 5 17.9 4.4 18.2 2.8Z" />
    </svg>
  );
}
export function AiText() {
  return (
    <span className="ai-text-mark" aria-hidden="true">Ai<svg width="9" height="9" viewBox="0 0 10 10"><path d="M5 0C5.3 3 6.3 4 9.5 5C6.3 6 5.3 7 5 10C4.7 7 3.7 6 0.5 5C3.7 4 4.7 3 5 0Z" fill="currentColor" /></svg></span>
  );
}
