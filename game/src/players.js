// Ember Foxes FC — the players: squads, stamina, and the AI that plays them.
// One clear job: who runs where. The human drives one Fox at a time; every
// other player on both teams is steered here — pressing, supporting,
// shooting, and the goalkeeper who reads the shot.
var Players = (function () {
  var NAMES = {
    foxes: ['Ash', 'Bram', 'Cleo', 'Dune', 'Ember'],
    sharks: ['Finn', 'Gale', 'Heron', 'Ivo', 'Juno'],
  };

  // Build a squad. attackDir is +1 when the team attacks to the right.
  function createTeam(key, attackDir, rand) {
    var t = CFG.TEAMS[key];
    var P = CFG.PITCH;
    var squad = [];
    for (var i = 0; i < CFG.SPOTS.length; i++) {
      var s = CFG.SPOTS[i];
      // Mirror the formation when attacking left.
      var fx = attackDir > 0 ? s.x : 1 - s.x;
      var x = P.x + fx * P.w;
      var y = P.y + s.y * P.h;
      squad.push({
        team: key,
        idx: i,
        num: i + 1,
        name: NAMES[key][i],
        role: s.role,
        skin: t.skin[i],
        home: { x: x, y: y },
        x: x,
        y: y,
        vx: 0,
        vy: 0,
        facing: { x: attackDir, y: 0 },
        stamina: 100,
        sprinting: false,
        dive: 0, // goalkeeper dive timer; >0 while lunging
        diveWait: 0, // reaction beat before the dive starts
        diveX: 0,
        diveY: 0,
      });
    }
    return squad;
  }

  function speedOf(p) {
    var base = CFG.WALK_SPEED;
    if (p.stamina < 25) base = CFG.TIRED_SPEED;
    if (p.sprinting && p.stamina > 1) base = CFG.SPRINT_SPEED;
    return base;
  }

  // Stamina: sprinting drains it, everything else slowly refills it. A tired
  // player is slower and shoots weaker — shaping a move beats chasing.
  function applyStamina(p, dt) {
    if (p.sprinting && (p.vx !== 0 || p.vy !== 0)) {
      p.stamina = Math.max(0, p.stamina - CFG.SPRINT_DRAIN * dt);
    } else {
      p.stamina = Math.min(100, p.stamina + CFG.STAMINA_REGEN * dt);
    }
  }

  // Steer a player toward (tx, ty) at its current speed.
  function moveToward(p, tx, ty, dt, speedMul) {
    var dx = tx - p.x;
    var dy = ty - p.y;
    var d = Math.hypot(dx, dy);
    if (d < 2) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    var sp = speedOf(p) * (speedMul || 1);
    p.vx = (dx / d) * sp;
    p.vy = (dy / d) * sp;
    if (d > 4) p.facing = { x: dx / d, y: dy / d };
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  function clampPitch(p) {
    var P = CFG.PITCH;
    p.x = Math.max(P.x + 8, Math.min(P.x + P.w - 8, p.x));
    p.y = Math.max(P.y + 8, Math.min(P.y + P.h - 8, p.y));
  }

  // The goalkeeper reads the ball: shuffle along the line with it, and dive
  // when a fast ball is coming at the goal. The dive is a guess made after
  // a human beat of reaction time — it can be beaten to the corner, as a
  // real keeper can.
  function goalkeeperMove(p, ball, attackDir, dt, rand) {
    var P = CFG.PITCH;
    var gx = attackDir > 0 ? P.x + 26 : P.x + P.w - 26;
    var ballSpeed = Math.hypot(ball.vx, ball.vy);
    var comingAtGoal =
      ballSpeed > 380 &&
      ((attackDir > 0 && ball.vx < 0 && ball.x < P.x + 280) ||
        (attackDir < 0 && ball.vx > 0 && ball.x > P.x + P.w - 280));
    if (comingAtGoal && p.dive <= 0 && p.diveWait <= 0) {
      // Lunge at where the ball will cross the line, with a keeper's error,
      // after a beat of reaction time.
      var t = Math.abs((gx - ball.x) / (ball.vx || 1));
      var iy = ball.y + ball.vy * Math.min(t, 0.6) + (rand() - 0.5) * 110;
      p.dive = 0.55;
      p.diveWait = 0.12;
      p.diveX = gx;
      p.diveY = Math.max(BallPhysics.goalTop() - 10, Math.min(BallPhysics.goalBottom() + 10, iy));
    }
    if (p.diveWait > 0) {
      p.diveWait -= dt;
      var ty0 = P.y + P.h / 2 + (ball.y - (P.y + P.h / 2)) * 0.35;
      ty0 = Math.max(BallPhysics.goalTop() - 24, Math.min(BallPhysics.goalBottom() + 24, ty0));
      moveToward(p, gx, ty0, dt, 0.9);
      return;
    }
    if (p.dive > 0) {
      p.dive -= dt;
      moveToward(p, p.diveX, p.diveY, dt, 1.1);
      return;
    }
    var ty = P.y + P.h / 2 + (ball.y - (P.y + P.h / 2)) * 0.35;
    ty = Math.max(BallPhysics.goalTop() - 24, Math.min(BallPhysics.goalBottom() + 24, ty));
    moveToward(p, gx, ty, dt, 0.9);
  }

  // Pick the best pass: forward progress plus how open the lane is.
  function choosePass(carrier, mates, foes, attackDir) {
    var best = null;
    var bestScore = -1e9;
    for (var i = 0; i < mates.length; i++) {
      var m = mates[i];
      if (m === carrier) continue;
      var dx = m.x - carrier.x;
      var dy = m.y - carrier.y;
      var d = Math.hypot(dx, dy);
      if (d < 40 || d > 560) continue;
      var forward = (dx * attackDir) / d; // 1 = straight upfield
      var open = 999;
      for (var j = 0; j < foes.length; j++) {
        var f = foes[j];
        var midx = (carrier.x + m.x) / 2;
        var midy = (carrier.y + m.y) / 2;
        open = Math.min(open, Math.hypot(f.x - midx, f.y - midy));
      }
      var score = forward * 220 + Math.min(open, 160) - d * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  // The AI with the ball: shoot when close with a lane, pass when pressed,
  // otherwise dribble upfield.
  function carrierMove(p, ctx, dt) {
    var ball = ctx.ball;
    var goalX = ctx.attackDir > 0 ? CFG.PITCH.x + CFG.PITCH.w : CFG.PITCH.x;
    var goalY = BallPhysics.pitchMidY();
    var distGoal = Math.hypot(goalX - p.x, goalY - p.y);
    var nearestFoe = 999;
    for (var i = 0; i < ctx.foes.length; i++) {
      nearestFoe = Math.min(nearestFoe, Math.hypot(ctx.foes[i].x - p.x, ctx.foes[i].y - p.y));
    }
    // Shoot: in range, roughly facing the goal, and not too tight an angle.
    if (distGoal < 330 && Math.abs(p.y - goalY) < 190) {
      var lane = true;
      for (var j = 0; j < ctx.foes.length; j++) {
        var f = ctx.foes[j];
        if (f.role === 'gk') continue;
        var between = (f.x - p.x) * ctx.attackDir > 0 && Math.hypot(f.x - p.x, f.y - p.y) < distGoal;
        if (between && Math.abs(f.y - (p.y + (goalY - p.y) * 0.5)) < 46) lane = false;
      }
      if (lane && ctx.rand() < dt * 2.2) {
        ctx.wantShoot = p;
        return;
      }
    }
    // Pass when a defender is on the carrier's heels.
    if (nearestFoe < 52 && ctx.rand() < dt * 3.0) {
      var target = choosePass(p, ctx.mates, ctx.foes, ctx.attackDir);
      if (target) {
        ctx.wantPass = { from: p, to: target };
        return;
      }
    }
    // Dribble: upfield, steering around the nearest defender.
    var tx = p.x + ctx.attackDir * 150;
    var ty = goalY + (p.y - goalY) * 0.45;
    var dodge = null;
    for (var k = 0; k < ctx.foes.length; k++) {
      var foe = ctx.foes[k];
      if (Math.hypot(foe.x - p.x, foe.y - p.y) < 70) {
        dodge = foe;
        break;
      }
    }
    if (dodge) ty += p.y < dodge.y ? -70 : 70;
    p.sprinting = distGoal > 260 && p.stamina > 30;
    moveToward(p, tx, ty, dt, CFG.DRIBBLE_SPEED);
    ctx.ball.x = p.x + p.facing.x * 20;
    ctx.ball.y = p.y + p.facing.y * 20;
    ctx.ball.vx = 0;
    ctx.ball.vy = 0;
  }

  // An outfield player without the ball.
  function supportMove(p, ctx, dt) {
    var ball = ctx.ball;
    var myBall = ctx.ownerTeam === p.team;
    var P = CFG.PITCH;
    if (myBall) {
      // Support: hold a lane upfield of the ball, ready for the pass.
      var hx = p.home.x + (ball.x - (P.x + P.w / 2)) * 0.35;
      var hy = p.home.y + (ball.y - (P.y + P.h / 2)) * 0.3;
      if (p.role === 'fw') hx += ctx.attackDir * 60;
      moveToward(p, hx, hy, dt, 0.85);
      return;
    }
    // Defending: the closest outfielder presses the carrier, the rest stay
    // goal-side, between the ball and their own goal.
    var carrier = ctx.owner;
    var dCarrier = carrier ? Math.hypot(carrier.x - p.x, carrier.y - p.y) : 999;
    var mates = ctx.mates;
    var closest = null;
    var closestD = 1e9;
    for (var i = 0; i < mates.length; i++) {
      var m = mates[i];
      if (m.role === 'gk' || !carrier) continue;
      var dd = Math.hypot(carrier.x - m.x, carrier.y - m.y);
      if (dd < closestD) {
        closestD = dd;
        closest = m;
      }
    }
    if (closest === p && carrier) {
      p.sprinting = p.stamina > 20;
      moveToward(p, carrier.x, carrier.y, dt, 1.0);
      return;
    }
    var ownGoalX = ctx.attackDir > 0 ? P.x : P.x + P.w;
    var gx = ownGoalX + (ball.x - ownGoalX) * 0.45;
    var gy = p.home.y + (ball.y - (P.y + P.h / 2)) * 0.35;
    moveToward(p, gx, gy, dt, 0.9);
  }

  // One AI step for a player. ctx carries ball, owner, teams, rand, and the
  // match writes back wantShoot / wantPass for the carrier.
  function aiStep(p, ctx, dt) {
    if (p.role === 'gk') {
      goalkeeperMove(p, ctx.ball, ctx.attackDir, dt, ctx.rand);
      return;
    }
    var ballLoose = !ctx.owner;
    if (ballLoose) {
      // Chase a loose ball if this player is their team's closest outfielder.
      var closest = null;
      var closestD = 1e9;
      for (var i = 0; i < ctx.mates.length; i++) {
        var m = ctx.mates[i];
        if (m.role === 'gk') continue;
        var dd = Math.hypot(ctx.ball.x - m.x, ctx.ball.y - m.y);
        if (dd < closestD) {
          closestD = dd;
          closest = m;
        }
      }
      if (closest === p) {
        p.sprinting = p.stamina > 20 && closestD > 120;
        moveToward(p, ctx.ball.x, ctx.ball.y, dt, 1.0);
      } else {
        supportMove(p, ctx, dt);
      }
      return;
    }
    if (ctx.owner === p) carrierMove(p, ctx, dt);
    else supportMove(p, ctx, dt);
  }

  // Keep players from standing inside each other. The ball carrier holds
  // his ground: a pressing defender stops at arm's length instead of
  // shoving the carrier across the pitch.
  function separatePlayers(all, owner) {
    for (var i = 0; i < all.length; i++) {
      for (var j = i + 1; j < all.length; j++) {
        var a = all[i];
        var b = all[j];
        if (a === owner || b === owner) continue;
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var d = Math.hypot(dx, dy);
        var min = CFG.PLAYER_R * 2 - 2;
        if (d > 0.01 && d < min) {
          var push = (min - d) / 2;
          var nx = dx / d;
          var ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function nearestToBall(squad, ball, skipGk) {
    var best = null;
    var bestD = 1e9;
    for (var i = 0; i < squad.length; i++) {
      var p = squad[i];
      if (skipGk && p.role === 'gk') continue;
      var d = Math.hypot(ball.x - p.x, ball.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  return {
    createTeam: createTeam,
    speedOf: speedOf,
    applyStamina: applyStamina,
    moveToward: moveToward,
    clampPitch: clampPitch,
    aiStep: aiStep,
    choosePass: choosePass,
    separatePlayers: separatePlayers,
    nearestToBall: nearestToBall,
  };
})();
