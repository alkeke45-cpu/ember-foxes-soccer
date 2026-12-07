// Ember Foxes FC — the game loop and wiring.
// One clear job: own the canvas, run the match, and expose the game for
// play-tests. A ?shot=<name> URL stages one frozen scene for a screenshot
// instead of playing; a ?length=<seconds> URL shortens the match for tests.
(function () {
  var params = new URLSearchParams(window.location.search);
  var shotName = params.get('shot');
  var testLength = parseInt(params.get('length') || '', 10);

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var rand = shotName ? RNG.mulberry32(7) : RNG.live;
  var match = Match.freshState(rand);
  if (testLength > 0) {
    // Shorten the match for automated play-tests: halves split the length.
    CFG.HALF_SECONDS = Math.max(5, Math.floor(testLength / 2));
    CFG.MATCH_SECONDS = CFG.HALF_SECONDS * 2;
  }
  var matchRef = { current: match };

  var time = 0; // seconds since load; staged shots freeze it
  var last = performance.now();
  var staged = false;

  if (shotName) {
    // A screenshot scene: build it once, render one frozen frame.
    Shots.stage(shotName, match);
    match.controlled = match.controlled || match.foxes[3];
    Render.resetTrail();
    Render.render(ctx, match, 4.2);
    window.__shotReady = true;
    staged = true;
  }

  // Discrete actions from keys and clicks.
  Input.onAction = function (action) {
    if (action === 'start') {
      if (match.state === 'title') {
        AudioFX.click();
        Match.startMatch(match);
      } else if (match.state === 'fulltime') {
        Match.restartMatch(match);
      }
    } else if (action === 'restart') {
      if (match.state === 'fulltime' || match.state === 'title') Match.restartMatch(match);
    } else if (action === 'pause') {
      if (match.state === 'play') {
        match.pausedFrom = 'play';
        match.state = 'paused';
      } else if (match.state === 'paused') {
        match.state = match.pausedFrom;
      }
    } else if (action === 'mute') {
      AudioFX.setMuted(!AudioFX.isMuted());
    } else if (action === 'pass') {
      if (match.state === 'play') Match.humanPass(match);
    } else if (action === 'click') {
      if (match.state === 'title') {
        AudioFX.click();
        Match.startMatch(match);
      } else if (match.state === 'fulltime') {
        // A click on full time does nothing; R restarts, so a stray click
        // cannot wipe the result panel.
      } else if (match.state === 'play' && match.owner === match.controlled) {
        var clicks = Input.takeClicks();
        var lastClick = clicks[clicks.length - 1];
        if (lastClick) Match.passTowardPoint(match, match.controlled, lastClick.x, lastClick.y);
      } else {
        Input.takeClicks();
      }
    }
  };

  Input.attach(canvas, matchRef);

  // The play-test surface: state, score and clock, and helpers the tests
  // drive (teleporting the ball is test-only scaffolding, never used by play).
  window.__game = {
    state: match,
    get screen() {
      return match.state;
    },
    get score() {
      return { foxes: match.score.foxes, sharks: match.score.sharks };
    },
    get clock() {
      return match.clock;
    },
    get half() {
      return match.half;
    },
    get controlledName() {
      return match.controlled ? match.controlled.name : null;
    },
    get ownerTeam() {
      return match.ownerTeam;
    },
    start: function () {
      Match.startMatch(match);
    },
    teleportBall: function (x, y) {
      match.ball.x = x;
      match.ball.y = y;
      match.ball.z = 0;
      match.ball.vx = 0;
      match.ball.vy = 0;
      match.ball.vz = 0;
      match.owner = null;
      match.ownerTeam = null;
    },
    giveBall: function (team, idx) {
      var squad = team === 'foxes' ? match.foxes : match.sharks;
      var p = squad[idx || 3];
      match.owner = p;
      match.ownerTeam = team;
      match.lastTouch = team;
      match.ball.x = p.x + p.facing.x * 20;
      match.ball.y = p.y + p.facing.y * 20;
      match.ball.vx = 0;
      match.ball.vy = 0;
      if (team === 'foxes') match.controlled = p;
    },
  };

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!staged) {
      time += dt;
      Match.update(match, Input.input, dt);
      Render.render(ctx, match, time);
    }
    requestAnimationFrame(frame);
  }

  if (!staged) requestAnimationFrame(frame);
})();
