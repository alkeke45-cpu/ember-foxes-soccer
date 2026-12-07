// Ember Foxes FC — ball physics and the pitch boundaries.
// One clear job: the ball's motion, its bounce off the touchlines' posts,
// and answering "goal?", "out?" and "where does play restart?".
var BallPhysics = (function () {
  var P = CFG.PITCH;

  function pitchMidY() {
    return P.y + P.h / 2;
  }
  function goalTop() {
    return pitchMidY() - CFG.GOAL_MOUTH / 2;
  }
  function goalBottom() {
    return pitchMidY() + CFG.GOAL_MOUTH / 2;
  }
  function insideMouth(y) {
    return y > goalTop() && y < goalBottom();
  }

  // Move the ball one step. Returns an event: null, or
  // {type:'goal', side:'foxes'|'sharks'} / {type:'out', kind:'throw'|'goalkick'|'corner', x, y, team}
  // `team` is the team that takes the restart. `lastTouch` is the team that
  // touched the ball last (for throw-ins and corners).
  function step(ball, dt, lastTouch) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // A shot rises: z is the ball's height, gravity pulls it back down.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 520 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    var sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 0) {
      var keep = Math.pow(CFG.BALL_FRICTION, dt);
      ball.vx *= keep;
      ball.vy *= keep;
      if (Math.hypot(ball.vx, ball.vy) < CFG.BALL_STOP) {
        ball.vx = 0;
        ball.vy = 0;
      }
    }
    // Goal posts: the ball pings off a post instead of sliding through it.
    var posts = [
      { x: P.x, y: goalTop() },
      { x: P.x, y: goalBottom() },
      { x: P.x + P.w, y: goalTop() },
      { x: P.x + P.w, y: goalBottom() },
    ];
    for (var i = 0; i < posts.length; i++) {
      var dx = ball.x - posts[i].x;
      var dy = ball.y - posts[i].y;
      var d = Math.hypot(dx, dy);
      if (d < CFG.BALL_R + 5 && d > 0.01) {
        var nx = dx / d;
        var ny = dy / d;
        var dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.85;
          ball.vy *= 0.85;
          ball.x = posts[i].x + nx * (CFG.BALL_R + 5);
          ball.y = posts[i].y + ny * (CFG.BALL_R + 5);
        }
      }
    }
    // Goals: the ball crossed a goal line inside the mouth.
    if (ball.x < P.x - 4 && insideMouth(ball.y)) return { type: 'goal', side: 'sharks' };
    if (ball.x > P.x + P.w + 4 && insideMouth(ball.y)) return { type: 'goal', side: 'foxes' };
    // Touchlines (top/bottom): the other team throws it back in.
    if (ball.y < P.y) return { type: 'out', kind: 'throw', x: clampX(ball.x), y: P.y + 6, team: other(lastTouch) };
    if (ball.y > P.y + P.h) return { type: 'out', kind: 'throw', x: clampX(ball.x), y: P.y + P.h - 6, team: other(lastTouch) };
    // Goal lines outside the mouth: a goal kick for the defending team, or a
    // corner for the attackers when the defenders touched it last.
    if (ball.x < P.x) {
      if (lastTouch === 'foxes') return { type: 'out', kind: 'corner', x: P.x + 14, y: ball.y < pitchMidY() ? P.y + 14 : P.y + P.h - 14, team: 'sharks' };
      return { type: 'out', kind: 'goalkick', x: P.x + 90, y: pitchMidY(), team: 'foxes' };
    }
    if (ball.x > P.x + P.w) {
      if (lastTouch === 'sharks') return { type: 'out', kind: 'corner', x: P.x + P.w - 14, y: ball.y < pitchMidY() ? P.y + 14 : P.y + P.h - 14, team: 'foxes' };
      return { type: 'out', kind: 'goalkick', x: P.x + P.w - 90, y: pitchMidY(), team: 'sharks' };
    }
    return null;
  }

  function clampX(x) {
    return Math.max(P.x + 20, Math.min(P.x + P.w - 20, x));
  }
  function other(team) {
    return team === 'foxes' ? 'sharks' : 'foxes';
  }

  // A kick: point the ball at (tx, ty) with a speed, and lift it a little
  // when it is a shot so the render can show it rising.
  function kick(ball, tx, ty, speed, lift) {
    var dx = tx - ball.x;
    var dy = ty - ball.y;
    var d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * speed;
    ball.vy = (dy / d) * speed;
    ball.vz = lift || 0;
    ball.z = Math.max(ball.z, 0);
  }

  return {
    step: step,
    kick: kick,
    goalTop: goalTop,
    goalBottom: goalBottom,
    pitchMidY: pitchMidY,
    insideMouth: insideMouth,
    other: other,
  };
})();
