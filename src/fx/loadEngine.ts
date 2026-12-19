// The single place the heavy FX engine is imported. Hosted builds keep this lazy (separate chunk);
// the portable single-file build swaps in a static import (see vite.config.js) because a lazy chunk cannot exist there.
export const loadEngine=()=>import('./engine')
