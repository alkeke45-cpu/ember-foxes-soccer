// Ember Foxes FC — configuration: pitch, teams, match length and tuning.
// One clear job: every number the rest of the game shares lives here, so a
// balance change is one edit in one place and nothing else moves.
var CFG = (function () {
  var W = 1280;
  var H = 720;
  // The pitch sits between the two stands. Goals stand on the left/right ends.
  var PITCH = { x: 80, y: 96, w: 1120, h: 528 };
  var GOAL_MOUTH = 150; // goal mouth height, centred on the pitch middle
  var GOAL_DEPTH = 26; // how far the net pocket sticks out past the line
  var HALF_SECONDS = 60; // two 60-second halves: a full match lasts 2:00
  var TEAMS = {
    foxes: {
      key: 'foxes',
      name: 'EMBER FOXES',
      short: 'FOX',
      shirt: '#ff7a1a',
      trim: '#fff3e0',
      shorts: '#7a2d00',
      skin: ['#f2c89b', '#c98d5f', '#8a5a34', '#f7d7a8', '#5b3a22'],
    },
    sharks: {
      key: 'sharks',
      name: 'TIDE SHARKS',
      short: 'SHK',
      shirt: '#0ea5b7',
      trim: '#e0fbff',
      shorts: '#083344',
      skin: ['#f2c89b', '#c98d5f', '#8a5a34', '#f7d7a8', '#5b3a22'],
    },
  };
  // Formation spots, as fractions of the pitch (x: 0 = own goal, 1 = enemy goal).
  // Five a side: goalkeeper, two defenders, two forwards.
  var SPOTS = [
    { x: 0.06, y: 0.5, role: 'gk' },
    { x: 0.3, y: 0.28, role: 'df' },
    { x: 0.3, y: 0.72, role: 'df' },
    { x: 0.58, y: 0.3, role: 'fw' },
    { x: 0.58, y: 0.7, role: 'fw' },
  ];
  return {
    W: W,
    H: H,
    PITCH: PITCH,
    GOAL_MOUTH: GOAL_MOUTH,
    GOAL_DEPTH: GOAL_DEPTH,
    HALF_SECONDS: HALF_SECONDS,
    MATCH_SECONDS: HALF_SECONDS * 2,
    TEAMS: TEAMS,
    SPOTS: SPOTS,
    PLAYER_R: 13,
    BALL_R: 9,
    WALK_SPEED: 205, // pixels per second at full stamina
    SPRINT_SPEED: 295,
    TIRED_SPEED: 150, // below 25 stamina a player cannot reach walk speed
    SPRINT_DRAIN: 24, // stamina per second while sprinting
    STAMINA_REGEN: 11, // stamina per second while not sprinting
    DRIBBLE_SPEED: 0.82, // ball carrier moves a little slower than free running
    BALL_FRICTION: 0.9, // ball speed kept per second (exponential decay)
    BALL_STOP: 12, // below this speed the ball is treated as still
    PASS_SPEED: 520,
    SHOT_BASE: 560,
    SHOT_MAX: 980,
    KICK_RANGE: 30, // how close a player must be to trap or kick the ball
    TRAP_SPEED: 320, // a ball faster than this cannot be trapped, only blocked
    CROWD_ROWS: 2,
  };
})();
