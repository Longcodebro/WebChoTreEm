import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCareStageGroups, buildEggLevelGroups } from './index';

test('buildEggLevelGroups chia 30 câu thành đúng 10 level (gà 1-3, vịt 4-6, đà điểu 7-10)', () => {
  const groups = buildEggLevelGroups(30);
  assert.equal(groups.length, 10);
  assert.equal(groups[0].animalType, 'chicken');
  assert.equal(groups[2].animalType, 'chicken');
  assert.equal(groups[3].animalType, 'duck');
  assert.equal(groups[5].animalType, 'duck');
  assert.equal(groups[6].animalType, 'ostrich');
  assert.equal(groups[9].animalType, 'ostrich');
  assert.deepEqual(groups[9].questionIndices, [27, 28, 29]);
});

test('buildEggLevelGroups hoạt động ổn với số câu lẻ (vd 10 câu)', () => {
  const groups = buildEggLevelGroups(10);
  assert.equal(groups.length, 4);
  assert.deepEqual(groups[3].questionIndices, [9]);
});

test('buildCareStageGroups chia 30 câu thành 3 chặng đều 10-10-10', () => {
  const stages = buildCareStageGroups(30);
  assert.equal(stages.length, 3);
  assert.equal(stages[0].questionIndices.length, 10);
  assert.equal(stages[1].questionIndices.length, 10);
  assert.equal(stages[2].questionIndices.length, 10);
});
