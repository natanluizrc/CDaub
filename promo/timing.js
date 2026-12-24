// Shared reading-time map for the promo (used by index.html and audio.js).
// The scenes are authored on a 46 s "source" timeline; these entries add reading time
// without touching scene code:
//   [a, b, factor]  → source interval a..b plays `factor`× slower
//   [a, seconds]    → holds the frame at source time a for `seconds` (ambient motion keeps going)
// W(src) → output seconds, S(out) → source seconds.
(function (root) {
  const SRC_DURATION = 46;
  const SEGS = [
    [0.6, 1.0, 3],      // "Lembra do bingo raiz?"
    [1.4, 2.3, 2],      // "Globo emperrando…"
    [3.6, 5.4, 1.5],    // "Feijão rolando da cartela…"
    [6.75, 1.5],        // shouts + "E a briga de quem gritou primeiro"
    [8.95, 1.0],        // "E se o bingo evoluísse?"
    [10.3, 1.5],        // logo + "O bingo raiz, agora no celular"
    [11.5, 1.2],        // "Vire o celular" + "Um celular vira o globo"
    [14.9, 0.6],        // callout 37
    [19.35, 1.2],       // "Cada um com a sua cartela"
    [25.25, 1.0],       // LINE! + "Tocou em MARCAR, tá marcado"
    [30.8, 1.5],        // ranking
    [33.0, 35.4, 1.4],  // the three steps
    [38.5, 2.5],        // link + tags + brand
    [43.0, 3.0],        // QR outro
  ];
  // knots: [src, out]
  const K = [[0, 0]];
  let shift = 0;
  for (const s of SEGS) {
    const a = s[0], b = s.length === 3 ? s[1] : a, extra = s.length === 3 ? (b - a) * (s[2] - 1) : s[1];
    K.push([a, a + shift]);
    shift += extra;
    K.push([b, b + shift]);
  }
  K.push([SRC_DURATION, SRC_DURATION + shift]);
  const DURATION = SRC_DURATION + shift;

  function W(src) {
    for (let i = 0; i < K.length - 1; i++) {
      const [s0, o0] = K[i], [s1, o1] = K[i + 1];
      if (src <= s1) return s1 === s0 ? o0 : o0 + (src - s0) * (o1 - o0) / (s1 - s0);
    }
    return src + shift;
  }
  function S(out) {
    for (let i = 0; i < K.length - 1; i++) {
      const [s0, o0] = K[i], [s1, o1] = K[i + 1];
      if (out <= o1) return o1 === o0 ? s0 : s0 + (out - o0) * (s1 - s0) / (o1 - o0);
    }
    return out - shift;
  }
  root.TIMING = { W, S, DURATION, SRC_DURATION };
})(typeof module !== 'undefined' ? module.exports : window);
