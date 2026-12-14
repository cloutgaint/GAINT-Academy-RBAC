import test from "node:test";
import assert from "node:assert/strict";
import {validateAttendancePayload} from "../src/attendance-input.js";
const mark={student_id:1,day:"2020-01-01",status:"Present",expected_status:"Absent"};
test("revision survives offline validation",()=>assert.equal(validateAttendancePayload({...mark,expected_revision:2}).expected_revision,2));
test("invalid revisions rejected",()=>{for(const revision of [0,-1,1.5,"2"])assert.throws(()=>validateAttendancePayload({...mark,expected_revision:revision}));});
test("legacy requests remain unchanged",()=>assert.deepEqual(validateAttendancePayload(mark),mark));
