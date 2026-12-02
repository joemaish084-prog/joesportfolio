/**
 * Artwork for the hub sign-in screen. Pure CSS/SVG, no photos, so no client work or figures
 * are exposed before sign-in. It stays dark in either hub theme (it's a brand surface).
 */
export function LoginArt() {
  return (
    <aside className="hub-login-art" aria-hidden="true">
      <div className="hub-login-grid" />
      <div className="hub-login-orb hub-login-orb-a" />
      <div className="hub-login-orb hub-login-orb-b" />

      {/* Rings echo the circular brand mark. */}
      <svg className="hub-login-rings" viewBox="0 0 600 600" fill="none">
        <defs>
          <linearGradient id="hub-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff6a00" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ffa030" stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <circle cx="300" cy="300" r="120" stroke="url(#hub-ring)" strokeWidth="1.5" />
        <circle cx="300" cy="300" r="190" stroke="#ebebdf" strokeOpacity="0.12" />
        <circle cx="300" cy="300" r="260" stroke="#ebebdf" strokeOpacity="0.07" strokeDasharray="2 8" />
        <g className="hub-login-orbit">
          <circle cx="300" cy="110" r="5" fill="#ff7a00" />
          <circle cx="300" cy="110" r="14" fill="#ff7a00" fillOpacity="0.18" />
        </g>
      </svg>

      {/* Abstract dashboard cards: shapes only, no numbers. */}
      <div className="hub-login-float hub-login-float-a">
        <div className="hub-login-chip">
          <span className="hub-login-dot" />
          <span className="hub-login-bar" style={{ width: "46%" }} />
        </div>
        <svg viewBox="0 0 200 70" fill="none" className="mt-3 h-[70px] w-full">
          <defs>
            <linearGradient id="hub-spark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ff7a00" stopOpacity="0.35" />
              <stop offset="1" stopColor="#ff7a00" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 58 C25 52 35 36 60 40 S100 56 125 30 S170 12 200 8 V70 H0Z" fill="url(#hub-spark)" />
          <path
            d="M0 58 C25 52 35 36 60 40 S100 56 125 30 S170 12 200 8"
            stroke="#ff8a1f"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="hub-login-float hub-login-float-b">
        <div className="hub-login-chip">
          <span className="hub-login-dot hub-login-dot-soft" />
          <span className="hub-login-bar" style={{ width: "62%" }} />
        </div>
        <div className="mt-3 flex h-[54px] items-end gap-1.5">
          {[38, 62, 48, 80, 66, 100].map((h, i) => (
            <span key={i} className="hub-login-col" style={{ height: `${h}%`, opacity: 0.35 + i * 0.13 }} />
          ))}
        </div>
      </div>

      <div className="hub-login-float hub-login-float-c">
        <div className="flex items-center gap-2.5">
          <span className="hub-login-avatar" />
          <div className="flex-1 space-y-1.5">
            <span className="hub-login-bar block" style={{ width: "70%" }} />
            <span className="hub-login-bar hub-login-bar-dim block" style={{ width: "44%" }} />
          </div>
        </div>
      </div>

      <div className="hub-login-copy">
        <p className="hub-login-kicker">JM Marketing · Client Hub</p>
        <h2 className="hub-login-headline">
          Every lead, client and campaign,
          <br />
          <span className="hub-login-headline-accent">in one place.</span>
        </h2>
      </div>
    </aside>
  );
}
