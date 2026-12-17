const test=require('node:test');
const assert=require('node:assert/strict');
const {levelFor}=require('../growth-routes');
test('levels advance only at verified-task milestones',()=>{
 assert.equal(levelFor(0).name,'Newcomer');
 assert.equal(levelFor(4).nextName,'Explorer');
 assert.equal(levelFor(5).name,'Explorer');
 assert.equal(levelFor(15).name,'Contributor');
 assert.equal(levelFor(40).name,'Professional');
 assert.equal(levelFor(100).name,'Elite');
});
test('remaining tasks never become negative',()=>{
 assert.equal(levelFor(8).remaining,7);
 assert.equal(levelFor(101).remaining,0);
 assert.equal(levelFor(-4).name,'Newcomer');
});