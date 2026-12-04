const {test,expect}=require("@playwright/test");
const base=process.env.HR_WEB_URL,api=process.env.HR_API_URL+"/api/v1";
test("HR dashboard live data, navigation and mobile layout",async({page,request})=>{
 const login=await request.post(api+"/auth/login",{data:{email:"hr@gaintacademy.com",password:"Password@123"}});expect(login.ok()).toBeTruthy();
 const headers={Authorization:"Bearer "+(await login.json()).access_token};
 const r=await request.get(api+"/dashboard",{headers});expect(r.ok()).toBeTruthy();const data=await r.json();
 await page.goto(base);await page.getByLabel("Email address").fill("hr@gaintacademy.com");await page.locator("#login-password").fill("Password@123");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("heading",{name:"HR dashboard",exact:true})).toBeVisible();
 for(const card of data.cards){const el=page.locator(".kpi").filter({has:page.getByText(card.label,{exact:true})});await expect(el.locator("strong")).toHaveText(String(card.value));}
 await expect(page.getByRole("heading",{name:"Attendance — last 7 days"})).toBeVisible();
 await page.getByRole("button",{name:"Refresh",exact:true}).click();await expect(page.getByRole("heading",{name:"HR dashboard",exact:true})).toBeVisible();
 await page.screenshot({path:process.env.HR_EVIDENCE+"/desktop.png",fullPage:true});
 await page.setViewportSize({width:390,height:844});await expect(page.getByRole("heading",{name:"HR dashboard",exact:true})).toBeVisible();await page.screenshot({path:process.env.HR_EVIDENCE+"/mobile.png",fullPage:true});
 await page.setViewportSize({width:1280,height:900});await page.locator(".kpi").filter({has:page.getByText("Active employees",{exact:true})}).getByRole("button",{name:"View details"}).click();await expect(page.getByRole("heading",{name:"Staff and HR masters",exact:true})).toBeVisible();
});
