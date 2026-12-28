const assert = require('node:assert/strict'),
  A = require('../app/assets/analyst.js');
const cases = {
  phase: ['MJO now?', 'Which RMM phase today?'],
  skill: ['How good was historical performance?', 'Is the prediction reliable?'],
  models: ['ECMWF vs TMD?', 'Do global models agree?'],
  analogues: ['Any past years like this?', 'Show the closest match.'],
  mechanism: ['Could a monsoon break affect this?', 'What might change the picture?'],
  temperature: ['How warm is the month?', 'Expected temperature this season?'],
  extreme: ['Is there a flood risk?', 'Should we expect extreme rain?'],
  wet: ['Why is the precipitation low?', 'Will the month be dry?'],
  '': ['hello', 'football results'],
};
let n = 0,
  hit = 0;
for (const [k, l] of Object.entries(cases))
  for (const q of l) {
    n++;
    if (k === A.classify(q)) hit++;
    else console.log(q, k, '=>', A.classify(q));
  }
console.log(hit, 'of', n, 'handwritten routing probes. This does not score forecast accuracy.');
assert(hit >= 14);
