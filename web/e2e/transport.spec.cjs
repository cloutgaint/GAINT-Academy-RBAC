const {test,expect}=require("@playwright/test");
test("admin opens transport and registers vehicle",async({page})=>{
 await page.goto(process.env.COMM_WEB_URL);
 await page.getByLabel("Email address").fill("admin@gaintacademy.com");
 await page.locator("#login-password").fill("Password@123");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await page.getByRole("button",{name:"Transport",exact:true}).first().click();
 await expect(page.getByRole("heading",{name:"Transport and safety"})).toBeVisible();
 await page.getByLabel("registration",{exact:true}).fill("TEST-17");
 await page.getByLabel("driver",{exact:true}).fill("Test driver");
 await page.getByLabel("route",{exact:true}).fill("Campus route");
 await page.getByLabel("capacity",{exact:true}).fill("20");
 await page.getByRole("button",{name:"Add vehicle"}).click();
 await expect(page.locator("option").filter({hasText:"TEST-17 — Campus route"})).toHaveCount(1);
 await page.screenshot({path:process.env.COMM_EVIDENCE+"/transport.png",fullPage:true});
});
