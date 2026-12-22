const {test,expect}=require("@playwright/test");
test("populated auditor dashboard and compliance navigation",async({page,request})=>{
 const api=process.env.COMPLIANCE_API_URL+"/api/v1",base=process.env.COMPLIANCE_WEB_URL;
 const login=await request.post(api+"/auth/login",{data:{email:"admin@gaintacademy.com",password:"Password@123"}});expect(login.ok()).toBeTruthy();
 const headers={Authorization:"Bearer "+(await login.json()).access_token};
 const r=await request.post(api+"/compliance/controls",{headers,data:{code:"BROWSER-01",title:"Access review",framework:"Internal",requirement:"Review access permissions"}});expect(r.status(),await r.text()).toBe(201);
 const id=(await r.json()).id;
 const f=await request.post(api+"/compliance/findings",{headers,data:{control_id:id,title:"Access gap",description:"Review required",likelihood:4,impact:5,owner:"Admin",due:"2020-01-01",corrective_action:"Review access"}});expect(f.status(),await f.text()).toBe(201);
 await page.goto(base+"/?institution=university");await page.getByLabel("Email address").fill("auditor@gaintacademy.com");await page.locator("#login-password").fill("Password@123");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Auditor dashboard",exact:true})).toBeVisible();
 // Other specs share this tenant, so compare against the live dashboard rather than a fixed count.
 const auditor=await request.post(api+"/auth/login",{data:{email:"auditor@gaintacademy.com",password:"Password@123"}});
 const cards=(await (await request.get(api+"/dashboard",{headers:{Authorization:"Bearer "+(await auditor.json()).access_token}})).json()).cards;
 const highRisk=cards.find(c=>c.label==="High risk findings").value;expect(highRisk).toBeGreaterThanOrEqual(1);
 await expect(page.locator("article").filter({has:page.getByText("High risk findings",{exact:true})}).locator("strong")).toHaveText(String(highRisk));
 await page.screenshot({path:process.env.COMPLIANCE_EVIDENCE+"/desktop.png",fullPage:true});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:process.env.COMPLIANCE_EVIDENCE+"/mobile.png",fullPage:true});
 await page.setViewportSize({width:1280,height:900});
 await page.locator("article").filter({has:page.getByText("Compliance controls",{exact:true})}).getByRole("button",{name:"View details"}).click();
 await expect(page.getByText("Access review",{exact:true})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Create control"})).toHaveCount(0);
});
