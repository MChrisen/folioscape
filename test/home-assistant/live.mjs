// Sets up Folioscape in a real Home Assistant and uses it the way a person would. Run by .github/workflows/home-assistant.yml.
//   HA=http://127.0.0.1:8123 BOARD=http://127.0.0.1:8787 node test/home-assistant/live.mjs
import assert from 'node:assert/strict';
const HA = process.env.HA || 'http://127.0.0.1:8123',
  BOARD = process.env.BOARD || 'http://127.0.0.1:8787',
  /* where Home Assistant finds the board, seen from its container */
  HOST = process.env.BOARD_HOST || new URL(BOARD).hostname,
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
let token = '',
  key = '';
async function call(base, p, { method = 'GET', body, form } = {}) {
  const r = await fetch(base + p, {
      method,
      headers: {
        ...(base === HA
          ? token
            ? { Authorization: 'Bearer ' + token }
            : {}
          : { Origin: BOARD, ...(key ? { Authorization: 'Bearer ' + key } : {}) }),
        ...(form ? {} : { 'Content-Type': 'application/json' }),
      },
      body: form ? new URLSearchParams(form) : body === undefined ? undefined : JSON.stringify(body),
    }),
    t = await r.text();
  let a;
  try {
    a = JSON.parse(t);
  } catch {
    a = t;
  }
  if (!r.ok) throw Object.assign(new Error(`${method} ${p}: ${r.status} ${t.slice(0, 400)}`), { status: r.status });
  return a;
}
const ha = (p, o) => call(HA, p, o),
  board = (p, o) => call(BOARD, p, o),
  act = (domain, service, body) => ha(`/api/services/${domain}/${service}`, { method: 'POST', body }),
  state = (id) => ha('/api/states/' + id);
async function until(what, f, ms = 15e3) {
  const end = Date.now() + ms;
  let last;
  for (;;) {
    try {
      last = await f();
      if (last) return last;
    } catch (e) {
      last = e;
    }
    if (Date.now() > end) throw new Error(`Never: ${what}. Last: ${last?.message || JSON.stringify(last)}`);
    await wait(250);
  }
}
const step = (t) => console.log('✔ ' + t);

/* ---- a new Home Assistant ---- */
await until('Home Assistant answers', () => ha('/api/onboarding'), 180e3);
const { auth_code } = await ha('/api/onboarding/users', {
  method: 'POST',
  body: { client_id: HA + '/', name: 'Test', username: 'test', password: 'invented-for-the-test', language: 'en' },
});
token = (
  await ha('/auth/token', {
    method: 'POST',
    form: { grant_type: 'authorization_code', code: auth_code, client_id: HA + '/' },
  })
).access_token;
const { version } = await ha('/api/config');
step('Home Assistant ' + version);

if (process.env.PIN)
  key = (await board('/api/unlock', { method: 'POST', body: { pin: process.env.PIN, client: 'the test' } })).key;

/* ---- the setup ---- */
const flow = (id, body) => ha('/api/config/config_entries/flow' + (id ? '/' + id : ''), { method: 'POST', body });
let f = await until('the integration can be set up', () =>
  flow('', { handler: 'folioscape', show_advanced_options: false }),
);
assert.equal(f.step_id, 'user');
f = await flow(f.flow_id, { host: HOST, port: 1 });
assert.equal(f.errors.base, 'cannot_connect');
f = await flow(f.flow_id, { host: HOST, port: +new URL(BOARD).port });
if (process.env.PIN) {
  assert.equal(f.step_id, 'pin');
  f = await flow(f.flow_id, { pin: 'not this one' });
  assert.equal(f.errors.base, 'invalid_auth');
  f = await flow(f.flow_id, { pin: process.env.PIN });
}
assert.equal(f.step_id, 'confirm');
f = await flow(f.flow_id, { amounts: false });
assert.equal(f.type, 'create_entry');
const entry = f.result.entry_id;
step('set up through the dialogue');

/* ---- the numbers ---- */
await until('the day arrives', async () => (await state('sensor.folioscape_today')).state === '2.44');
const all = await ha('/api/states'),
  mine = all.filter((s) => s.entity_id.includes('folioscape')),
  of = (id) => mine.find((s) => s.entity_id === id) || assert.fail('There is no ' + id);
console.log(mine.map((s) => `  ${s.entity_id} = ${s.state}`).join('\n'));
assert.equal(of('sensor.folioscape_weather_in_the_landscape').state, 'bright');
assert.equal(of('binary_sensor.folioscape_market').state, 'on');
assert.equal(of('sensor.folioscape_best_today').state, 'CCC');
assert.equal(of('sensor.folioscape_aaa').state, '6');
assert.equal(of('sensor.folioscape_next_earnings').state, '2027-02-04');
assert.equal(of('binary_sensor.folioscape_stock_visiting').state, 'on');
assert.ok(
  !mine.some((s) => s.attributes.device_class === 'monetary' || 'value' in s.attributes),
  'no amounts unless they were asked for',
);
step(mine.length + ' entities, and no amounts');

/* ---- a screen ---- */
const stop = new AbortController(),
  news = [];
fetch(BOARD + '/api/events?board&screen=Kitchen', {
  signal: stop.signal,
  headers: { 'X-Folioscape': '1', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
})
  .then(async (r) => {
    for await (const b of r.body) news.push(Buffer.from(b).toString());
  })
  .catch(() => {});
await until('the screen turns up', async () => (await state('switch.folioscape_kitchen')).state === 'on');
step('a new screen turns up by itself');
await act('switch', 'turn_off', { entity_id: 'switch.folioscape_kitchen' });
await until('the screen hears it', () => news.join('').includes('"on":false'));
assert.equal((await board('/api/screens')).screens[0].on, false);
await act('number', 'set_value', { entity_id: 'number.folioscape_kitchen_brightness', value: 40 });
assert.equal((await board('/api/screens')).screens[0].brightness, 40);
await act('switch', 'turn_on', { entity_id: 'switch.folioscape_screens' });
await until('all screens', async () => (await state('switch.folioscape_kitchen')).state === 'on');
step('off, on and dimmed');

/* ---- guest mode, from both sides ---- */
await act('switch', 'turn_on', { entity_id: 'switch.folioscape_guest_mode' });
assert.equal((await board('/api/guest').catch(() => board('/api/home').then((h) => h.guest))).on, true);
await board('/api/guest', { method: 'PUT', body: { on: false } });
await until(
  'the phone turns guest mode off',
  async () => (await state('switch.folioscape_guest_mode')).state === 'off',
);
await act('folioscape', 'guest_mode', { duration: { hours: 2 } });
const g = (await board('/api/home')).guest;
assert.ok(g.on && g.until);
await act('folioscape', 'guest_mode', { enabled: false });
step('guest mode, from Home Assistant and from the phone');

/* ---- the settings ---- */
await act('select', 'select_option', { entity_id: 'select.folioscape_market_rhythm', option: 'co' });
await act('time', 'set_value', { entity_id: 'time.folioscape_night_begins', time: '22:30:00' });
await act('number', 'set_value', { entity_id: 'number.folioscape_how_dark_at_night', value: 70 });
await act('switch', 'turn_off', { entity_id: 'switch.folioscape_visits_from_stocks' });
await act('button', 'press', { entity_id: 'button.folioscape_give_the_man_an_idea' });
await act('folioscape', 'show_weekend', { minutes: 2 });
const { settings } = await board('/api/home');
assert.equal(settings.market, 'CO');
assert.deepEqual(settings.dim, { start: 22.5, end: 6.5, strength: 0.7 });
assert.equal(settings.visitors, false);
await until('the board hears it', () => /event: idea/.test(news.join('')) && /"minutes":2/.test(news.join('')));
await act('select', 'select_option', { entity_id: 'select.folioscape_market_rhythm', option: 'automatic' });
assert.equal((await board('/api/home')).settings.market, null);
step('the settings');

/* ---- the calendar ---- */
const events = await ha(
  '/api/calendars/calendar.folioscape_earnings?start=2027-02-01T00:00:00Z&end=2027-02-28T00:00:00Z',
);
assert.equal(events[0].summary, 'BBB');
step('the earnings calendar');

/* ---- the ready-made automations ---- */
const ws = new WebSocket(HA.replace('http', 'ws') + '/api/websocket'),
  answers = new Map();
await new Promise((ok, no) => {
  ws.onmessage = (m) => {
    const o = JSON.parse(m.data);
    if (o.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token }));
    else if (o.type === 'auth_ok') ok();
    else if (o.type === 'auth_invalid') no(new Error('auth'));
    else answers.get(o.id)?.(o);
  };
  ws.onerror = no;
});
const blueprints = (
  await new Promise((ok) => {
    answers.set(1, ok);
    ws.send(JSON.stringify({ id: 1, type: 'blueprint/list', domain: 'automation' }));
  })
).result;
ws.close();
const ours = Object.entries(blueprints).filter(([k]) => k.startsWith('folioscape/'));
assert.equal(ours.length, 6);
for (const [k, b] of ours) assert.ok(b.metadata, `${k}: ${b.error}`);
const sense = (on) =>
    ha('/api/states/binary_sensor.sofa', { method: 'POST', body: { state: on ? 'on' : 'off', attributes: {} } }),
  guests = (on) =>
    ha('/api/states/input_boolean.guests', { method: 'POST', body: { state: on ? 'on' : 'off', attributes: {} } }),
  tv = (s) => ha('/api/states/media_player.tv', { method: 'POST', body: { state: s, attributes: {} } });
await Promise.all([sense(true), guests(false), tv('playing')]);
const calendarOf = { earnings: 'calendar.folioscape_earnings', then_do: [{ action: 'homeassistant.check_config' }] },
  inputs = {
    screen_follows_presence: {
      presence: ['binary_sensor.sofa'],
      screen: 'switch.folioscape_kitchen',
      wait: { seconds: 1 },
    },
    guest_mode_follows: { guests: 'input_boolean.guests' },
    earnings_reminder: calendarOf,
    tell_me: {
      moment: 'event.folioscape_moment',
      then_do: [{ action: 'homeassistant.check_config' }],
    },
    show_on_a_screen: {
      when: [{ trigger: 'time', at: '15:30:00' }],
      player: 'media_player.tv',
    },
    lamp_follows_the_day: {
      weather: 'sensor.folioscape_weather_in_the_landscape',
      market: 'binary_sensor.folioscape_market',
      lamp: { entity_id: 'light.nobody' },
    },
  };
for (const [name, input] of Object.entries(inputs))
  await ha('/api/config/automation/config/' + name, {
    method: 'POST',
    body: { alias: 'Test ' + name, use_blueprint: { path: `folioscape/${name}.yaml`, input } },
  });
for (const name of Object.keys(inputs))
  await until(name + ' is a working automation', async () => {
    const s = await state('automation.test_' + name);
    return s.state === 'on' || assert.fail(`${name} is ${s.state}`);
  });
await sense(false);
await until('nobody is there', async () => (await state('switch.folioscape_kitchen')).state === 'off');
await sense(true);
await until('somebody is back', async () => (await state('switch.folioscape_kitchen')).state === 'on');
await guests(true);
await until('guest mode follows', async () => (await state('switch.folioscape_guest_mode')).state === 'on');
await guests(false);
await until('and ends', async () => (await state('switch.folioscape_guest_mode')).state === 'off');
step('six ready-made automations, and presence and guests work');

/* ---- what cannot be done is said clearly ---- */
await assert.rejects(act('folioscape', 'cast', { entity_id: 'media_player.nobody' }));
step('a player that is not there is refused');

/* ---- amounts, when they are asked for ---- */
let o = await ha('/api/config/config_entries/options/flow', { method: 'POST', body: { handler: entry } });
o = await ha('/api/config/config_entries/options/flow/' + o.flow_id, { method: 'POST', body: { amounts: true } });
assert.equal(o.type, 'create_entry');
const value = await until('the value', async () => {
  const s = await state('sensor.folioscape_total_value');
  return Number(s.state) > 0 && s;
});
assert.equal(value.attributes.device_class, 'monetary');
step(`amounts: ${value.state} ${value.attributes.unit_of_measurement}`);

/* ---- the server goes away and comes back: nothing to press ---- */
stop.abort();
await until(
  'the screen is gone',
  async () => (await state('binary_sensor.folioscape_kitchen_board_open')).state === 'off',
);
const diagnostics = JSON.stringify(await ha('/api/diagnostics/config_entry/' + entry));
assert.ok(!/AAA|Inc|2100|"host"|"key"/.test(diagnostics), 'the diagnostics tell nothing about the portfolio');
step('the diagnostics say nothing about what is owned');
console.log('\nEverything works in Home Assistant ' + version);
