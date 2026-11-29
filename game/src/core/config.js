// Rivetfall's tuning constants in one place: the simulation clock, gravity, the build grid and
// the limits every contract shares. Units are pixels, seconds and abstract mass units.

/** One simulation frame: the world always advances in fixed steps of this length. */
export const STEP = 1 / 60;
/** Sub-steps per frame: small steps keep stiff trusses and stacked blocks stable. */
export const SUBSTEPS = 20;
/** Downward acceleration in pixels per second squared. */
export const GRAVITY = 980;
/** Velocity kept per sub-step (the rest is lost to air and joint friction). */
export const DAMPING = 0.99999;
/** Build-grid spacing; joints snap to it, and to existing joints within SNAP_RADIUS. */
export const GRID = 20;
export const SNAP_RADIUS = 12;
/** A node below this line is out of the world and is removed. */
export const KILL_MARGIN = 600;
/** How a link's load is smoothed across frames before it is compared with its strength. */
export const LOAD_SMOOTHING = 0.25;
/** Contact search margin per frame, in pixels, beyond a node's radius. */
export const CONTACT_MARGIN = 6;
/** Cell size of the broad-phase hash. */
export const HASH_CELL = 64;
/** Where saved stars and designs live in localStorage. */
export const SAVE_KEY = 'rivetfall.save.v1';
