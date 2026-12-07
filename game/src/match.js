// Ember Foxes FC — the match: kickoff, play, goals, restarts, halves and the
// full-time whistle. One clear job: the rules and the clock. It owns the
// score, the ball's owner, who the human controls, and every whistle.
var Match = (function () {
  var P = CFG.PITCH;

  function freshState(rand) {
    return {
      rand: rand,
      state: 'title', // title | countdown | play | goal | deadball | halftime | fulltime | paused
      stateT: 0,
      pausedFrom: 'play',
      half: 1,
      clock: 0, // seconds played in the match (pauses for goals and restarts)
      score: { foxes: 0, sharks: 0 },
      foxesAttack: 1, // +1 attacks right in half 1, -1 in half 2
      foxes: Players.createTeam('foxes', 1, rand),
      sharks: Players.createTeam('sharks', -1, rand),
      ball: { x: P.x + P.w / 2, y: P.y + P.h / 2, z: 0, vx: 0, vy: 0, vz: 0 },
      owner: null,
      ownerTeam: null,
      lastTouch: 'foxes',
      controlled: null,
      shotCharge: 0,
      charging: false,
      banner: null, // {text, sub, t, dur}
      floats: [], // {x, y, text, t, color}
      particles: [], // confetti {x, y, vx, vy, color, t, life}
      crowdExcite: 0,
      stats: { shots: { foxes: 0, sharks: 0 }, onTarget: { foxes: 0, sharks: 0 }, poss: { foxes: 0, sharks: 0 } },
      scorer: [], // {team, name, minute} in order
      lastEvent: 'title',
    };
  }

  function allPlayers(m) {
    return m.foxes.concat(m.sharks);
  }

  function attackDir(m, team) {
    return team === 'foxes' ? m.foxesAttack : -m.foxesAttack;
  }

  function showBanner(m, text, sub, dur) {
    m.banner = { text: text, sub: sub || '', t: 0, dur: dur || 2.2 };
  }

  function addFloat(m, x, y, text, color) {
    m.floats.push({ x: x, y: y, text: text, t: 0, color: color || '#ffffff' });
  }

  function confetti(m, x, y, n) {
    var colors = ['#ff7a1a', '#0ea5b7', '#ffd23f', '#ffffff', '#ff4d6d'];
    for (var i = 0; i < n; i++) {
      var a = m.rand() * Math.PI * 2;
      var sp = 120 + m.rand() * 320;
      m.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
        color: colors[i % colors.length],
        t: 0, life: 1.1 + m.rand() * 0.9,
      });
    }
  }

  // Place both teams on their spots and hand the ball to the kicking team.
  function kickoff(m, team) {
    var dirFox = m.foxesAttack;
    m.foxes = Players.createTeam('foxes', dirFox, m.rand);
    m.sharks = Players.createTeam('sharks', -dirFox, m.rand);
    m.ball = { x: P.x + P.w / 2, y: P.y + P.h / 2, z: 0, vx: 0, vy: 0, vz: 0 };
    var squad = team === 'foxes' ? m.foxes : m.sharks;
    var kicker = squad[3];
    kicker.x = P.x + P.w / 2 + (attackDir(m, team) > 0 ? -26 : 26);
    kicker.y = P.y + P.h / 2;
    m.owner = kicker;
    m.ownerTeam = team;
    m.lastTouch = team;
    m.controlled = Players.nearestToBall(m.foxes, m.ball, true);
    m.shotCharge = 0;
    m.charging = false;
    m.state = 'countdown';
    m.stateT = 0;
    m.lastEvent = 'kickoff';
  }

  function startMatch(m) {
    m.score = { foxes: 0, sharks: 0 };
    m.half = 1;
    m.clock = 0;
    m.foxesAttack = 1;
    m.scorer = [];
    m.stats = { shots: { foxes: 0, sharks: 0 }, onTarget: { foxes: 0, sharks: 0 }, poss: { foxes: 0, sharks: 0 } };
    m.particles = [];
    m.floats = [];
    m.crowdExcite = 0;
    AudioFX.unlock();
    AudioFX.whistle(1);
    showBanner(m, 'KICK OFF', 'Ember Foxes vs Tide Sharks — first to the whistle wins', 1.6);
    kickoff(m, 'foxes');
    m.lastEvent = 'start';
  }

  function restartMatch(m) {
    startMatch(m);
  }

  function goalScored(m, side) {
    // side is the team that scored (the goal they attacked).
    m.score[side]++;
    var scorer = m.owner;
    var minute = Math.floor(m.clock / 60) + 1;
    m.scorer.push({ team: side, name: scorer ? scorer.name : '—', minute: minute });
    var gx = side === 'foxes' ? P.x + P.w : P.x;
    confetti(m, gx, BallPhysics.pitchMidY(), 90);
    m.crowdExcite = 1;
    AudioFX.cheer(true);
    AudioFX.whistle(1);
    showBanner(m, 'GOAL!', CFG.TEAMS[side].name + ' score — ' + m.score.foxes + ' : ' + m.score.sharks, 2.6);
    m.owner = null;
    m.ownerTeam = null;
    m.state = 'goal';
    m.stateT = 0;
    m.lastEvent = 'goal:' + side;
  }

  function deadBall(m, ev) {
    var kind = ev.kind;
    var team = ev.team;
    var label = kind === 'throw' ? 'THROW-IN' : kind === 'corner' ? 'CORNER' : 'GOAL KICK';
    showBanner(m, label, CFG.TEAMS[team].name + ' restart the play', 1.4);
    m.ball.x = ev.x;
    m.ball.y = ev.y;
    m.ball.z = 0;
    m.ball.vx = 0;
    m.ball.vy = 0;
    m.ball.vz = 0;
    m.owner = null;
    m.ownerTeam = null;
    m.state = 'deadball';
    m.stateT = 0;
    m.pendingRestart = { kind: kind, team: team };
    m.lastEvent = 'out:' + kind;
  }

  function takeRestart(m) {
    var r = m.pendingRestart;
    var squad = r.team === 'foxes' ? m.foxes : m.sharks;
    var taker = Players.nearestToBall(squad, m.ball, true);
    taker.x = m.ball.x - attackDir(m, r.team) * 24;
    taker.y = m.ball.y;
    Players.clampPitch(taker);
    m.owner = taker;
    m.ownerTeam = r.team;
    m.lastTouch = r.team;
    m.controlled = Players.nearestToBall(m.foxes, m.ball, true);
    m.pendingRestart = null;
    m.state = 'play';
    m.stateT = 0;
  }

  function halfTime(m) {
    AudioFX.whistle(2);
    showBanner(m, 'HALF TIME', 'Ember Foxes ' + m.score.foxes + ' : ' + m.score.sharks + ' Tide Sharks', 3);
    m.state = 'halftime';
    m.stateT = 0;
    m.owner = null;
    m.ownerTeam = null;
    m.lastEvent = 'halftime';
  }

  function fullTime(m) {
    AudioFX.whistle(3);
    m.state = 'fulltime';
    m.stateT = 0;
    m.owner = null;
    m.ownerTeam = null;
    m.lastEvent = 'fulltime';
  }

  // A pass: the ball travels to a teammate's run, with a lead on their motion.
  function doPass(m, from, to) {
    if (!to || to === from) return false;
    var lead = 0.35;
    var tx = to.x + to.vx * lead;
    var ty = to.y + to.vy * lead;
    var d = Math.hypot(tx - m.ball.x, ty - m.ball.y);
    var speed = Math.max(380, Math.min(CFG.PASS_SPEED, d * 1.9));
    BallPhysics.kick(m.ball, tx, ty, speed, 0);
    m.owner = null;
    m.ownerTeam = null;
    m.lastTouch = from.team;
    m.passTarget = to;
    m.lastKickAt = m.clock; // the ball clears the passer's feet untouched
    AudioFX.pass();
    return true;
  }

  // Pass toward a point (mouse click): the teammate nearest that point gets it.
  function passTowardPoint(m, from, px, py) {
    var mates = from.team === 'foxes' ? m.foxes : m.sharks;
    var best = null;
    var bestD = 1e9;
    for (var i = 0; i < mates.length; i++) {
      var t = mates[i];
      if (t === from) continue;
      var d = Math.hypot(t.x - px, t.y - py);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return doPass(m, from, best);
  }

  // A shot at the goal the team attacks, with power 0..1 from the charge.
  // Shots are placed toward the corners — a shot straight at the keeper is
  // a save — and the mouse aims it: where it points on the pitch pulls the
  // shot inside the goal.
  function doShoot(m, from, power) {
    var dir = attackDir(m, from.team);
    var goalX = dir > 0 ? P.x + P.w : P.x;
    var gy = BallPhysics.pitchMidY();
    var corner = (m.rand() < 0.5 ? -1 : 1) * (52 + m.rand() * 38);
    var ty = gy + corner * (0.55 + power * 0.45) + (m.aimY !== undefined ? (m.aimY - gy) * 0.3 : 0);
    ty = Math.max(BallPhysics.goalTop() + 8, Math.min(BallPhysics.goalBottom() - 8, ty));
    var speed = CFG.SHOT_BASE + power * (CFG.SHOT_MAX - CFG.SHOT_BASE);
    speed *= 0.75 + 0.25 * (from.stamina / 100); // tired legs shoot weaker
    BallPhysics.kick(m.ball, goalX, ty, speed, 130 + power * 260);
    m.stats.shots[from.team]++;
    var onTarget = ty > BallPhysics.goalTop() && ty < BallPhysics.goalBottom();
    if (onTarget) m.stats.onTarget[from.team]++;
    m.owner = null;
    m.ownerTeam = null;
    m.lastTouch = from.team;
    m.shotCharge = 0;
    m.charging = false;
    m.lastKickAt = m.clock; // the ball clears the shooter's feet untouched
    AudioFX.kick(power);
    AudioFX.setExcitement(onTarget ? 0.7 : 0.3);
    m.lastEvent = 'shot:' + from.team;
    return onTarget;
  }

  // The human's pass: best teammate in the direction the player faces.
  function humanPass(m) {
    var c = m.controlled;
    if (!c || m.owner !== c) return false;
    var mates = c.team === 'foxes' ? m.foxes : m.sharks;
    var foes = c.team === 'foxes' ? m.sharks : m.foxes;
    var best = null;
    var bestScore = -1e9;
    for (var i = 0; i < mates.length; i++) {
      var t = mates[i];
      if (t === c) continue;
      var dx = t.x - c.x;
      var dy = t.y - c.y;
      var d = Math.hypot(dx, dy) || 1;
      // Forward lanes score best; a backward pass to recycle still counts
      // when nothing forward is on, so no teammate is ever skipped outright.
      var align = (dx * c.facing.x + dy * c.facing.y) / d;
      var score = align * 300 - d * 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    }
    if (!best) best = Players.choosePass(c, mates, foes, attackDir(m, c.team));
    return doPass(m, c, best);
  }

  function switchControl(m) {
    var next = Players.nearestToBall(m.foxes, m.ball, true);
    if (next && next !== m.controlled) m.controlled = next;
  }

  // Trap or block a loose ball. Returns true when someone took possession.
  // The intended receiver of a pass controls it cleanly even at pass speed;
  // anyone else must meet a ball slow enough to trap. A ball just kicked
  // clears its kicker's feet untouched for a blink, so the passer cannot
  // block — and instantly re-trap — his own pass or shot.
  function trapCheck(m) {
    var ball = m.ball;
    if (m.lastKickAt !== undefined && m.clock - m.lastKickAt < 0.15) return false;
    var speed = Math.hypot(ball.vx, ball.vy);
    var all = allPlayers(m);
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      var d = Math.hypot(ball.x - p.x, ball.y - p.y);
      if (d > CFG.KICK_RANGE + 4) continue;
      var trapSpeed = m.passTarget === p ? 680 : CFG.TRAP_SPEED;
      if (speed < trapSpeed) {
        m.owner = p;
        m.ownerTeam = p.team;
        m.lastTouch = p.team;
        m.passTarget = null;
        ball.vx = 0;
        ball.vy = 0;
        if (p.team === 'foxes') switchControl(m);
        return true;
      }
      // Too fast to trap: the body blocks it, the ball spills loose. A shot
      // at full pace only stops on a body dead in its path — a keeper
      // a stride away watches it fly past.
      var blockR = speed > 600 ? 14 : CFG.KICK_RANGE;
      if (d < blockR) {
        var nx = (ball.x - p.x) / (d || 1);
        var ny = (ball.y - p.y) / (d || 1);
        ball.vx = nx * speed * 0.35 + (m.rand() - 0.5) * 90;
        ball.vy = ny * speed * 0.35 + (m.rand() - 0.5) * 90;
        ball.vz = Math.max(ball.vz, 60);
        m.lastTouch = p.team;
        if (p.role === 'gk') {
          addFloat(m, p.x, p.y - 30, 'SAVE!', '#7dd3fc');
          AudioFX.groan();
          AudioFX.setExcitement(0.5);
        }
        return false;
      }
    }
    return false;
  }

  function updateControlled(m, input, dt) {
    var c = m.controlled;
    if (!c) return;
    var ix = input.x;
    var iy = input.y;
    var len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    c.sprinting = !!input.sprint;
    if (len > 0.05) {
      var sp = Players.speedOf(c) * (m.owner === c ? CFG.DRIBBLE_SPEED : 1);
      c.vx = ix * sp;
      c.vy = iy * sp;
      c.facing = { x: ix, y: iy };
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    } else {
      c.vx *= 0.8;
      c.vy *= 0.8;
    }
    Players.clampPitch(c);
    Players.applyStamina(c, dt);
    // Dribble: the ball rides at the carrier's feet.
    if (m.owner === c) {
      m.ball.x = c.x + c.facing.x * 20;
      m.ball.y = c.y + c.facing.y * 20;
      m.ball.vx = 0;
      m.ball.vy = 0;
    }
    // Holding shoot charges the shot; releasing it fires.
    if (input.shootHeld && m.owner === c) {
      m.charging = true;
      m.shotCharge = Math.min(1, m.shotCharge + dt / 0.9);
    } else if (m.charging && m.owner === c) {
      doShoot(m, c, Math.max(0.25, m.shotCharge));
    } else if (!input.shootHeld) {
      m.charging = false;
      m.shotCharge = 0;
    }
  }

  function updateAI(m, dt) {
    var ctx = {
      ball: m.ball,
      owner: m.owner,
      ownerTeam: m.ownerTeam,
      rand: m.rand,
      wantShoot: null,
      wantPass: null,
    };
    var all = allPlayers(m);
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      if (p === m.controlled) continue;
      var mates = p.team === 'foxes' ? m.foxes : m.sharks;
      var foes = p.team === 'foxes' ? m.sharks : m.foxes;
      ctx.mates = mates;
      ctx.foes = foes;
      ctx.attackDir = attackDir(m, p.team);
      ctx.wantShoot = null;
      ctx.wantPass = null;
      Players.aiStep(p, ctx, dt);
      Players.applyStamina(p, dt);
      Players.clampPitch(p);
      if (ctx.wantShoot) doShoot(m, ctx.wantShoot, 0.45 + m.rand() * 0.45);
      else if (ctx.wantPass) doPass(m, ctx.wantPass.from, ctx.wantPass.to);
    }
  }

  function updateParticles(m, dt) {
    for (var i = m.particles.length - 1; i >= 0; i--) {
      var pt = m.particles[i];
      pt.t += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 500 * dt;
      if (pt.t > pt.life) m.particles.splice(i, 1);
    }
    for (var j = m.floats.length - 1; j >= 0; j--) {
      var f = m.floats[j];
      f.t += dt;
      f.y -= 34 * dt;
      if (f.t > 1.4) m.floats.splice(j, 1);
    }
    if (m.banner) {
      m.banner.t += dt;
      if (m.banner.t > m.banner.dur) m.banner = null;
    }
    m.crowdExcite = Math.max(0, m.crowdExcite - dt * 0.3);
  }

  function update(m, input, dt) {
    dt = Math.min(dt, 0.05);
    AudioFX.tick(dt);
    updateParticles(m, dt);
    if (m.state === 'paused') return;
    if (m.state === 'title') return;
    if (m.state === 'countdown') {
      m.stateT += dt;
      if (m.stateT > 1.0) {
        m.state = 'play';
        m.stateT = 0;
      }
      return;
    }
    if (m.state === 'goal') {
      m.stateT += dt;
      if (m.stateT > 2.6) kickoff(m, BallPhysics.other(m.lastScorer || 'foxes'));
      return;
    }
    if (m.state === 'deadball') {
      m.stateT += dt;
      if (m.stateT > 1.4) takeRestart(m);
      return;
    }
    if (m.state === 'halftime') {
      m.stateT += dt;
      if (m.stateT > 3.0) {
        m.half = 2;
        m.foxesAttack = -1;
        kickoff(m, 'sharks');
      }
      return;
    }
    if (m.state === 'fulltime') return;
    // state === 'play'
    m.clock += dt;
    if (m.ownerTeam) m.stats.poss[m.ownerTeam] += dt;
    updateControlled(m, input, dt);
    updateAI(m, dt);
    Players.separatePlayers(allPlayers(m), m.owner);
    // Auto-switch: the human always drives the Fox with the ball, and the
    // nearest Fox to the ball when the Sharks have it or it is loose.
    if (m.ownerTeam === 'foxes' && m.owner && m.owner !== m.controlled && m.owner.role !== 'gk') {
      m.controlled = m.owner;
    } else if (m.ownerTeam !== 'foxes' && m.controlled) {
      var dc = Math.hypot(m.controlled.x - m.ball.x, m.controlled.y - m.ball.y);
      if (dc > 300) switchControl(m);
    }
    if (!m.owner) {
      var ev = BallPhysics.step(m.ball, dt, m.lastTouch);
      if (ev && ev.type === 'goal') {
        m.lastScorer = ev.side;
        goalScored(m, ev.side);
      } else if (ev && ev.type === 'out') {
        deadBall(m, ev);
      } else {
        trapCheck(m);
      }
    } else {
      // The carrier's ball never leaves the pitch by itself; keep it glued.
      m.ball.x = m.owner.x + m.owner.facing.x * 20;
      m.ball.y = m.owner.y + m.owner.facing.y * 20;
    }
    if (m.clock >= CFG.HALF_SECONDS && m.half === 1) halfTime(m);
    else if (m.clock >= CFG.MATCH_SECONDS && m.half === 2) fullTime(m);
  }

  function clockText(m) {
    var total = Math.floor(m.clock);
    var mm = Math.floor(total / 60);
    var ss = total % 60;
    return (mm < 10 ? '0' + mm : mm) + ':' + (ss < 10 ? '0' + ss : ss);
  }

  function halfText(m) {
    if (m.state === 'title') return 'KICK OFF';
    return m.half === 1 ? '1ST HALF' : '2ND HALF';
  }

  function possessionPct(m) {
    var f = m.stats.poss.foxes;
    var s = m.stats.poss.sharks;
    var tot = f + s;
    if (tot < 1) return 50;
    return Math.round((f / tot) * 100);
  }

  function resultText(m) {
    if (m.score.foxes > m.score.sharks) return 'EMBER FOXES WIN';
    if (m.score.sharks > m.score.foxes) return 'TIDE SHARKS WIN';
    return 'A HARD-FOUGHT DRAW';
  }

  return {
    freshState: freshState,
    allPlayers: allPlayers,
    attackDir: attackDir,
    startMatch: startMatch,
    restartMatch: restartMatch,
    kickoff: kickoff,
    update: update,
    doPass: doPass,
    passTowardPoint: passTowardPoint,
    doShoot: doShoot,
    humanPass: humanPass,
    switchControl: switchControl,
    clockText: clockText,
    halfText: halfText,
    possessionPct: possessionPct,
    resultText: resultText,
    showBanner: showBanner,
  };
})();
