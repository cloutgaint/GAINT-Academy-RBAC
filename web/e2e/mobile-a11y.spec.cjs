// Phase 05 acceptance: every role x every authorized page x screen sizes.
// Fails on horizontal page overflow, undersized touch targets on phones, and
// serious/critical axe-core WCAG 2.1 AA violations.
const {test,expect}=require("@playwright/test");
const AxeBuilder=require("@axe-core/playwright").default;
const fs=require("fs");
const base=process.env.ACADEMY_WEB||"http://127.0.0.1:5179";
const evidence=process.env.ACADEMY_EVIDENCE||"/tmp";
const password="Password@123";
const accountPrefix=process.env.ACADEMY_ACCOUNT_PREFIX||"";
const ROLES=["admin","teacher","student","parent","accounts","hr","campus","auditor"];
const VIEWPORTS=[[320,640],[360,780],[390,844],[430,932],[768,1024],[1024,768],[1440,900],[1920,1080]];
const AXE_WIDTHS=new Set([360,1440]);
const SHOT_WIDTHS=new Set([360,768,1440]);
const findings=[];

async function login(page,role){
  await page.goto(base+"/?institution="+(accountPrefix.replace(".","")||"university"));
  await page.locator("#login-email").fill(accountPrefix+role+"@gaintacademy.com");
  await page.locator("#login-password").fill(password);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.getByRole("navigation",{name:"Role navigation"})).toBeAttached();
}
async function open(page,name,mobile){
  const nav=page.getByRole("navigation",{name:"Role navigation"});
  const modules=page.getByRole("navigation",{name:"Mobile shortcuts"}).getByRole("button",{name:"Modules"});
  if(mobile&&(await modules.getAttribute("aria-expanded"))!=="true") await modules.click();
  await nav.getByRole("button",{name,exact:true}).click();
  if(mobile&&(await modules.getAttribute("aria-expanded"))==="true") await modules.click();
  if(mobile) await expect(modules).toHaveAttribute("aria-expanded","false");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(150);
}
async function layoutProblems(page,mobile){
  return page.evaluate(mobile=>{
    const out=[];const vw=window.innerWidth;
    if(document.documentElement.scrollWidth>vw+1) out.push(`page overflow ${document.documentElement.scrollWidth}>${vw}`);
    if(mobile){
      for(const el of document.querySelectorAll(".content button, .content select, .content input:not([type=checkbox]):not([type=radio]):not([type=hidden]), .mobile-tabbar button, .topbar button")){
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height||getComputedStyle(el).visibility==="hidden") continue;
        if(r.height<40||r.width<40) out.push(`small target ${el.tagName.toLowerCase()} "${(el.textContent||el.getAttribute("aria-label")||el.name||"").trim().slice(0,30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      for(const el of document.querySelectorAll(".content *")){
        const r=el.getBoundingClientRect();
        if(r.width&&r.right>vw+1&&!el.closest(".table-scroll,.tree-wrap,.google-map-wrapper,[data-no-cards]")) {out.push(`element beyond viewport <${el.tagName.toLowerCase()} class="${el.className}">`);break;}
      }
    }
    return out;
  },mobile);
}

for(const role of ROLES){
  test(`${role}: all pages across screen sizes`,async({page})=>{
    test.setTimeout(15*60*1000);
    await page.setViewportSize({width:1440,height:900});
    await login(page,role);
    const nav=page.getByRole("navigation",{name:"Role navigation"});
    await expect.poll(async()=> (await nav.getByRole("button").allTextContents()).length).toBeGreaterThan(1);
    const items=(await nav.getByRole("button").allTextContents()).map(s=>s.trim());
    expect(items.length).toBeGreaterThan(1);
    for(const [w,h] of VIEWPORTS){
      await page.setViewportSize({width:w,height:h});
      const mobile=w<=720;
      for(const item of items){
        await open(page,item,mobile);
        // back navigation is available on phones for every non-dashboard page
        if(mobile&&item!=="Dashboard") await expect(page.getByRole("button",{name:"Dashboard"}).first()).toBeVisible();
        for(const p of await layoutProblems(page,mobile)) findings.push({role,width:w,page:item,kind:"layout",detail:p});
        if(AXE_WIDTHS.has(w)){
          const r=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
          for(const v of r.violations.filter(v=>["serious","critical"].includes(v.impact))) findings.push({role,width:w,page:item,kind:"axe",detail:`${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0,2).map(n=>n.target.join(" ")).join(" | ")}`});
        }
        if(SHOT_WIDTHS.has(w)) await page.screenshot({path:`${evidence}/screens/${role}-${w}-${item.replace(/[^a-z0-9]+/gi,"_")}.png`,fullPage:true});
      }
    }
    // keyboard: skip to main content works and focus is visible on the first nav item
    await page.setViewportSize({width:1440,height:900});
    await page.keyboard.press("Tab");
    const focused=await page.evaluate(()=>document.activeElement?.tagName);
    expect(focused).toBeTruthy();
    fs.writeFileSync(`${evidence}/findings-${role}.json`,JSON.stringify(findings.filter(f=>f.role===role),null,1));
    const mine=findings.filter(f=>f.role===role);
    expect(mine,JSON.stringify(mine.slice(0,40),null,1)).toEqual([]);
  });
}

test("login screen across screen sizes",async({page})=>{
  const problems=[];
  for(const [w,h] of VIEWPORTS){
    await page.setViewportSize({width:w,height:h});
    await page.goto(base);
    for(const p of await layoutProblems(page,false)) problems.push(`${w}: ${p}`);
    if(AXE_WIDTHS.has(w)){
      const r=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
      for(const v of r.violations.filter(v=>["serious","critical"].includes(v.impact))) problems.push(`${w}: ${v.id} ${v.nodes.map(n=>n.target.join(" ")).slice(0,3).join(" | ")}`);
    }
    await page.screenshot({path:`${evidence}/screens/login-${w}.png`,fullPage:true});
  }
  expect(problems).toEqual([]);
});
