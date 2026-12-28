// Draws one picture and hands it over as pixels, ready for the graphics card: bottom row first and with premultiplied cover.
// Used directly for still pictures, and as a worker while the board is running, because a mountain can take a Raspberry Pi a couple of seconds.
import { PICTURES } from './pictures.js';
import { PW, PH, BASE } from './plate.js';
export function pixels(name) {
  const c = new OffscreenCanvas(PW, PH),
    g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, -1, PW / 2, PH - BASE);
  PICTURES[name](g);
  const S = g.getImageData(0, 0, PW, PH).data,
    D = new Uint8Array(S.length),
    row = PW * 4;
  for (let y = 0; y < PH; y++)
    for (let i = y * row, o = (PH - 1 - y) * row, e = i + row; i < e; i += 4, o += 4) {
      const a = S[i + 3];
      if (!a) continue;
      D[o] = (S[i] * a) / 255;
      D[o + 1] = (S[i + 1] * a) / 255;
      D[o + 2] = (S[i + 2] * a) / 255;
      D[o + 3] = a;
    }
  return D;
}
if (typeof WorkerGlobalScope !== 'undefined')
  onmessage = (e) => {
    const d = pixels(e.data);
    postMessage(d, [d.buffer]);
  };
