const {test,expect}=require("@playwright/test");
test("student receives role announcement and marks read",async({page,request})=>{
 const api=process.env.COMM_API_URL+"/api/v1";
 const login=await request.post(api+"/auth/login",{data:{email:"admin@gaintacademy.com",password:"Password@123"}});expect(login.ok()).toBeTruthy();
 const title="Acceptance announcement "+require("node:crypto").randomUUID();
 const r=await request.post(api+"/communication/messages",{headers:{Authorization:"Bearer "+(await login.json()).access_token},data:{title,body:"Test notification",roles:["Student"]}});expect(r.status(),await r.text()).toBe(201);
 await page.goto(process.env.COMM_WEB_URL);await page.getByLabel("Email address").fill("student@gaintacademy.com");await page.locator("#login-password").fill("Password@123");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await page.getByRole("button",{name:"Notifications",exact:true}).first().click();
 await expect(page.getByRole("heading",{name:"Communication centre"})).toBeVisible();
 const item=page.locator("article").filter({hasText:title});await expect(item).toBeVisible();await item.getByRole("button",{name:"Mark as read"}).click();await expect(item.getByRole("button",{name:"Mark as read"})).toHaveCount(0);
 await page.screenshot({path:process.env.COMM_EVIDENCE+"/desktop.png",fullPage:true});await page.setViewportSize({width:390,height:844});await page.screenshot({path:process.env.COMM_EVIDENCE+"/mobile.png",fullPage:true});
});
