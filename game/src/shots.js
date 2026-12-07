// Ember Foxes FC — staged scenes for the screenshots.
// One clear job: build a fixed, readable frame for each screenshot name.
// The scenes are real states of the real game (same match object, same
// render), frozen so the shot is identical on every render: ?shot=cover,
// ?shot=pass, ?shot=shot, ?shot=fulltime. The live game never uses these.
var Shots = (function () {
  var P = CFG.PITCH;

  function place(m, foxes, sharks, ball) {
    for (var i = 0; i < 5; i++) {
      m.foxes[i].x = foxes[i][0];
      m.foxes[i].y = foxes[i][1];
      m.foxes[i].facing = { x: foxes[i][2] || 1, y: 0 };
      m.foxes[i].stamina = foxes[i][3] !== undefined ? foxes[i][3] : 82;
      m.sharks[i].x = sharks[i][0];
      m.sharks[i].y = sharks[i][1];
      m.sharks[i].facing = { x: sharks[i][2] || -1, y: 0 };
      m.sharks[i].stamina = sharks[i][3] !== undefined ? sharks[i][3] : 78;
    }
    m.ball.x = ball[0];
    m.ball.y = ball[1];
    m.ball.z = ball[2] || 0;
    m.ball.vx = ball[3] || 0;
    m.ball.vy = ball[4] || 0;
    m.ball.vz = 0;
  }

  // Kickoff duel at midfield: both teams, the ball, the scoreboard and the
  // clock all visible in one frame.
  function cover(m) {
    m.state = 'play';
    m.half = 1;
    m.clock = 47;
    m.score = { foxes: 0, sharks: 0 };
    place(
      m,
      [[106, 360, 1, 88], [520, 250, 1, 76], [520, 470, 1, 91], [700, 300, 1, 64], [700, 430, 1, 83]],
      [[1150, 360, -1, 90], [760, 250, -1, 72], [760, 470, -1, 85], [900, 320, -1, 69], [900, 410, -1, 80]],
      [640, 360, 0, 0, 0],
    );
    m.owner = m.foxes[3];
    m.ownerTeam = 'foxes';
    m.controlled = m.foxes[3];
    m.ball.x = m.foxes[3].x + 20;
    m.ball.y = m.foxes[3].y;
    m.crowdExcite = 0.25;
  }

  // A pass in flight: the dashed lane, the receiver's run, the score 1-0.
  function pass(m) {
    m.state = 'play';
    m.half = 1;
    m.clock = 72;
    m.score = { foxes: 1, sharks: 0 };
    place(
      m,
      [[106, 360, 1, 84], [430, 300, 1, 70], [480, 480, 1, 77], [820, 290, 1, 58], [840, 450, 1, 81]],
      [[1150, 360, -1, 88], [700, 240, -1, 66], [700, 480, -1, 74], [950, 330, -1, 71], [960, 420, -1, 79]],
      [640, 385, 0, 300, -40],
    );
    m.owner = null;
    m.ownerTeam = null;
    m.passTarget = m.foxes[3];
    m.controlled = m.foxes[3];
    m.crowdExcite = 0.4;
  }

  // The shot: the striker's rising ball, the keeper diving, the crowd up.
  function shot(m) {
    m.state = 'play';
    m.half = 2;
    m.clock = 98;
    m.score = { foxes: 2, sharks: 1 };
    place(
      m,
      [[106, 360, 1, 80], [560, 260, 1, 68], [560, 470, 1, 73], [980, 340, 1, 42], [880, 440, 1, 66]],
      [[1150, 360, -1, 55], [800, 250, -1, 60], [800, 480, -1, 63], [1060, 300, -1, 48], [1060, 430, -1, 57]],
      [1080, 352, 26, 620, -30],
    );
    // The keeper is mid-dive at the ball.
    m.sharks[0].x = 1120;
    m.sharks[0].y = 330;
    m.sharks[0].dive = 0.4;
    m.owner = null;
    m.ownerTeam = null;
    m.controlled = m.foxes[3];
    m.crowdExcite = 0.9;
    // No banner here: the rising ball, the diving keeper and the crowd
    // carry the moment, and a banner would hide the pitch.
  }

  // Full time: the result panel with the final score, scorers and stats.
  function fulltime(m) {
    m.state = 'fulltime';
    m.half = 2;
    m.clock = 120;
    m.score = { foxes: 3, sharks: 2 };
    m.scorer = [
      { team: 'foxes', name: 'Ember', minute: 1 },
      { team: 'sharks', name: 'Finn', minute: 1 },
      { team: 'foxes', name: 'Dune', minute: 2 },
      { team: 'sharks', name: 'Gale', minute: 2 },
      { team: 'foxes', name: 'Cleo', minute: 2 },
    ];
    m.stats = { shots: { foxes: 9, sharks: 7 }, onTarget: { foxes: 6, sharks: 4 }, poss: { foxes: 66, sharks: 54 } };
    place(
      m,
      [[106, 360, 1, 74], [520, 250, 1, 69], [520, 470, 1, 71], [700, 300, 1, 62], [700, 430, 1, 68]],
      [[1150, 360, -1, 70], [760, 250, -1, 66], [760, 470, -1, 64], [900, 320, -1, 61], [900, 410, -1, 65]],
      [640, 360, 0, 0, 0],
    );
    m.owner = null;
    m.ownerTeam = null;
    m.controlled = m.foxes[3];
    m.crowdExcite = 0.85;
    for (var i = 0; i < 40; i++) {
      m.particles.push({
        x: 640 + (m.rand() - 0.5) * 500,
        y: 200 + (m.rand() - 0.5) * 160,
        vx: (m.rand() - 0.5) * 60,
        vy: 30 + m.rand() * 60,
        color: ['#ff7a1a', '#0ea5b7', '#ffd23f', '#ffffff'][i % 4],
        t: m.rand() * 0.5,
        life: 2,
      });
    }
  }

  // Build the named scene on a fresh match. Returns true when the name is
  // known; main.js then renders one frozen frame and sets __shotReady.
  function stage(name, m) {
    if (name === 'cover') cover(m);
    else if (name === 'pass') pass(m);
    else if (name === 'shot') shot(m);
    else if (name === 'fulltime') fulltime(m);
    else return false;
    return true;
  }

  return { stage: stage };
})();
