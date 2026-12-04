const {test,expect}=require("@playwright/test");
const base=process.env.HR_WEB_URL,api=process.env.HR_API_URL+"/api/v1";
test("HR dashboard live data, navigation and mobile layout",async({page,request})=>{
 const login=await request.post(api+"/auth/login",{data:{email:"hr@gaintacademy.com",password:"Password@123"}});expect(login.ok()).toBeTruthy();
 const headers={Authorization:"Bearer "+(await login.json()).access_token};
 const post=async(path,data)=>{const r=await request.post(api+path,{headers,data});expect(r.status(),await r.text()).toBe(201);return r.json()};
 const accounts=await (await request.get(api+"/hr/staff-accounts",{headers})).json();
 const ids={};for(const kind of ["Department","Designation","Shift"]){ids[kind]=(await post("/hr/masters",{kind,code:"ACCEPT-"+kind,name:kind==="Department"?"Science":kind,...(kind==="Shift"?{start_time:"09:00",end_time:"17:00"}:{})})).id}
 const before=await (await request.get(api+"/dashboard",{headers})).json();const day=before.as_of;
 const employees=[];
 for(const role of ["Teacher","Accounts","Campus Admin","Auditor"]){employees.push(await post("/hr/employees",{user_id:accounts.find(x=>x.role===role).id,code:"ACCEPT-"+role,department_id:ids.Department,designation_id:ids.Designation,shift_id:ids.Shift,joined:day,active:role!=="Auditor"}))}
 await post("/hr/attendance",{employee_id:employees[0].id,day,status:"Present",check_in:"09:00"});
 await post("/hr/attendance",{employee_id:employees[1].id,day,status:"Absent"});
 await post("/hr/salaries",{employee_id:employees[0].id,effective_month:day.slice(0,7),basic_paise:3000000,allowance_paise:500000,deduction_paise:200000});
 await post("/hr/payroll",{employee_id:employees[0].id,month:day.slice(0,7)});
 await post("/hr/candidates",{name:"Acceptance candidate",email:"acceptance@example.test",position:"Teacher"});
 await post("/hr/evaluations",{employee_id:employees[0].id,period:day.slice(0,7),score:90,feedback:"Acceptance test"});
 const r=await request.get(api+"/dashboard",{headers});expect(r.ok()).toBeTruthy();const data=await r.json();
 const cards=Object.fromEntries(data.cards.map(x=>[x.label,x.value]));
 expect(cards["Active employees"]).toBe(3);expect(cards["Inactive employees"]).toBe(1);
 expect(cards["Present today"]).toBe(1);expect(cards["Absent today"]).toBe(1);expect(cards["Attendance not marked"]).toBe(1);
 expect(cards["Payroll awaiting approval"]).toBe(1);expect(cards["Active candidates"]).toBe(1);expect(cards["Performance evaluations"]).toBe(1);
 expect(data.sections.departments).toEqual([{name:"Science",count:3}]);
 expect(data.sections.payroll.find(x=>x.status==="Draft")).toEqual({status:"Draft",count:1,amount_paise:3300000});
 expect(data.sections.attendance.at(-1)).toMatchObject({Present:1,Absent:1});
 await page.goto(base);await page.getByLabel("Email address").fill("hr@gaintacademy.com");await page.locator("#login-password").fill("Password@123");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("heading",{name:"HR dashboard",exact:true})).toBeVisible();
 for(const card of data.cards){const el=page.locator(".kpi").filter({has:page.getByText(card.label,{exact:true})});await expect(el.locator("strong")).toHaveText(String(card.value));}
 await expect(page.getByRole("heading",{name:"Attendance — last 7 days"})).toBeVisible();
 await page.getByRole("button",{name:"Refresh",exact:true}).click();await expect(page.getByRole("heading",{name:"HR dashboard",exact:true})).toBeVisible();
 await post("/hr/attendance",{employee_id:employees[2].id,day,status:"Present"});
 await page.getByRole("button",{name:"Refresh",exact:true}).click();
 await expect(page.locator(".kpi").filter({has:page.getByText("Present today",{exact:true})}).locator("strong")).toHaveText("2");
 await expect(page.locator(".kpi").filter({has:page.getByText("Attendance not marked",{exact:true})}).locator("strong")).toHaveText("0");
 await page.screenshot({path:process.env.HR_EVIDENCE+"/desktop.png",fullPage:true});
 await page.setViewportSize({width:390,height:844});await expect(page.getByRole("heading",{name:"HR dashboard",exact:true})).toBeVisible();await page.screenshot({path:process.env.HR_EVIDENCE+"/mobile.png",fullPage:true});
 await page.setViewportSize({width:1280,height:900});await page.locator(".kpi").filter({has:page.getByText("Active employees",{exact:true})}).getByRole("button",{name:"View details"}).click();await expect(page.getByRole("heading",{name:"Staff and HR masters",exact:true})).toBeVisible();
});
