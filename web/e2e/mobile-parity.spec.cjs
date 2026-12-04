const {test,expect}=require("@playwright/test");
const roles=["admin","teacher","student","parent","accounts","hr","campus","auditor"];
for(const role of roles){
 test("mobile navigation parity: "+role,async({page,request})=>{
  const api=process.env.COMM_API_URL||"http://127.0.0.1:8499";
  const email=role+"@gaintacademy.com";
  const login=await request.post(api+"/api/v1/auth/login",{data:{email,password:"Password@123"}});
  expect(login.ok()).toBeTruthy();
  const token=(await login.json()).access_token;
  const response=await request.get(api+"/api/v1/navigation",{headers:{Authorization:"Bearer "+token}});
  expect(response.ok()).toBeTruthy();
  const {items}=await response.json();
  await page.setViewportSize({width:390,height:844});
  await page.goto(process.env.COMM_WEB_URL||"http://127.0.0.1:5479");
  await page.getByLabel("Email address").fill(email);
  await page.locator("#login-password").fill("Password@123");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  const shortcuts=page.getByRole("navigation",{name:"Mobile shortcuts"});
  await expect(shortcuts.getByRole("button",{name:"Modules",exact:true})).toBeVisible();
  const nav=page.getByRole("navigation",{name:"Role navigation"});
  for(const item of items){
   if(!(await nav.isVisible())) await shortcuts.getByRole("button",{name:"Modules",exact:true}).click();
   await expect(nav).toBeVisible();
   await nav.getByRole("button",{name:item,exact:true}).click();
   await expect(page.locator("#main-content")).toHaveAttribute("aria-label",item);
  }
  await page.getByRole("navigation",{name:"Mobile shortcuts"}).getByRole("button",{name:"Logout"}).click();
  await expect(page.getByRole("button",{name:"Sign in",exact:true})).toBeVisible();
 });
}
