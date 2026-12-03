export const classes = ['light', 'medium', 'heavy', 'destroyer', 'spaa'];
export const defaults = Object.freeze({
  mode: 'custom',
  percentages: Object.freeze({
    light: 15,
    medium: 50,
    heavy: 10,
    destroyer: 20,
    spaa: 5,
  }),
});

export function parseSettings(value) {
  if (!value || !value.percentages) return null;
  const mode = value.mode === 'random' ? 'stock' : value.mode;
  if (mode !== 'stock' && mode !== 'custom') return null;
  const entries = classes.map((kind) => [kind, value.percentages[kind]]);
  if (entries.some(([, value]) => !Number.isInteger(value) || value < 0 || value > 100)) return null;
  if (entries.reduce((sum, [, value]) => sum + value, 0) !== 100) return null;
  return { mode, percentages: Object.fromEntries(entries) };
}

const classByEconomyType = new Map([
  ['exp_heavy_tank', 'heavy'],
  ['exp_tank_destroyer', 'destroyer'],
  ['exp_SPAA', 'spaa'],
]);
const classByTag = new Map([
  ['type_light_tank', 'light'],
  ['type_medium_tank', 'medium'],
  ['type_heavy_tank', 'heavy'],
  ['type_tank_destroyer', 'destroyer'],
  ['type_missile_tank', 'destroyer'],
  ['type_spaa', 'spaa'],
]);

export function classifyVehicles(vehicles, unitTags) {
  const tagsByVehicle = new Map(unitTags.blocks.map((vehicle) => [
    vehicle.name,
    vehicle.blocks.find((block) => block.name === 'tags')?.params ?? [],
  ]));
  const classByName = new Map();
  for (const vehicle of vehicles) {
    let kind = classByEconomyType.get(vehicle.unitClass);
    if (!kind && vehicle.unitClass === 'exp_tank') {
      const tags = tagsByVehicle.get(vehicle.name) ?? [];
      kind = tags
        .filter(({ value }) => value.type === 'bool' && value.value)
        .map(({ name }) => classByTag.get(name))
        .find(Boolean);
    }
    if (kind) classByName.set(vehicle.name, kind);
  }
  return classByName;
}

export function applyGroundMix(tanks, classByName, settings) {
  const byCountry = Map.groupBy(tanks, ({ country }) => country);
  const weights = new Map();
  for (const candidates of byCountry.values()) {
    const classified = candidates.filter(({ name }) => classByName.has(name));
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
  return tanks.flatMap((vehicle) => {
    const weight = weights.get(vehicle);
    if (weight === undefined) return [vehicle];
    return weight > 0 ? [{ ...vehicle, weight }] : [];
  });
}

const groundModes = new Set([
  'tank_event_in_random_battles_arcade',
  'tank_event_in_random_battles_historical',
]);

export function wrapEnqueue(enqueue, readSettings, classByName, warn) {
  return function (input) {
    const outcome = enqueue.call(this, input);
    if (!outcome.ok || !groundModes.has(outcome.launch.modeName)) return outcome;
    try {
      const settings = readSettings(input.userId);
      if (settings.mode === 'stock') return outcome;
      const { launch } = outcome;
      const tanks = applyGroundMix(launch.customBots.tanks, classByName, settings);
      return { ...outcome, launch: { ...launch, customBots: { ...launch.customBots, tanks } } };
    } catch (error) {
      warn(`AI ground mix could not be applied: ${error.message}`);
      return outcome;
    }
  };
}
