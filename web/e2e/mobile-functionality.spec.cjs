const {test,expect}=require("@playwright/test");
const api="http://127.0.0.1:8199/api/v1";
async function enter(page,role,module){
 await page.setViewportSize({width:320,height:740});
 await page.goto("/?institution=university");
 await page.getByLabel("Email address").fill(role+"@gaintacademy.com");
 await page.locator("#login-password").fill("Password@123");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("navigation",{name:"Mobile shortcuts"})).toBeVisible();
 await page.getByRole("button",{name:"Open navigation",exact:true}).click();
 await page.getByRole("navigation",{name:"Role navigation"}).getByRole("button",{name:module,exact:true}).click();
 await expect(page.locator("#main-content")).toHaveAttribute("aria-label",module);
}
async function auth(request,role){
 const response=await request.post(api+"/auth/login",{data:{email:role+"@gaintacademy.com",password:"Password@123"}});
 expect(response.ok()).toBeTruthy();return {Authorization:"Bearer "+(await response.json()).access_token};
}
async function fits(page){
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 const errors=await page.locator("#main-content").evaluate(root=>[...root.querySelectorAll("input:not([type=checkbox]):not([type=radio]),select,textarea,button")].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.height&&(r.width<40||r.height<40||r.right>innerWidth+1)&&!el.closest(".table-scroll");}).map(el=>el.outerHTML.slice(0,150)));
 expect(errors).toEqual([]);
 const smallText=await page.locator("#main-content").evaluate(root=>[...root.querySelectorAll("input:not([type=checkbox]):not([type=radio]),select,textarea")].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.height&&parseFloat(getComputedStyle(el).fontSize)<16}).map(el=>el.outerHTML.slice(0,100)));
 expect(smallText,"Mobile form text must avoid focus zoom").toEqual([]);
}
for(const role of ["admin","teacher"]){
 test(`mobile functional ${role}: create event and persist table row`,async({page,request})=>{
  await enter(page,role,"Events");
  const title=`Mobile ${role} event ${Date.now()}`;
  const form=page.locator("form").filter({has:page.getByLabel("Title",{exact:true})});
  await form.getByLabel("Title",{exact:true}).fill(title);
  await form.getByLabel("Details",{exact:true}).fill("Created from a 320px mobile form");
  await form.getByRole("button",{name:"Create Event",exact:false}).click();
  await expect(page.getByRole("row").filter({hasText:title})).toBeVisible();
  const response=await request.get(api+"/workflows/EVENT",{headers:await auth(request,role)});
  expect(response.ok()).toBeTruthy();expect((await response.json()).some(row=>row.title===title)).toBeTruthy();
  await fits(page);await page.reload();await expect(page.getByRole("navigation",{name:"Mobile shortcuts"})).toBeVisible();
 });
}
test("mobile functional student: update profile and enforce one-time/background consent",async({page,request})=>{
 await enter(page,"student","My Profile");
 const phone="9876543210";
 await page.getByLabel("Phone",{exact:true}).fill(phone);
 await page.getByRole("button",{name:"Save profile"}).click();
 await expect(page.getByRole("status").filter({hasText:"Profile saved"})).toBeVisible();
 const response=await request.get(api+"/profile/me",{headers:await auth(request,"student")});
 expect((await response.json()).phone).toBe(phone);await fits(page);
 await page.getByRole("button",{name:"Open navigation",exact:true}).click();
 await page.getByRole("navigation",{name:"Role navigation"}).getByRole("button",{name:"My Safety",exact:true}).click();
 await expect(page.getByRole("button",{name:"Share current location",exact:true})).toBeDisabled();
 await expect(page.getByRole("button",{name:"Start background sharing",exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:"Revoke tracking consent",exact:true}).click();
 await expect(page.getByRole("status").filter({hasText:"Tracking consent revoked"})).toBeVisible();
 await fits(page);
});
test("mobile functional parent: submit linked child leave",async({page,request})=>{
 await enter(page,"parent","Leave Request");
 await expect(page.getByLabel("Child").locator("option")).toHaveCount(2);
 await page.getByLabel("Child").selectOption({index:1});
 const day=new Date(Date.now()+5*86400000).toISOString().slice(0,10),reason="Mobile leave "+Date.now();
 await page.getByLabel("From",{exact:true}).fill(day);await page.getByLabel("To",{exact:true}).fill(day);
 await page.getByLabel("Reason",{exact:true}).fill(reason);await page.getByRole("button",{name:"Request leave",exact:true}).click();
 await expect(page.getByRole("row").filter({hasText:reason})).toContainText("Pending");
 const response=await request.get(api+"/academic/student-leave",{headers:await auth(request,"parent")});
 expect((await response.json()).some(row=>row.reason===reason)).toBeTruthy();await fits(page);
});
test("mobile functional accounts: create fee structure",async({page,request})=>{
 await enter(page,"accounts","Fees");
 const code="MF-"+Date.now(),form=page.locator("form").filter({has:page.getByRole("heading",{name:"Fee structure master",exact:true})});
 for(const [label,value] of [["Code",code],["Name","Mobile fees"],["Amount (paise)","50000"],["Installments","2"],["Late fee per day (paise)","0"]])await form.getByLabel(label,{exact:true}).fill(value);
 await form.getByRole("button",{name:"Save",exact:true}).click();await expect(page.getByRole("row").filter({hasText:code})).toBeVisible();
 const response=await request.get(api+"/finance/structures",{headers:await auth(request,"accounts")});
 expect((await response.json()).some(row=>row.code===code)).toBeTruthy();await fits(page);
});
test("mobile functional HR: create department",async({page,request})=>{
 await enter(page,"hr","Staff");
 const code="MH-"+Date.now(),form=page.locator("form").filter({has:page.getByRole("heading",{name:"Department master",exact:true})});
 await form.getByLabel("Code",{exact:true}).fill(code);await form.getByLabel("Name",{exact:true}).fill("Mobile department");
 await form.getByRole("button",{name:"Save",exact:true}).click();await expect(page.getByRole("row").filter({hasText:code})).toBeVisible();
 const response=await request.get(api+"/hr/masters",{headers:await auth(request,"hr")});
 expect((await response.json()).some(row=>row.code===code)).toBeTruthy();await fits(page);
});
test("mobile functional campus: register and read vehicle",async({page,request})=>{
 await enter(page,"campus","Transport");
 const registration="MC-"+Date.now();
 for(const [label,value] of [["registration",registration],["driver","Mobile driver"],["route","Mobile route"],["capacity","20"]])await page.getByLabel(label,{exact:true}).fill(value);
 await page.getByRole("button",{name:"Add vehicle",exact:true}).click();
 await expect(page.getByRole("combobox",{name:"Vehicle",exact:true}).last().locator("option").filter({hasText:registration})).toHaveCount(1);
 const response=await request.get(api+"/transport/vehicles",{headers:await auth(request,"campus")});
 expect((await response.json()).some(row=>row.registration===registration)).toBeTruthy();await fits(page);
});
test("mobile functional auditor: read control, export PDF and deny mutation",async({page,request})=>{
 const title="Mobile audit "+Date.now();
 const response=await request.post(api+"/compliance/controls",{headers:await auth(request,"admin"),data:{code:"MA-"+Date.now(),title,framework:"Institution",requirement:"Mobile read-only acceptance"}});
 expect(response.ok()).toBeTruthy();
 await enter(page,"auditor","Governance & Compliance");await expect(page.getByRole("row").filter({hasText:title})).toBeVisible();
 await expect(page.getByRole("button",{name:"Save",exact:true})).toHaveCount(0);
 const denied=await request.post(api+"/compliance/controls",{headers:await auth(request,"auditor"),data:{code:"denied",title:"denied",framework:"Institution",requirement:"denied"}});
 expect(denied.status()).toBe(403);
 await fits(page);
 await page.getByRole("button",{name:"Open navigation",exact:true}).click();
 await page.getByRole("navigation",{name:"Role navigation"}).getByRole("button",{name:"Audit Reports",exact:true}).click();
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Download compliance PDF",exact:true}).click();expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
 await fits(page);
});

test("mobile merged-header tables retain keyboard scrolling",async({page})=>{
 await enter(page,"student","My Profile");
 await expect(page.getByRole("button",{name:"Save profile"})).toBeVisible();
 await page.locator("#main-content .panel").evaluate(panel=>{
  const wrapper=document.createElement("div");wrapper.className="table-scroll";wrapper.id="merged-table-fixture";
  wrapper.innerHTML='<table style="min-width:800px"><caption>Grouped results</caption><thead><tr><th colspan="2">Academic results</th></tr><tr><th>Subject</th><th>Score</th></tr></thead><tbody><tr><td>Mathematics</td><td>85</td></tr></tbody></table>';
  panel.append(wrapper);
 });
 const table=page.locator("#merged-table-fixture table"),wrapper=page.locator("#merged-table-fixture");
 await expect(wrapper).toHaveAttribute("data-scroll-only","");
 await expect(table).not.toHaveAttribute("data-cards","");
 await expect(wrapper).toHaveAttribute("aria-label","Grouped results table");
 await wrapper.focus();await page.keyboard.press("ArrowRight");
 await expect.poll(()=>wrapper.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
