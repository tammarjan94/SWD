'use strict';
// A small, offline TF-IDF nearest-neighbour intent classifier. Answers are grounded in the selected point data.
const Analyst = (() => {
  const examples = {
    phase: [
      'show me mjo phase',
      'what is rmm amplitude',
      'is the madden julian oscillation active',
      'which mjo phase favours rain',
      'does rmm support wet weather',
    ],
    skill: [
      'can i trust it',
      'how accurate are predictions',
      'how reliable is it',
      'forecast confidence',
      'show model skill scores',
      'historical test performance',
      'what is brier score',
    ],
    models: [
      'why do models disagree',
      'compare ecmwf and cfsv2',
      'different from global models',
      'nmme vs tmd',
      'show seas5 predictions',
      'what do other models say',
      'are there differences between models',
    ],
    analogues: [
      'show analog years',
      'which years are similar',
      'historical twins',
      'which year is closest',
      'past seasons that match',
      'analogues',
      'matching historical patterns',
    ],
    mechanism: [
      'what could change it',
      'what is preventing rain',
      'monsoon break',
      'will western disturbances arrive',
      'could a wd affect us',
      'what would increase rainfall',
      'what could suppress the rain',
      'what if circulation shifts',
      'why does the monsoon fail',
    ],
    temperature: [
      'how hot will it be',
      'is this month warmer',
      'temperature trend',
      'average temperatures in summer',
      'is it colder than usual',
      'is winter cooling',
      'mean temperature anomaly',
      'expected heat',
      'warmer or cooler',
      'very warm month',
    ],
    extreme: [
      'any heatwave danger',
      'risk of extreme rainfall',
      'drought potential',
      'flood chances',
      'tropical cyclones',
      'wind and dust storms',
      'cold waves',
      'heavy rain risk',
      'are there severe hazards',
    ],
    wet: [
      'why this outlook',
      'why dry',
      'why is rainfall below normal',
      'why is it wetter',
      'rain this month',
      'will there be showers',
      'how much precipitation',
      'is rain likely',
      'what factors support rainfall',
      'monthly weather summary',
      'what are the key drivers',
      'why is sindh expected to remain dry',
      'what is the forecast',
    ],
  };
  const stop = new Set(
    'a an and at are as be by can could does do for how i in is it its me of on or should show than that the there this to us was what when which why will with would'.split(
      ' ',
    ),
  );
  function tokens(s) {
    const a = s.toLowerCase().match(/[a-z0-9]+/g) || [];
    return [
      ...new Set(
        a
          .filter((w) => !stop.has(w))
          .flatMap((w) => [
            w,
            ...(w.length >= 5 ? Array.from({ length: w.length - 2 }, (_, i) => '.' + w.slice(i, i + 3)) : []),
          ]),
      ),
    ];
  }
  const docs = Object.entries(examples).flatMap(([k, v]) => v.map((t) => [k, tokens(t)]));
  const idf = new Map();
  for (const [, list] of docs) for (const w of list) idf.set(w, (idf.get(w) || 0) + 1);
  for (const [w, n] of idf) idf.set(w, Math.log((1 + docs.length) / (1 + n)) + 1);
  const w2 = (w) => (idf.get(w) || 3) ** 2 * (w.startsWith('.') ? 0.12 : 1);
  const norm = (l) => Math.sqrt(l.reduce((s, w) => s + w2(w), 0)) || 1;
  function classify(q) {
    const v = tokens(q);
    if (!v.length) return '';
    const scores = docs
      .map(([k, d]) => [k, d.filter((w) => v.includes(w)).reduce((s, w) => s + w2(w), 0) / (norm(v) * norm(d))])
      .sort((a, b) => b[1] - a[1]);
    return scores[0][1] > 0.22 ? scores[0][0] : '';
  }
  return { classify };
})();
if (typeof module !== 'undefined') module.exports = Analyst;
