const preset = (mode, percentages) => Object.freeze({ mode, percentages: Object.freeze(percentages) });
const defaults = {
  ground: preset('custom', { light: 15, medium: 50, heavy: 10, destroyer: 20, spaa: 5 }),
  air: preset('stock', { fighter: 34, attacker: 33, bomber: 33 }),
  naval: preset('stock', { coastal: 25, navalDestroyer: 25, cruiser: 25, capital: 25 }),
};

export function parseSettings(area, value) {
  if (typeof area !== 'string' || !Object.hasOwn(defaults, area) || !value?.percentages) return null;
  const { mode } = value;
  if (mode !== 'stock' && mode !== 'custom') return null;
  const entries = Object.keys(defaults[area].percentages).map((kind) => [kind, value.percentages[kind]]);
  if (entries.some(([, value]) => !Number.isInteger(value) || value < 0 || value > 100)) return null;
  if (entries.reduce((sum, [, value]) => sum + value, 0) !== 100) return null;
  return { mode, percentages: Object.fromEntries(entries) };
}

export function readSavedSettings(value) {
  return {
    ground: parseSettings('ground', value?.ground) ?? defaults.ground,
    air: parseSettings('air', value?.air) ?? defaults.air,
    naval: parseSettings('naval', value?.naval) ?? defaults.naval,
  };
}

const classByEconomyType = new Map([
  ['exp_heavy_tank', 'heavy'],
  ['exp_tank_destroyer', 'destroyer'],
  ['exp_SPAA', 'spaa'],
  ['exp_fighter', 'fighter'],
  ['exp_assault', 'attacker'],
  ['exp_bomber', 'bomber'],
  ['exp_torpedo_boat', 'coastal'],
  ['exp_gun_boat', 'coastal'],
  ['exp_torpedo_gun_boat', 'coastal'],
  ['exp_submarine_chaser', 'coastal'],
  ['exp_naval_ferry_barge', 'coastal'],
]);
const classByTag = new Map([
  ['type_light_tank', 'light'],
  ['type_medium_tank', 'medium'],
  ['type_heavy_tank', 'heavy'],
  ['type_tank_destroyer', 'destroyer'],
  ['type_missile_tank', 'destroyer'],
  ['type_spaa', 'spaa'],
]);

const capitalShipTags = new Set(['type_battleship', 'type_battlecruiser']);

export function classifyVehicles(vehicles, unitTags) {
  const tagsByVehicle = new Map(unitTags.blocks.map((vehicle) => [
    vehicle.name,
    vehicle.blocks.find((block) => block.name === 'tags')?.params ?? [],
  ]));
  const classByName = new Map();
  for (const vehicle of vehicles) {
    let kind = classByEconomyType.get(vehicle.unitClass);
    if (!kind) {
      const tags = (tagsByVehicle.get(vehicle.name) ?? [])
        .filter(({ value }) => value.type === 'bool' && value.value)
        .map(({ name }) => name);
      if (vehicle.unitClass === 'exp_tank') {
        kind = tags.map((tag) => classByTag.get(tag)).find(Boolean);
      } else if (vehicle.unitClass === 'exp_cruiser' || vehicle.unitClass === 'exp_ship') {
        kind = tags.some((tag) => capitalShipTags.has(tag)) ? 'capital' : 'cruiser';
      } else if (vehicle.unitClass === 'exp_destroyer' && !tags.includes('type_submarine')) {
        kind = 'navalDestroyer';
      }
    }
    if (kind) classByName.set(vehicle.name, kind);
  }
  return classByName;
}

export function applyMix(pool, classByName, settings) {
  const byCountry = Map.groupBy(pool, ({ country }) => country);
  const weights = new Map();
  for (const candidates of byCountry.values()) {
    const classified = candidates.filter(({ name }) => Object.hasOwn(settings.percentages, classByName.get(name)));
    if (classified.length === 0) continue;
    const buckets = Map.groupBy(classified, ({ name }) => classByName.get(name));
    const total = [...buckets.keys()].reduce((sum, kind) => sum + settings.percentages[kind], 0);
    for (const [kind, vehicles] of buckets) {
      const share = total === 0 ? 1 / buckets.size : settings.percentages[kind] / total;
      for (const vehicle of vehicles) weights.set(vehicle, share / vehicles.length);
    }
    for (const vehicle of candidates) {
      if (!weights.has(vehicle)) weights.set(vehicle, 0);
    }
  }
  return pool.flatMap((vehicle) => {
    const weight = weights.get(vehicle);
    if (weight === undefined) return [vehicle];
    return weight > 0 ? [{ ...vehicle, weight }] : [];
  });
}

const poolByArea = { ground: 'tanks', air: 'aircrafts', naval: 'ships' };
const areaByMode = new Map([
  ['tank_event_in_random_battles_arcade', 'ground'],
  ['tank_event_in_random_battles_historical', 'ground'],
  ['air_arcade', 'air'],
  ['air_realistic', 'air'],
  ['ship_event_in_random_battles_arcade', 'naval'],
  ['ship_event_in_random_battles_realistic', 'naval'],
]);

export function wrapEnqueue(enqueue, readSettings, classByName, warn) {
  return function (input) {
    const outcome = enqueue.call(this, input);
    if (!outcome.ok) return outcome;
    const { launch } = outcome;
    const area = areaByMode.get(launch.modeName);
    if (!area) return outcome;
    try {
      const settings = readSettings(input.userId)[area];
      if (settings.mode === 'stock') return outcome;
      const pool = poolByArea[area];
      const candidates = applyMix(launch.customBots[pool], classByName, settings);
      return { ...outcome, launch: { ...launch, customBots: { ...launch.customBots, [pool]: candidates } } };
    } catch (error) {
      warn(`AI vehicle mix could not be applied: ${error.message}`);
      return outcome;
    }
  };
}
