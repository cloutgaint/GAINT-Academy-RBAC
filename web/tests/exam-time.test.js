import test from "node:test";
import assert from "node:assert/strict";
import {examDeadline,examRemaining,examAnswers} from "../src/exam-time.js";
test("exam schedule uses IST for local dates and preserves explicit offsets",()=>{
 assert.equal(examDeadline("2027-01-01T10:00"),Date.parse("2027-01-01T04:30:00Z"));
 assert.equal(examDeadline("2027-01-01T10:00Z"),Date.parse("2027-01-01T10:00Z"));
 assert.equal(examDeadline("invalid"),0);
 assert.equal(examDeadline(""),null);
});
test("countdown rounds up and stops at zero",()=>{
 assert.equal(examRemaining(10000,9001),1);
 assert.equal(examRemaining(10000,10000),0);
 assert.equal(examRemaining(10000,11000),0);
 assert.equal(examRemaining(null,11000),null);
});
test("submission requires valid ordered answers",()=>{
 const questions=[{choices:["A","B"]},{choices:["C","D"]}];
 assert.deepEqual(examAnswers(questions,{1:"D",0:"A"}),["A","D"]);
 assert.equal(examAnswers(questions,{0:"A"}),null);
 assert.equal(examAnswers(questions,{0:"X",1:"D"}),null);
 assert.equal(examAnswers([],{}),null);
});
