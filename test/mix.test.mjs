import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyMix, classifyVehicles, parseSettings, readSavedSettings, wrapEnqueue } from '../server/mix.mjs';

const defaults = readSavedSettings().ground;
const tank = (name, country = 'usa') => ({ name, country, weight: 1 });
const kinds = new Map([
  ['scout', 'light'], ['scout2', 'light'], ['mbt', 'medium'],
  ['heavy', 'heavy'], ['td', 'destroyer'], ['aa', 'spaa'],
]);
const custom = (percentages) => ({ mode: 'custom', percentages });
const byName = (pool) => Object.fromEntries(pool.map(({ name, weight }) => [name, weight]));

test('Modern pool redistributes missing heavy weight within each country', () => {
  const settings = custom({ light: 10, medium: 40, heavy: 20, destroyer: 20, spaa: 10 });
  const tanks = ['scout', 'mbt', 'td', 'aa'].map((name) => tank(name));
  assert.deepEqual(byName(applyMix(tanks, kinds, settings)),
    { scout: .125, mbt: .5, td: .25, aa: .125 });
  const mixed = [...tanks, tank('heavy', 'germany'), tank('mbt', 'germany')];
  const german = applyMix(mixed, kinds, settings).filter(({ country }) => country === 'germany');
  assert.deepEqual(byName(german), { heavy: 1 / 3, mbt: 2 / 3 });
});

test('Stock vehicle selection leaves the complete WTOffline result untouched', () => {
  const tanks = [{ ...tank('scout'), weight: 2 }, tank('scout2'), tank('mbt')];
  const settings = { ...defaults, mode: 'stock' };
  for (const mode of ['arcade', 'historical']) {
    const original = { ok: true, launch: {
      modeName: `tank_event_in_random_battles_${mode}`, customBots: { tanks },
    } };
    const enqueue = wrapEnqueue(() => original, () => ({ ground: settings }), kinds, assert.fail);
    assert.equal(enqueue({ userId: 'local-player' }), original);
  }
});

test('New accounts default to a mix led by medium tanks', () => {
  const tanks = ['scout', 'mbt', 'heavy', 'td', 'aa'].map((name) => tank(name));
  assert.deepEqual(byName(applyMix(tanks, kinds, defaults)),
    { scout: .15, mbt: .5, heavy: .1, td: .2, aa: .05 });
});

test('Missing all preferred classes gives available classes equal total weights', () => {
  const heavyOnly = custom({ light: 0, medium: 0, heavy: 100, destroyer: 0, spaa: 0 });
  const tanks = ['scout', 'scout2', 'mbt'].map((name) => tank(name));
  assert.deepEqual(byName(applyMix(tanks, kinds, heavyOnly)), { scout: .25, scout2: .25, mbt: .5 });
  assert.deepEqual(byName(applyMix([...tanks, tank('heavy')], kinds, heavyOnly)), { heavy: 1 });
  assert.deepEqual(applyMix([tank('unknown')], kinds, heavyOnly), [tank('unknown')]);
});

test('Stock tags distinguish light tanks and MBTs while explicit economy categories take precedence', () => {
  const vehicle = (name, unitClass) => ({ name, unitClass });
  const tags = (name, tag) => ({
    name, blocks: [{ name: 'tags', params: [{ name: tag, value: { type: 'bool', value: true } }] }],
  });
  const vehicles = [vehicle('scout', 'exp_tank'), vehicle('mbt', 'exp_tank'), vehicle('td', 'exp_tank_destroyer')];
  const unitTags = { blocks: [
    tags('scout', 'type_light_tank'), tags('mbt', 'type_medium_tank'), tags('td', 'type_light_tank'),
  ] };
  assert.deepEqual(Object.fromEntries(classifyVehicles(vehicles, unitTags)),
    { scout: 'light', mbt: 'medium', td: 'destroyer' });
});

test('Settings accept integer percentages totaling 100 and reject malformed values', () => {
  assert.deepEqual(parseSettings('ground', defaults), defaults);
  for (const light of [14, 16, -1, '15', 15.5, null]) {
    assert.equal(parseSettings('ground', custom({ ...defaults.percentages, light })), null);
  }
  assert.equal(parseSettings('ground', { ...defaults, mode: 'unknown' }), null);
});

test('Ground Arcade and Realistic share settings, and other modes pass through unchanged', () => {
  const aircrafts = [{ name: 'plane' }];
  const tanks = [tank('scout'), tank('heavy')];
  const outcome = (modeName) => ({ ok: true, launch: { modeName, customBots: { tanks, aircrafts, ships: [] } } });
  for (const mode of ['arcade', 'historical', 'simulation']) {
    const original = outcome(`tank_event_in_random_battles_${mode}`);
    const instance = {
      launch: original,
      enqueue: wrapEnqueue(function () { return this.launch; }, (userId) => {
        assert.equal(userId, 'local-player');
        return { ground: custom({ light: 100, medium: 0, heavy: 0, destroyer: 0, spaa: 0 }) };
      }, kinds, assert.fail),
    };
    const answer = instance.enqueue({ userId: 'local-player' });
    if (mode === 'simulation') assert.equal(answer, original);
    else {
      assert.deepEqual(answer.launch.customBots.tanks, [tank('scout')]);
      assert.equal(answer.launch.customBots.aircrafts, aircrafts);
      assert.equal(original.launch.customBots.tanks, tanks);
    }
  }
});

test('Matchmaking keeps the stock result if reading settings fails', () => {
  const outcome = {
    ok: true,
    launch: { modeName: 'tank_event_in_random_battles_arcade', customBots: { tanks: [tank('scout')] } },
  };
  const warnings = [];
  const enqueue = wrapEnqueue(() => outcome, () => { throw new Error('settings unavailable'); },
    kinds, (warning) => warnings.push(warning));
  assert.equal(enqueue({ userId: 'local-player' }), outcome);
  assert.equal(warnings.length, 1);
});

test('Aircraft and ships use stock economy classes and capital-ship tags', () => {
  const vehicles = [
    ['fighter', 'exp_fighter'], ['attacker', 'exp_assault'], ['bomber', 'exp_bomber'],
    ['boat', 'exp_torpedo_boat'], ['barge', 'exp_naval_ferry_barge'],
    ['destroyer', 'exp_destroyer'], ['cruiser', 'exp_cruiser'], ['capital', 'exp_cruiser'],
    ['submarine', 'exp_destroyer'], ['helicopter', 'exp_helicopter'],
  ].map(([name, unitClass]) => ({ name, unitClass }));
  const blocks = [
    ['capital', 'type_battlecruiser'], ['submarine', 'type_submarine'],
  ].map(([name, tag]) => ({
    name, blocks: [{ name: 'tags', params: [{ name: tag, value: { type: 'bool', value: true } }] }],
  }));
  assert.deepEqual(Object.fromEntries(classifyVehicles(vehicles, { blocks })), {
    fighter: 'fighter', attacker: 'attacker', bomber: 'bomber',
    boat: 'coastal', barge: 'coastal', destroyer: 'navalDestroyer', cruiser: 'cruiser', capital: 'capital',
  });
});

test('New air and naval settings default to stock and are validated independently', () => {
  const { ground, air, naval } = readSavedSettings();
  assert.equal(air.mode, 'stock');
  assert.equal(naval.mode, 'stock');
  const customAir = custom({ fighter: 50, attacker: 25, bomber: 25 });
  assert.deepEqual(readSavedSettings({ air: customAir, naval: customAir }), { air: customAir, naval, ground });
  assert.equal(parseSettings('naval', customAir), null);
  assert.equal(parseSettings('air', custom({ fighter: 50, attacker: 25, bomber: 20 })), null);
  assert.equal(parseSettings(['air'], customAir), null);
});

test('Air Arcade and Realistic reweight only aircraft and preserve loadouts', () => {
  const aircraftLoadout = { weapon: 'stock-preset' };
  const fighter = { ...tank('fighter'), aircraftLoadout };
  const aircrafts = [fighter, tank('bomber'), tank('bomber', 'germany')];
  const ships = [tank('boat')];
  const classByName = new Map([['fighter', 'fighter'], ['bomber', 'bomber']]);
  const air = custom({ fighter: 80, attacker: 0, bomber: 20 });
  for (const modeName of ['air_arcade', 'air_realistic']) {
    const original = { ok: true, launch: { modeName, customBots: { aircrafts, ships } } };
    const stockEnqueue = wrapEnqueue(() => original, readSavedSettings, classByName, assert.fail);
    assert.equal(stockEnqueue({}), original);
    const enqueue = wrapEnqueue(() => original, () => readSavedSettings({ air }), classByName, assert.fail);
    const result = enqueue({}).launch.customBots;
    assert.deepEqual(result.aircrafts, [
      { ...fighter, weight: .8 }, { ...tank('bomber'), weight: .2 }, tank('bomber', 'germany'),
    ]);
    assert.equal(result.aircrafts[0].aircraftLoadout, aircraftLoadout);
    assert.equal(result.ships, ships);
  }
});

test('Naval Arcade and Realistic reweight only ships and fall back within each nation', () => {
  const aircrafts = [tank('fighter')];
  const unknown = { ...tank('unknown', 'japan'), weight: 3 };
  const ships = [tank('boat'), tank('boat2'), tank('cruiser'), tank('capital', 'germany'), unknown];
  const classByName = new Map([['boat', 'coastal'], ['boat2', 'coastal'], ['cruiser', 'cruiser'], ['capital', 'capital']]);
  const naval = custom({ coastal: 0, navalDestroyer: 0, cruiser: 0, capital: 100 });
  for (const modeName of ['ship_event_in_random_battles_arcade', 'ship_event_in_random_battles_realistic']) {
    const original = { ok: true, launch: { modeName, customBots: { aircrafts, ships } } };
    const stockEnqueue = wrapEnqueue(() => original, readSavedSettings, classByName, assert.fail);
    assert.equal(stockEnqueue({}), original);
    const enqueue = wrapEnqueue(() => original, () => readSavedSettings({ naval }), classByName, assert.fail);
    const result = enqueue({}).launch.customBots;
    assert.deepEqual(result.ships, [
      { ...tank('boat'), weight: .25 }, { ...tank('boat2'), weight: .25 },
      { ...tank('cruiser'), weight: .5 }, tank('capital', 'germany'), unknown,
    ]);
    assert.equal(result.ships.at(-1), unknown);
    assert.equal(result.aircrafts, aircrafts);
  }
});
