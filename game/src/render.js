// Ember Foxes FC — everything the eye sees: pitch, stands and crowd, goals,
// players, the ball, the scoreboard and clock, banners and panels.
// One clear job: draw the match state. It never changes the match.
var Render = (function () {
  var P = CFG.PITCH;
  var W = CFG.W;
  var H = CFG.H;
  var GK_SHIRT = { foxes: '#ffd23f', sharks: '#ff4d6d' };

  // The crowd is fixed at load from a seed, so every render of the same match
  // state looks the same.
  var crowd = (function () {
    var rand = RNG.mulberry32(99);
    var dots = [];
    var colors = ['#f5d0a9', '#e8b48a', '#d99a6c', '#f0c297', '#c98d5f', '#ffd23f', '#ff7a1a', '#0ea5b7', '#ffffff', '#ff4d6d'];
    for (var row = 0; row < 2; row++) {
      for (var x = 14; x < W - 10; x += 15) {
        dots.push({ x: x + rand() * 8, y: 16 + row * 30, c: colors[Math.floor(rand() * colors.length)], ph: rand() * 6.28 });
        dots.push({ x: x + rand() * 8, y: H - 52 + row * 26, c: colors[Math.floor(rand() * colors.length)], ph: rand() * 6.28 });
      }
    }
    return dots;
  })();

  var trail = []; // last ball positions, for the speed trail

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStands(ctx, m, time) {
    ctx.fillStyle = '#1d3557';
    ctx.fillRect(0, 0, W, 90);
    ctx.fillRect(0, 646, W, H - 646);
    ctx.fillStyle = '#16324f';
    ctx.fillRect(0, 84, W, 6);
    ctx.fillRect(0, 646, W, 6);
    // Advertising boards between stand and pitch.
    ctx.fillStyle = '#0b2239';
    ctx.fillRect(0, 90, W, 6);
    ctx.fillRect(0, 640, W, 6);
    var excite = m.crowdExcite;
    for (var i = 0; i < crowd.length; i++) {
      var d = crowd[i];
      var jump = 0;
      if (excite > 0.04) jump = -Math.abs(Math.sin(time * 9 + d.ph)) * 9 * excite;
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.arc(d.x, d.y + jump, 4.6, 0, 6.2832);
      ctx.fill();
    }
    // Board slogans.
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('EMBER FOXES FC  •  FOX PARK  •  MAKE.FUN CUP', 14, 82);
    ctx.textAlign = 'right';
    ctx.fillText('NO REAL CLUBS — ALL ORIGINAL', W - 14, 82);
    ctx.textAlign = 'center';
  }

  function drawPitch(ctx) {
    // Mow stripes.
    for (var i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359636';
      ctx.fillRect(P.x + (i * P.w) / 10, P.y, P.w / 10, P.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    // Halfway line + centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(P.x + P.w / 2, P.y);
    ctx.lineTo(P.x + P.w / 2, P.y + P.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 62, 0, 6.2832);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 4, 0, 6.2832);
    ctx.fill();
    // Penalty boxes, six-yard boxes, arcs, corner arcs.
    var midY = P.y + P.h / 2;
    ctx.strokeRect(P.x, midY - 132, 130, 264);
    ctx.strokeRect(P.x + P.w - 130, midY - 132, 130, 264);
    ctx.strokeRect(P.x, midY - 66, 52, 132);
    ctx.strokeRect(P.x + P.w - 52, midY - 66, 52, 132);
    ctx.beginPath();
    ctx.arc(P.x + 130, midY, 66, -0.93, 0.93);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x + P.w - 130, midY, 66, Math.PI - 0.93, Math.PI + 0.93);
    ctx.stroke();
    var corners = [
      [P.x, P.y, 0], [P.x + P.w, P.y, Math.PI / 2],
      [P.x, P.y + P.h, -Math.PI / 2], [P.x + P.w, P.y + P.h, Math.PI],
    ];
    for (var c = 0; c < 4; c++) {
      ctx.beginPath();
      ctx.arc(corners[c][0], corners[c][1], 14, corners[c][2], corners[c][2] + Math.PI / 2);
      ctx.stroke();
    }
    // Penalty spots.
    ctx.beginPath();
    ctx.arc(P.x + 96, midY, 4, 0, 6.2832);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(P.x + P.w - 96, midY, 4, 0, 6.2832);
    ctx.fill();
  }

  function drawGoal(ctx, left) {
    var midY = P.y + P.h / 2;
    var top = midY - CFG.GOAL_MOUTH / 2;
    var gx = left ? P.x - CFG.GOAL_DEPTH : P.x + P.w;
    // Net pocket.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, top, CFG.GOAL_DEPTH, CFG.GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (var i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * CFG.GOAL_DEPTH) / 4, top);
      ctx.lineTo(gx + (i * CFG.GOAL_DEPTH) / 4, top + CFG.GOAL_MOUTH);
      ctx.stroke();
    }
    for (var j = 1; j < 6; j++) {
      ctx.beginPath();
      ctx.moveTo(gx, top + (j * CFG.GOAL_MOUTH) / 6);
      ctx.lineTo(gx + CFG.GOAL_DEPTH, top + (j * CFG.GOAL_MOUTH) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    var px = left ? P.x : P.x + P.w;
    ctx.beginPath();
    ctx.moveTo(px, top);
    ctx.lineTo(px, top + CFG.GOAL_MOUTH);
    ctx.stroke();
  }

  function drawPlayer(ctx, p, m, time) {
    var t = CFG.TEAMS[p.team];
    var shirt = p.role === 'gk' ? GK_SHIRT[p.team] : t.shirt;
    var isControlled = m.controlled === p && m.state !== 'title';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, 6.2832);
    ctx.fill();
    // Control ring + arrow for the human's player.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, CFG.PLAYER_R + 6, 0, 6.2832);
      ctx.stroke();
      var bob = Math.sin(time * 5) * 3;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 26 + bob);
      ctx.lineTo(p.x - 7, p.y - 36 + bob);
      ctx.lineTo(p.x + 7, p.y - 36 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Body: shirt with number, head, shorts hint.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CFG.PLAYER_R, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = t.trim;
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    ctx.fillStyle = p.skin || '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.x + p.facing.x * 4, p.y - 12 + p.facing.y * 3, 5.5, 0, 6.2832);
    ctx.fill();
    // Name tag for the controlled player.
    if (isControlled) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      var label = p.name.toUpperCase() + '  •  ' + Math.round(p.stamina) + '%';
      var wlabel = ctx.measureText(label).width + 14;
      rr(ctx, p.x - wlabel / 2, p.y + 18, wlabel, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Arial, sans-serif';
      ctx.fillText(label, p.x, p.y + 27.5);
    }
    // Tired players sag: a small sweat mark when stamina is low.
    if (p.stamina < 25) {
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.fillText('…', p.x, p.y - 22);
    }
  }

  function drawBall(ctx, m) {
    var b = m.ball;
    // Speed trail.
    trail.push({ x: b.x, y: b.y - b.z });
    if (trail.length > 9) trail.shift();
    var speed = Math.hypot(b.vx, b.vy);
    if (speed > 260) {
      for (var i = 0; i < trail.length; i++) {
        var a = (i / trail.length) * 0.35;
        ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(trail[i].x, trail[i].y, 3 + i * 0.5, 0, 6.2832);
        ctx.fill();
      }
    }
    // Shadow shrinks as the ball rises.
    var sh = Math.max(0.35, 1 - b.z / 320);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 8, 9 * sh, 3.5 * sh, 0, 0, 6.2832);
    ctx.fill();
    var by = b.y - b.z;
    var r = CFG.BALL_R + b.z * 0.03;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, r, 0, 6.2832);
    ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Patches rotate with distance travelled, so the ball reads at speed.
    var rot = (b.x + b.y) / 14;
    ctx.fillStyle = '#1f2937';
    for (var k = 0; k < 5; k++) {
      var ang = rot + (k * 6.2832) / 5;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(ang) * r * 0.55, by + Math.sin(ang) * r * 0.55, 2.1, 0, 6.2832);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(b.x, by, 2.6, 0, 6.2832);
    ctx.fill();
  }

  function drawScoreboard(ctx, m) {
    var cx = W / 2;
    ctx.fillStyle = 'rgba(8,20,38,0.92)';
    rr(ctx, cx - 250, 8, 500, 58, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    rr(ctx, cx - 250, 8, 500, 58, 10);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Foxes (left).
    ctx.fillStyle = CFG.TEAMS.foxes.shirt;
    rr(ctx, cx - 238, 20, 26, 34, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FOX', cx - 206, 38);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(String(m.score.foxes), cx - 96, 38);
    // Clock in the middle.
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText(Match.clockText(m), cx, 32);
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.fillStyle = '#9ecbff';
    ctx.fillText(Match.halfText(m), cx, 54);
    // Sharks (right).
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(String(m.score.sharks), cx + 96, 38);
    ctx.fillStyle = CFG.TEAMS.sharks.shirt;
    rr(ctx, cx + 212, 20, 26, 34, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('SHK', cx + 206, 38);
    ctx.textAlign = 'center';
  }

  function drawHud(ctx, m) {
    drawScoreboard(ctx, m);
    // Stamina bar for the controlled player, bottom left.
    var c = m.controlled;
    if (c && m.state !== 'title') {
      ctx.fillStyle = 'rgba(8,20,38,0.85)';
      rr(ctx, 14, H - 66, 220, 52, 9);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('STAMINA — ' + c.name.toUpperCase(), 26, H - 50);
      ctx.fillStyle = '#123';
      rr(ctx, 26, H - 38, 196, 10, 5);
      ctx.fill();
      ctx.fillStyle = c.stamina > 50 ? '#4ade80' : c.stamina > 25 ? '#facc15' : '#f87171';
      rr(ctx, 26, H - 38, 196 * (c.stamina / 100), 10, 5);
      ctx.fill();
    }
    // Controls hint, bottom right.
    ctx.fillStyle = 'rgba(8,20,38,0.85)';
    rr(ctx, W - 332, H - 66, 318, 52, 9);
    ctx.fill();
    ctx.fillStyle = '#dbeafe';
    ctx.font = '12px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Move WASD / arrows  •  Sprint Shift', W - 320, H - 50);
    ctx.fillText('Pass X / click  •  Shoot hold Space  •  P pause', W - 320, H - 32);
    ctx.textAlign = 'center';
  }

  function drawBanner(ctx, m, time) {
    var b = m.banner;
    if (!b) return;
    var pop = Math.min(1, b.t * 5);
    var alpha = b.t > b.dur - 0.4 ? Math.max(0, (b.dur - b.t) / 0.4) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(W / 2, 300);
    ctx.scale(pop, pop);
    ctx.fillStyle = 'rgba(8,20,38,0.88)';
    var wtext = ctx.measureText(b.text).width;
    rr(ctx, -Math.max(260, wtext / 2 + 60), -52, Math.max(520, wtext + 120), 104, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    rr(ctx, -Math.max(260, wtext / 2 + 60), -52, Math.max(520, wtext + 120), 104, 14);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 52px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, 0, -12);
    if (b.sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px Arial, sans-serif';
      ctx.fillText(b.sub, 0, 28);
    }
    ctx.restore();
  }

  function drawFloats(ctx, m) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < m.floats.length; i++) {
      var f = m.floats[i];
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(ctx, m) {
    for (var i = 0; i < m.particles.length; i++) {
      var pt = m.particles[i];
      ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
  }

  function drawPassArrow(ctx, m) {
    if (!m.passTarget || m.owner) return;
    var b = m.ball;
    var t = m.passTarget;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - b.z);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawShotPower(ctx, m) {
    if (!m.charging || !m.controlled) return;
    var c = m.controlled;
    var w = 64;
    var x = c.x - w / 2;
    var y = c.y - 44;
    ctx.fillStyle = 'rgba(8,20,38,0.85)';
    rr(ctx, x - 3, y - 3, w + 6, 12, 6);
    ctx.fill();
    ctx.fillStyle = m.shotCharge > 0.75 ? '#f87171' : m.shotCharge > 0.4 ? '#facc15' : '#4ade80';
    rr(ctx, x, y, w * m.shotCharge, 6, 3);
    ctx.fill();
  }

  function drawTitle(ctx, m) {
    ctx.fillStyle = 'rgba(4,12,24,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff7a1a';
    ctx.font = 'bold 74px Arial, sans-serif';
    ctx.fillText('EMBER FOXES FC', W / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('5-a-side arcade soccer — pass, press, shoot, survive the clock', W / 2, 250);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('EMBER FOXES  vs  TIDE SHARKS  •  two 60-second halves', W / 2, 292);
    ctx.fillStyle = '#dbeafe';
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('Move  WASD / arrows      Sprint  Shift (drains stamina)', W / 2, 360);
    ctx.fillText('Pass  X or click the pitch      Shoot  hold Space, release to fire', W / 2, 392);
    ctx.fillText('Pause  P      Mute  M      Restart after full time  R', W / 2, 424);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', W / 2, 500);
    ctx.fillStyle = '#9ecbff';
    ctx.font = '15px Arial, sans-serif';
    ctx.fillText('An original game — its own teams, art and sounds. No real clubs, no copies.', W / 2, 548);
  }

  function drawFullTime(ctx, m) {
    ctx.fillStyle = 'rgba(4,12,24,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 54px Arial, sans-serif';
    ctx.fillText('FULL TIME', W / 2, 130);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(Match.resultText(m), W / 2, 188);
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText('FOX ' + m.score.foxes + '  —  ' + m.score.sharks + ' SHK', W / 2, 258);
    // Scorers.
    ctx.font = '18px Arial, sans-serif';
    ctx.fillStyle = '#dbeafe';
    if (m.scorer.length === 0) {
      ctx.fillText('No goals — a goalless draw. The crowd goes home hungry.', W / 2, 320);
    } else {
      var line = m.scorer
        .map(function (s) {
          return s.name + ' (' + (s.team === 'foxes' ? 'FOX' : 'SHK') + " " + s.minute + "')";
        })
        .join('   •   ');
      ctx.fillText('Goals: ' + line, W / 2, 320);
    }
    // Match stats.
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(
      'Shots  FOX ' + m.stats.shots.foxes + ' — ' + m.stats.shots.sharks + ' SHK' +
        '    •    On target  FOX ' + m.stats.onTarget.foxes + ' — ' + m.stats.onTarget.sharks + ' SHK' +
        '    •    Possession  FOX ' + Match.possessionPct(m) + '%',
      W / 2,
      366,
    );
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('Press R to play again', W / 2, 440);
    ctx.fillStyle = '#9ecbff';
    ctx.font = '15px Arial, sans-serif';
    ctx.fillText('Thanks for playing Ember Foxes FC.', W / 2, 478);
  }

  function drawPaused(ctx) {
    ctx.fillStyle = 'rgba(4,12,24,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('Press P to resume', W / 2, H / 2 + 34);
  }

  // The one entry point. `time` is seconds since the page loaded; staged
  // screenshots pass a fixed time so the frame is identical every render.
  function render(ctx, m, time) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#1d3557';
    ctx.fillRect(0, 0, W, H);
    drawStands(ctx, m, time);
    drawPitch(ctx);
    drawGoal(ctx, true);
    drawGoal(ctx, false);
    drawPassArrow(ctx, m);
    var all = Match.allPlayers(m);
    // Draw the ball under the players when it is on the ground, over them
    // when it is rising — a shot reads as a shot.
    var sorted = all.slice().sort(function (a, b) {
      return a.y - b.y;
    });
    var ballDrawn = false;
    if (m.ball.z <= 2) {
      drawBall(ctx, m);
      ballDrawn = true;
    }
    for (var i = 0; i < sorted.length; i++) drawPlayer(ctx, sorted[i], m, time);
    if (!ballDrawn) drawBall(ctx, m);
    drawParticles(ctx, m);
    drawFloats(ctx, m);
    drawShotPower(ctx, m);
    drawHud(ctx, m);
    drawBanner(ctx, m, time);
    if (m.state === 'title') drawTitle(ctx, m);
    else if (m.state === 'fulltime') drawFullTime(ctx, m);
    else if (m.state === 'paused') drawPaused(ctx);
  }

  return {
    render: render,
    resetTrail: function () {
      trail.length = 0;
    },
  };
})();
