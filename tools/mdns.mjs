// Says on the home network that there is a Folioscape here, so Home Assistant finds it by itself (multicast DNS, also called Bonjour).
// Only what is needed for that: one service of the type _folioscape._tcp, and answers to the questions about it. It tells the port and a random id, nothing about the portfolio.
import dgram from 'node:dgram';
const GROUP = '224.0.0.251',
  PORT = 5353,
  A = 1,
  PTR = 12,
  TXT = 16,
  SRV = 33,
  ANY = 255,
  TTL = 120;
export const TYPE = '_folioscape._tcp.local';
const label = (s) => {
    const b = Buffer.from(s, 'utf8').subarray(0, 63);
    return Buffer.concat([Buffer.from([b.length]), b]);
  },
  /* a name as its parts, because the name of a service may have a dot in it */
  encode = (parts) => Buffer.concat([...parts.map(label), Buffer.from([0])]),
  u16 = (n) => Buffer.from([n >> 8, n & 255]),
  record = (name, type, data, flush, ttl) =>
    Buffer.concat([encode(name), u16(type), u16(flush ? 0x8001 : 1), u16(0), u16(ttl), u16(data.length), data]);
/** The questions in a packet: [{name, type}]. Empty for an answer and for anything that cannot be read */
export function questions(b) {
  const out = [];
  try {
    if (b.length < 12 || b[2] & 0x80) return out;
    let at = 12;
    const name = () => {
      const parts = [];
      let p = at,
        jumped = false;
      for (let guard = 0; guard < 64; guard++) {
        const n = b[p];
        if (n === undefined) throw new Error('short');
        if ((n & 0xc0) === 0xc0) {
          const to = ((n & 0x3f) << 8) | b[p + 1];
          if (!jumped) at = p + 2;
          jumped = true;
          p = to;
        } else if (!n) {
          if (!jumped) at = p + 1;
          return parts.join('.');
        } else {
          parts.push(b.toString('utf8', p + 1, p + 1 + n));
          p += n + 1;
        }
      }
      throw new Error('loop');
    };
    for (let i = Math.min(32, b.readUInt16BE(4)); i > 0; i--) {
      const n = name();
      if (at + 4 > b.length) break;
      out.push({ name: n.toLowerCase(), type: b.readUInt16BE(at) });
      at += 4;
    }
  } catch {
    /* somebody else's odd packet */
  }
  return out;
}
/** The whole answer. ips: this machine's addresses on the home network · ttl 0 says goodbye */
export function announcement({ name, host, port, ips, txt }, ttl = TTL) {
  const type = TYPE.split('.'),
    service = [name, ...type],
    machine = [host, 'local'],
    text = Object.entries(txt).map(([k, v]) => label(`${k}=${v}`)),
    extra = [
      record(service, SRV, Buffer.concat([u16(0), u16(0), u16(port), encode(machine)]), true, ttl),
      record(service, TXT, text.length ? Buffer.concat(text) : Buffer.from([0]), true, ttl),
      ...ips.map((ip) => record(machine, A, Buffer.from(ip.split('.').map(Number)), true, ttl)),
    ];
  return Buffer.concat([
    u16(0),
    u16(0x8400),
    u16(0),
    u16(1),
    u16(0),
    u16(extra.length),
    record(type, PTR, encode(service), false, ttl),
    ...extra,
  ]);
}
/** Starts answering. info(): {name, host, port, ips, txt}, asked again every time, because an address can change. Returns a function that says goodbye and stops.
    The board works just as well without it, so an error only means silence */
export function announce(
  info,
  { create = () => dgram.createSocket({ type: 'udp4', reuseAddr: true }), retry = 60e3 } = {},
) {
  let socket = null,
    timers = [],
    over = false;
  const send = (ttl) => {
      const i = info();
      if (!socket || !i.ips.length) return;
      try {
        socket.send(announcement(i, ttl), PORT, GROUP, () => {});
      } catch {}
    },
    close = () => {
      timers.forEach(clearTimeout);
      timers = [];
      try {
        socket?.close();
      } catch {}
      socket = null;
    },
    /* the network may come later than the server does */
    later = () => {
      close();
      if (over) return;
      timers = [setTimeout(open, retry)];
      timers[0].unref();
    };
  const answer = (b) => {
    const i = info(),
      mine = [TYPE, `${i.name}.${TYPE}`.toLowerCase(), `${i.host}.local`.toLowerCase()];
    if (
      questions(b).some(
        (q) =>
          mine.includes(q.name) && [A, PTR, SRV, TXT, ANY].includes(q.type) && (q.name !== mine[2] || q.type !== PTR),
      )
    )
      send();
  };
  function open() {
    const s = (socket = create());
    s.on('error', () => s === socket && later());
    s.on('message', answer);
    s.bind(PORT, () => {
      if (s !== socket) return;
      try {
        s.addMembership(GROUP);
        s.setMulticastTTL(255);
      } catch {
        return later();
      }
      timers = [0, 1000, 5000].map((ms) => setTimeout(send, ms));
      timers.forEach((x) => x.unref());
    });
    s.unref();
  }
  open();
  return () =>
    new Promise((done) => {
      over = true;
      if (!socket) return done(close());
      const i = info();
      if (!i.ips.length) return done(close());
      try {
        socket.send(announcement(i, 0), PORT, GROUP, () => done(close()));
      } catch {
        done(close());
      }
    });
}
