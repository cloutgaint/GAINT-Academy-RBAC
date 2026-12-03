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
 await page.getByLabel("Email",{exact:true}).fill("browser-"+Date.now()+"@example.test");
 await page.getByLabel("Academic group").selectOption(String(group.id));
 await page.getByRole("button",{name:"Register application"}).click();
 const row=page.getByRole("row").filter({hasText:"Browser applicant"});await expect(row).toContainText("Pending");
 await row.getByRole("button",{name:"Approved",exact:true}).click();await expect(row).toContainText("Approved");
 await row.getByLabel("Initial password").fill("BrowserTest@12345");await row.getByRole("button",{name:"Enroll",exact:true}).click();await expect(row).toContainText("Enrolled");
 await page.locator(".topuser").getByRole("button",{name:"Logout"}).click();
 await login(page,"student");await nav(page,"Results");
 await page.getByLabel("Academic group").selectOption(String(group.id));
 await expect(page.locator("#academy-report-card")).toContainText("85%");
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Download PDF"}).click();expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
});
