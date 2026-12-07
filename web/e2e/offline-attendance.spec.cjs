const {test,expect}=require("@playwright/test");
const api="http://127.0.0.1:8199/api/v1";
async function auth(request,role){
 const response=await request.post(api+"/auth/login",{data:{email:role+"@gaintacademy.com",password:"Password@123"}});
 expect(response.ok()).toBeTruthy();return {Authorization:"Bearer "+(await response.json()).access_token};
}
async function prepare(page,request){
 const admin=await auth(request,"admin"),teacher=await auth(request,"teacher");
 const people=await (await request.get(api+"/users",{headers:admin})).json();
 const student=people.find(u=>u.email==="student@gaintacademy.com"),operator=people.find(u=>u.email==="teacher@gaintacademy.com");
 const code="offline-"+Date.now()+"-"+Math.random().toString(36).slice(2,7);
 const created=await request.post(api+"/academic/groups",{headers:admin,data:{code,name:code,academic_year:"2026-27",campus_id:1}});expect(created.status()).toBe(201);
 const gid=(await created.json()).id;
 for(const user of [student,operator])expect((await request.post(api+`/academic/groups/${gid}/allocations`,{headers:admin,data:{user_id:user.id}})).status()).toBe(201);
 await page.setViewportSize({width:390,height:844});await page.goto("/");
 await page.getByLabel("Email address").fill("teacher@gaintacademy.com");await page.locator("#login-password").fill("Password@123");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await page.getByRole("button",{name:"Open navigation",exact:true}).click();await page.getByRole("navigation",{name:"Role navigation"}).getByRole("button",{name:"Attendance",exact:true}).click();
 await page.getByRole("combobox",{name:"Academic group",exact:true}).selectOption(String(gid));await page.getByRole("combobox",{name:"Student",exact:true}).selectOption(String(student.id));
 await page.getByLabel("Date",{exact:true}).fill("2001-01-01");
 await expect(page.getByRole("button",{name:"Save attendance",exact:true})).toBeEnabled();
 return {gid,student,teacher};
}
test("offline attendance is visible locally and automatically reaches the real API on reconnect",async({page,request,context})=>{
 const {gid,student,teacher}=await prepare(page,request);
 await context.setOffline(true);await page.getByRole("button",{name:"Save attendance",exact:true}).click();
 await expect(page.getByRole("status").filter({hasText:"Pending synchronization"})).toBeVisible();
 await expect(page.getByRole("region",{name:"Pending attendance"})).toContainText("Present");
 await context.setOffline(false);await expect(page.getByRole("region",{name:"Pending attendance"})).toHaveCount(0);
 const records=await (await request.get(api+`/academic/groups/${gid}/attendance`,{headers:teacher})).json();expect(records.some(row=>row.student_id===student.id&&row.day==="2001-01-01"&&row.status==="Present")).toBeTruthy();
});
test("reconnect exposes conflicts without overwriting another teacher's newer mark",async({page,request,context})=>{
 const {gid,student,teacher}=await prepare(page,request);
 await context.setOffline(true);await page.getByRole("button",{name:"Save attendance",exact:true}).click();
 await expect(page.getByRole("status").filter({hasText:"Pending synchronization"})).toBeVisible();
 expect((await request.post(api+`/academic/groups/${gid}/attendance`,{headers:teacher,data:{student_id:student.id,day:"2001-01-01",status:"Absent"}})).ok()).toBeTruthy();
 await context.setOffline(false);await expect(page.getByRole("region",{name:"Pending attendance"})).toContainText("Conflict");
 const records=await (await request.get(api+`/academic/groups/${gid}/attendance`,{headers:teacher})).json();expect(records.find(row=>row.student_id===student.id).status).toBe("Absent");
});
