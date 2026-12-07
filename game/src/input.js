// Ember Foxes FC — keyboard and mouse.
// One clear job: turn keys and clicks into the match's input object.
//   Move: WASD or arrow keys · Sprint: Shift (drains stamina)
//   Pass: X, or click anywhere on the pitch (pass toward the click)
//   Shoot: hold Space to charge, release to shoot — aim with the mouse
//   Pause: P · Mute: M · Restart after full time: R · Start: Enter / click
var Input = (function () {
  var keys = {};
  var input = { x: 0, y: 0, sprint: false, shootHeld: false };
  var clickQueue = []; // {x, y} in canvas pixels, consumed by main.js
  var onAction = null; // set by main.js: function (action) for discrete keys

  function keyDir() {
    var x = 0;
    var y = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) x -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) x += 1;
    if (keys['KeyW'] || keys['ArrowUp']) y -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) y += 1;
    input.x = x;
    input.y = y;
    input.sprint = !!(keys['ShiftLeft'] || keys['ShiftRight']);
    input.shootHeld = !!keys['Space'];
  }

  function attach(canvas, matchRef) {
    window.addEventListener('keydown', function (e) {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
      if (e.repeat) return;
      keys[e.code] = true;
      keyDir();
      AudioFX.unlock();
      if (onAction) {
        if (e.code === 'KeyX') onAction('pass');
        else if (e.code === 'KeyP') onAction('pause');
        else if (e.code === 'KeyM') onAction('mute');
        else if (e.code === 'KeyR') onAction('restart');
        else if (e.code === 'Enter') onAction('start');
      }
    });
    window.addEventListener('keyup', function (e) {
      keys[e.code] = false;
      keyDir();
    });
    window.addEventListener('blur', function () {
      keys = {};
      keyDir();
    });
    canvas.addEventListener('mousedown', function (e) {
      AudioFX.unlock();
      var rect = canvas.getBoundingClientRect();
      var scaleX = canvas.width / rect.width;
      var scaleY = canvas.height / rect.height;
      var cx = (e.clientX - rect.left) * scaleX;
      var cy = (e.clientY - rect.top) * scaleY;
      clickQueue.push({ x: cx, y: cy });
      if (onAction) onAction('click');
      // The mouse aims the shot: where it points on the pitch is where a
      // charged shot is placed inside the goal.
      if (matchRef && matchRef.current) matchRef.current.aimY = cy;
    });
    canvas.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      var scaleY = canvas.height / rect.height;
      var cy = (e.clientY - rect.top) * scaleY;
      if (matchRef && matchRef.current) matchRef.current.aimY = cy;
    });
    keyDir();
  }

  function takeClicks() {
    var out = clickQueue;
    clickQueue = [];
    return out;
  }

  return {
    input: input,
    attach: attach,
    takeClicks: takeClicks,
    set onAction(fn) {
      onAction = fn;
    },
  };
})();
