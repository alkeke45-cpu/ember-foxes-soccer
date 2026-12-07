// Ember Foxes FC — seeded random numbers (mulberry32).
// One clear job: every die roll in the game comes from here, so a staged
// screenshot scene plays the same way every time it is rendered.
var RNG = (function () {
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // The live match rolls from the clock; staged scenes pass a fixed seed.
  var live = mulberry32((Date.now() % 2147483647) | 1);
  return {
    mulberry32: mulberry32,
    live: live,
    range: function (rand, lo, hi) {
      return lo + rand() * (hi - lo);
    },
    pick: function (rand, arr) {
      return arr[Math.floor(rand() * arr.length)];
    },
  };
})();
