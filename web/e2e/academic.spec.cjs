const {test,expect}=require("@playwright/test");
const base="http://127.0.0.1:5179", api="http://127.0.0.1:8199/api/v1";
const password="Password@123";
async function login(page,role){
 await page.goto(base);
 await page.getByLabel("Email address").fill(role+"@gaintacademy.com");
 await page.locator("#login-password").fill(password);
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("navigation",{name:"Role navigation"})).toBeVisible();
}
async function nav(page,name){await page.getByRole("navigation",{name:"Role navigation"}).getByRole("button",{name,exact:true}).click()}
test("academic admission and published report download",async({page,request})=>{
 const auth=async role=>({Authorization:"Bearer "+(await (await request.post(api+"/auth/login",{data:{email:role+"@gaintacademy.com",password}})).json()).access_token});
 const headers=await auth("admin");
 const post=async(path,data)=>{const r=await request.post(api+path,{headers,data});expect(r.ok()).toBeTruthy();return r.json()};
 const group=await post("/academic/groups",{code:"E2E-"+Date.now(),name:"Browser acceptance group",academic_year:"2026-27",campus_id:1});
 const student=await (await request.get(api+"/auth/me",{headers:await auth("student")})).json();
 await post("/academic/groups/"+group.id+"/allocations",{user_id:student.id});
 const item=await post("/academic/groups/"+group.id+"/items",{kind:"Exams",title:"Browser exam",subject:"Mathematics",day:"2026-12-01"});
 const path="/academic/groups/"+group.id+"/items/"+item.id;
 expect((await request.put(api+path+"/grade",{headers,data:{student_id:student.id,marks:85}})).ok()).toBeTruthy();
 await post(path+"/publish",{});
 await login(page,"admin");await nav(page,"Admissions");
 await page.getByLabel("Applicant").fill("Browser applicant");
 const applicantEmail="browser-"+Date.now()+"@example.test";
 await page.getByLabel("Email",{exact:true}).fill(applicantEmail);
 await page.getByLabel("Academic group").selectOption(String(group.id));
 await page.getByRole("button",{name:"Register application"}).click();
 const row=page.getByRole("row").filter({hasText:applicantEmail});await expect(row).toContainText("Pending");
 await row.getByRole("button",{name:"Approved",exact:true}).click();await expect(row).toContainText("Approved");
 await row.getByLabel("Initial password").fill("BrowserTest@12345");await row.getByRole("button",{name:"Enroll",exact:true}).click();await expect(row).toContainText("Enrolled");
 await page.locator(".topuser").getByRole("button",{name:"Logout"}).click();
 await expect(page.getByLabel("Email address")).toBeVisible();
 await login(page,"student");await nav(page,"Results");
 await page.getByLabel("Academic group").selectOption(String(group.id));
 await expect(page.locator("#academy-report-card")).toContainText("85%");
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Download PDF"}).click();const file=await download;expect(file.suggestedFilename()).toMatch(/\.pdf$/);await file.saveAs(process.env.ACADEMY_EVIDENCE+"/report-card.pdf");await page.locator("#academy-report-card").screenshot({path:process.env.ACADEMY_EVIDENCE+"/report-card-browser.png"});
});

test("parent leave request and admin approval",async({page})=>{
 await login(page,"parent");await nav(page,"Leave Request");
 const child=page.getByLabel("Child");await expect(child.locator("option")).toHaveCount(2);await child.selectOption({index:1});
 const day=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
 await page.getByLabel("From",{exact:true}).fill(day);await page.getByLabel("To",{exact:true}).fill(day);
 const reason="Browser leave "+Date.now();await page.getByLabel("Reason").fill(reason);
 await page.getByRole("button",{name:"Request leave",exact:true}).click();
 await expect(page.getByRole("row").filter({hasText:reason})).toContainText("Pending");
 await page.locator(".topuser").getByRole("button",{name:"Logout"}).click();
 await expect(page.getByLabel("Email address")).toBeVisible();
 await login(page,"admin");await nav(page,"Academics");
 const row=page.getByRole("row").filter({hasText:reason});await row.getByRole("button",{name:"Approved",exact:true}).click();await expect(row).toContainText("Approved");
});
test("academic masters and timetable",async({page,request})=>{
 const auth=async role=>({Authorization:"Bearer "+(await (await request.post(api+"/auth/login",{data:{email:role+"@gaintacademy.com",password}})).json()).access_token});
 const headers=await auth("admin");
 const teacher=await (await request.get(api+"/auth/me",{headers:await auth("teacher")})).json();
 const tag=String(Date.now());
 const g=await request.post(api+"/academic/groups",{headers,data:{code:"T-"+tag,name:"Timetable "+tag,academic_year:"2026-27",campus_id:1}});expect(g.ok()).toBeTruthy();const group=await g.json();
 expect((await request.post(api+"/academic/groups/"+group.id+"/allocations",{headers,data:{user_id:teacher.id}})).ok()).toBeTruthy();
 await login(page,"admin");await nav(page,"Academics");
 await page.getByLabel("Code",{exact:true}).fill("S-"+tag);await page.getByLabel("Name",{exact:true}).fill("Physics "+tag);await page.getByRole("button",{name:"Add subject"}).click();await expect(page.getByRole("row").filter({hasText:"S-"+tag})).toBeVisible();
 await page.getByLabel("Course code").fill("C-"+tag);await page.getByLabel("Course name").fill("Science "+tag);await page.getByLabel("Semester count").fill("2");await page.getByRole("button",{name:"Add course"}).click();await expect(page.getByRole("row").filter({hasText:"C-"+tag})).toBeVisible();
 const allocation=page.locator("form").filter({has:page.getByRole("button",{name:"Allocate subject"})});
 await allocation.getByRole("combobox",{name:"Course",exact:true}).selectOption({label:"Science "+tag});await allocation.getByLabel("Semester",{exact:true}).fill("1");await allocation.getByRole("combobox",{name:"Subject",exact:true}).selectOption({label:"Physics "+tag});await allocation.getByRole("button",{name:"Allocate subject"}).click();
 await expect(allocation.getByLabel("Semester",{exact:true})).toHaveValue("");
 await nav(page,"Timetable");await page.getByRole("combobox",{name:"Group",exact:true}).selectOption(String(group.id));
 await page.getByRole("combobox",{name:"Subject",exact:true}).selectOption({label:"Physics "+tag});await page.getByRole("combobox",{name:"Teacher",exact:true}).selectOption(String(teacher.id));await page.getByLabel("Weekday").selectOption("1");await page.getByLabel("Start",{exact:true}).fill("09:00");await page.getByLabel("End",{exact:true}).fill("10:00");await page.getByRole("button",{name:"Add period"}).click();await expect(page.getByRole("row").filter({hasText:"Physics "+tag})).toContainText("09:00");
});
