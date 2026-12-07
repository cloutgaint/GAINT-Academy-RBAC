export function examDeadline(value){
 if(!value)return null;
 const parsed=Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(value)?value:value+"+05:30");
 return Number.isFinite(parsed)?parsed:0;
}
export function examRemaining(deadline,now){
 return deadline===null?null:Math.max(0,Math.ceil((deadline-now)/1000));
}
export function examAnswers(questions,answers){
 if(!questions.length||questions.some((q,i)=>!q.choices.includes(answers[i])))return null;
 return questions.map((_,i)=>answers[i]);
}
