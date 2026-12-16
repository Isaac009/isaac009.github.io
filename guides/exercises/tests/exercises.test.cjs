'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {test} = require('node:test');
const {pages, load, generate} = require('../build.cjs');

function matches(row, goals) {
  return goals.every(([i,a,b]) =>
    (a === null || row[i] >= a-1e-9) && (b === null || row[i] <= b+1e-9));
}

function checkControls(controls, values) {
  assert.equal(values.length, controls.length);
  controls.forEach(([name, low, high, step], i) => {
    const v = values[i], n = (v-low)/step;
    assert.ok(Number.isFinite(v) && v >= low && v <= high, name+' out of range: '+v);
    assert.ok(Math.abs(n-Math.round(n)) < 1e-7, name+' outside step lattice: '+v);
  });
}

for (const course of new Set(pages.map(p => p.course))) {
  const data = load(course);
  const fixtures = require('./' + course + '.json');
  const group = pages.filter(p => p.course === course);
  const ids = group.flatMap(p => p.ids);
  test(course + ' covers its sections exactly once', () => {
    assert.deepEqual([...data.keys()].sort(), [...ids].sort());
    assert.deepEqual(Object.keys(fixtures).sort(), [...ids].sort());
  });
  for (const page of group) {
    test(page.file + ' matches its generator, anchors and exercise order', () => {
      const {target, html} = generate(page, data);
      assert.equal(fs.readFileSync(target,'utf8') === html,true,'Regenerate the changed HTML with node guides/exercises/build.cjs');
      assert.deepEqual(Array.from(html.matchAll(/data-exercise="([^"]+)"/g),m=>m[1]),page.ids);
      assert.deepEqual(Array.from(html.matchAll(/<a [^>]*data-jump="([^"]+)"/g),m=>m[1]),ids);
      assert.equal(html.match(/src="[^"]*exercises\/engine.js"/g)?.length,1);
      assert.equal(html.match(/class="fx-index"/g)?.length,1);
      assert.equal(html.match(/class="fx-stage"/g)?.length,page.ids.length);
      for (const id of page.ids) assert.equal(html.split('id="practice-'+id+'"').length,2);
    });
  }
  for (const [id,item] of data) {
    test(id + ' has three solvable levels and finite chart samples', () => {
      assert.equal(item.levels.length,3);
      assert.equal(fixtures[id].length,3);
      assert.ok(item.intro && item.title && item.model);
      assert.ok(item.metrics.length >= 2 && item.controls.length >= 2);
      const compute = values => {
        const results = item.compute(values);
        assert.equal(results.length,item.metrics.length);
        assert.ok(results.every(Number.isFinite),id+' nonfinite at '+values);
        return results;
      };
      for (const [index,level] of item.levels.entries()) {
        const solution = fixtures[id][index];
        assert.ok(level.task && level.question && level.why && level.hint);
        assert.equal(level.choices.length,3);
        assert.equal(new Set(level.choices).size,3);
        assert.ok([0,1,2].includes(level.answer));
        checkControls(item.controls, level.start);
        checkControls(item.controls, solution);
        assert.ok(level.active.length && level.goals.length);
        assert.equal(new Set(level.goals.map(([i])=>i)).size,level.goals.length,'combine bounds for the same metric');
        assert.ok(level.active.every(i => item.controls[i]));
        assert.ok(level.goals.every(([i,a,b]) => item.metrics[i] && (a !== null || b !== null)));
        assert.equal(matches(compute(level.start),level.goals),false,'already solved at level '+index);
        assert.equal(matches(compute(solution),level.goals),true,'invalid solution for level '+index);
        for (const [i,[,min,max,step]] of item.controls.entries()) {
          if (!level.active.includes(i)) {
            assert.equal(level.start[i],solution[i],'solution changed a fixed control');
            continue;
          }
          const ticks = Math.round((max-min)/step);
          for (const base of [solution,level.start]) {
            const v = [...base];
            for (let k=0; k<=Math.min(ticks,200); k++) {
              v[i] = +(min+Math.round(ticks*k/Math.min(ticks,200))*step).toFixed(10);
              compute(v);
            }
          }
        }
      }
    });
  }
}

test('reference calculations agree with the teaching examples and recorded checkpoints', () => {
  const dp = load('diffusion');
  assert.deepEqual(dp.get('dp-foundations-coordinates').compute([80,51]),[2,-1,Math.sqrt(5)]);
  assert.equal(dp.get('dp-activities-score').compute([80,10,10])[0],80);
  const [wins,decisive,all] = dp.get('dp-activities-horizons').compute([11,3]);
  assert.equal(wins,16);
  assert.equal(decisive,1600/27);
  assert.equal(all,1600/30);
  const flow = load('flow');
  const checkpoints = require('../../flow/trace.json').trainingDistribution.trainingProgress.checkpoints;
  checkpoints.forEach(({updates,heldOutMSE}, i) => {
    assert.deepEqual(flow.get('flow-training-progress').compute([i,10,3]),[heldOutMSE,3*updates,updates*.03]);
  });
  assert.deepEqual(flow.get('flow-basics').compute([.25,8,-4]),[82,49,.25]);
  assert.deepEqual(load('g1').get('g1-index').compute([50,500,5]),[20,10,15]);
  const ppo = load('rl').get('rl-ppo');
  assert.equal(ppo.compute([1.4,1,.2])[0],1.2);
  assert.equal(ppo.compute([1.4,-1,.2])[0],-1.4);
});
