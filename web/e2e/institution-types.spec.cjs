const {test,expect}=require("@playwright/test");

test("institution admin configures all supported institution types",async({page,request})=>{
 const api=process.env.COMM_API_URL+"/api/v1";
 const login=await request.post(api+"/auth/login",{data:{email:"admin@gaintacademy.com",password:"Password@123"}});
 const auth=await login.json();
 expect(login.ok(),JSON.stringify(auth)).toBeTruthy();
 const headers={Authorization:"Bearer "+auth.access_token};

 await page.goto(process.env.COMM_WEB_URL);
 await page.getByLabel("Email address").fill("admin@gaintacademy.com");
 await page.locator("#login-password").fill("Password@123");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 const navigation=page.getByRole("navigation",{name:"Role navigation"});
 await expect(navigation).toBeVisible();
 await navigation.getByRole("button",{name:"Institution Settings",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Institution profile",exact:true})).toBeVisible();

 for(const kind of ["School","College","University"]){
  await page.getByLabel("Institution type").selectOption(kind);
  await page.getByRole("button",{name:"Save institution",exact:true}).click();
  await expect(page.getByRole("status").filter({hasText:"Institution saved"})).toBeVisible();
  await expect.poll(async()=>{
   const response=await request.get(api+"/institutions",{headers});
   expect(response.ok()).toBeTruthy();
   return (await response.json())[0].kind;
  }).toBe(kind);
 }
});
