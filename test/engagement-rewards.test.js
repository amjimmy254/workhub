const test=require('node:test');
const assert=require('node:assert/strict');
const {dailyCheckinPoints,cashRewardForCheckin}=require('../engagement-routes');
const {levelFor,mondayOf,CHALLENGE_POINTS}=require('../growth-routes');

test('daily check-in points follow the published non-cash schedule',()=>{
 assert.equal(dailyCheckinPoints(1),5);
 assert.equal(dailyCheckinPoints(2),10);
 assert.equal(dailyCheckinPoints(3),15);
 assert.equal(dailyCheckinPoints(4),5);
 assert.equal(dailyCheckinPoints(7),50);
 assert.equal(dailyCheckinPoints(30),250);
 assert.equal(dailyCheckinPoints(31),5);
});

test('challenge rewards are fixed and cannot be configured by members',()=>{
 assert.deepEqual(CHALLENGE_POINTS,{'approved-task-today':15,'academy-lesson-today':10,'weekly-three':30});
});

test('weekly challenge period starts on Monday in Nairobi time',()=>{
 assert.equal(mondayOf('2026-12-18'),'2026-12-14');
 assert.equal(mondayOf('2026-12-14'),'2026-12-14');
 assert.equal(mondayOf('2026-01-01'),'2025-12-29');
});

test('work levels remain based on approved assignments',()=>{
 assert.equal(levelFor(0).name,'Newcomer');
 assert.equal(levelFor(5).name,'Explorer');
 assert.equal(levelFor(15).name,'Contributor');
 assert.equal(levelFor(40).name,'Professional');
 assert.equal(levelFor(100).name,'Elite');
});

test('cash check-in rewards pay KSh 5 on normal days and KSh 20 only for a complete Friday weekday streak',()=>{
 assert.equal(cashRewardForCheckin(1,1),5);
 assert.equal(cashRewardForCheckin(2,2),5);
 assert.equal(cashRewardForCheckin(4,4),5);
 assert.equal(cashRewardForCheckin(5,4),0);
 assert.equal(cashRewardForCheckin(5,5),20);
 assert.equal(cashRewardForCheckin(6,5),5);
 assert.equal(cashRewardForCheckin(7,6),5);
});
