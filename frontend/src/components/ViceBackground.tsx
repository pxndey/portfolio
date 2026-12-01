import './ViceBackground.css'

// Outermost contour of the GTA VI wordmark (V and I) from the public-domain
// vector on Wikimedia Commons. Drawn as a stroke instead of a fill.
const VI_PATH =
  'm-228.435 187.124 54.2102 112.169 54.2102-112.169h-39.7832l-14.427 31.5106-14.4269-31.5106zm112.553 0v115.026h39.3576v-115.026z'

/**
 * Light-mode background: the real GTA VI outline with the same moving comet
 * trail as the F1 track background. A faint static outline keeps the logo
 * readable; the animated copies provide the trace.
 */
export default function ViceBackground() {
  return (
    <div className="vice-background" aria-hidden="true">
      <svg viewBox="-2 -2 255.354 198.956" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient
            id="vice-vi-gradient"
            x1="0"
            y1="0"
            x2="251.354"
            y2="194.956"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#F47BB5" />
            <stop offset="0.55" stopColor="#FF8054" />
            <stop offset="1" stopColor="#A855C7" />
          </linearGradient>
          <path id="vice-vi-shape" d={VI_PATH} pathLength={1} />
        </defs>
        <g transform="translate(235.448 -182.724)">
          <g transform="matrix(1.53899 0 0 1.53899 126.905 -98.4874)">
            <use href="#vice-vi-shape" className="vi-static" />
            <use href="#vice-vi-shape" className="vi-tail" />
            <use href="#vice-vi-shape" className="vi-mid" />
            <use href="#vice-vi-shape" className="vi-head" />
          </g>
        </g>
      </svg>
    </div>
  )
}
