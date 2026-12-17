const test=require('node:test');
const assert=require('node:assert/strict');
const {streakReward,previousDate,levelFor}=require('../growth-routes');

test('daily check-in points are predictable and non-cash',()=>{
 assert.equal(streakReward(1),5);
 assert.equal(streakReward(2),10);
 assert.equal(streakReward(3),15);
 assert.equal(streakReward(4),5);
 assert.equal(streakReward(7),50);
 assert.equal(streakReward(14),5);
 assert.equal(streakReward(30),250);
 assert.equal(streakReward(31),5);
});

test('Nairobi calendar dates roll back correctly across month and year boundaries',()=>{
 assert.equal(previousDate('2026-01-01'),'2025-12-31');
 assert.equal(previousDate('2026-12-18'),'2026-12-17');
 assert.equal(previousDate('2026-03-01'),'2026-02-28');
 assert.equal(previousDate('2024-03-01'),'2024-02-29');
});

test('existing work levels remain based on approved task counts',()=>{
 assert.equal(levelFor(0).name,'Newcomer');
 assert.equal(levelFor(5).name,'Explorer');
 assert.equal(levelFor(15).name,'Contributor');
 assert.equal(levelFor(40).name,'Professional');
 assert.equal(levelFor(100).name,'Elite');
});
