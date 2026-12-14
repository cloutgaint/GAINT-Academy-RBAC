const {test,expect}=require("@playwright/test");
// Soak test: repeated navigation through every authorized module must not leak
// JS heap, DOM nodes or event listeners, and must not raise page errors.
const CYCLES=4;
const MB=1024*1024;
for(const role of ["admin","student"]){
 test("stability and memory soak: "+role,async({page,request})=>{
  test.setTimeout(420_000);
  const api=process.env.COMM_API_URL||"http://127.0.0.1:8499";
  const email=role+"@gaintacademy.com";
  const login=await request.post(api+"/api/v1/auth/login",{data:{email,password:"Password@123"}});
  expect(login.ok()).toBeTruthy();
  const token=(await login.json()).access_token;
  const {items}=await (await request.get(api+"/api/v1/navigation",{headers:{Authorization:"Bearer "+token}})).json();
  const pageErrors=[],failed=[];
  page.on("pageerror",error=>pageErrors.push(String(error)));
  page.on("response",response=>{if(response.url().startsWith(api+"/api/v1/")&&response.status()>=500)failed.push(`${response.status()} ${new URL(response.url()).pathname}`)});
  await page.setViewportSize({width:390,height:844});
  await page.goto(process.env.COMM_WEB_URL||"http://127.0.0.1:5479");
  await page.getByLabel("Email address").fill(email);
  await page.locator("#login-password").fill("Password@123");
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.getByRole("navigation",{name:"Mobile shortcuts"})).toBeVisible();
  const cdp=await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const nav=page.getByRole("navigation",{name:"Role navigation"});
  async function cycle(){
   for(const item of items){
    const toggle=page.getByRole("button",{name:"Open navigation",exact:true});
    if(await toggle.isVisible())await toggle.click();
    await nav.getByRole("button",{name:item,exact:true}).click();
    await expect(page.locator("#main-content")).toHaveAttribute("aria-label",item);
    await page.waitForLoadState("networkidle");
   }
  }
  async function sample(){
   for(let i=0;i<3;i++){await cdp.send("HeapProfiler.collectGarbage");await page.waitForTimeout(200);}
   const {metrics}=await cdp.send("Performance.getMetrics");
   const value=name=>metrics.find(m=>m.name===name)?.value??0;
   return {heap:value("JSHeapUsedSize"),nodes:value("Nodes"),listeners:value("JSEventListeners")};
  }
  await cycle(); // warm-up: lazy chunks, caches and translations load once
  const baseline=await sample();
  for(let i=0;i<CYCLES;i++)await cycle();
  const after=await sample();
  test.info().annotations.push({type:"memory",description:JSON.stringify({role,modules:items.length,cycles:CYCLES,baseline,after})});
  expect(pageErrors,"No uncaught page errors").toEqual([]);
  expect(failed,"No server errors").toEqual([]);
  // Bounded growth after GC: allow allocator/JIT noise, reject per-cycle leaks.
  expect(after.heap-baseline.heap,"JS heap growth after GC").toBeLessThan(Math.max(8*MB,baseline.heap*0.25));
  expect(after.nodes-baseline.nodes,"Detached/retained DOM nodes").toBeLessThan(Math.max(1500,baseline.nodes*0.25));
  expect(after.listeners-baseline.listeners,"Retained event listeners").toBeLessThan(Math.max(300,baseline.listeners*0.25));
 });
}
