const {test,expect}=require("@playwright/test");const AxeBuilder=require("@axe-core/playwright").default;
const labels={university:{Compliance:"Governance & Compliance","Exception Reports":"Risk & Exceptions",Evidence:"Audit Evidence","Export Reports":"Audit Reports"}};
for(const ed of ["school","college","university"])test("a11y "+ed,async({page})=>{test.setTimeout(300000);const out=[];
 await page.setViewportSize({width:1440,height:900});await page.goto("/?institution="+ed);
 await page.getByLabel("Email address").fill((ed==="university"?"":ed+".")+"auditor@gaintacademy.com");await page.locator("#login-password").fill("Password@123");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();await expect(page.locator(".shell")).toHaveClass(new RegExp(ed+"-web"));
 for(const dark of [false,true]){if(dark)await page.locator("."+ed+"-theme-toggle").click();
 for(const item of ["Dashboard","Audit Trail","Compliance","Exception Reports","Evidence","Export Reports"]){
  await page.setViewportSize({width:1440,height:900});
  await page.getByRole("navigation",{name:"Role navigation"}).getByRole("button",{name:(labels[ed]||{})[item]||item,exact:true}).click();await page.waitForLoadState("networkidle");
  for(const w of [1440,360]){await page.setViewportSize({width:w,height:800});await page.waitForTimeout(200);
   const r=await new AxeBuilder({page}).include("#main-content").withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
   for(const v of r.violations.filter(v=>["serious","critical"].includes(v.impact)))out.push(`${dark?"dark":"light"} ${w} ${item} axe ${v.id}: ${v.nodes.slice(0,2).map(n=>n.target.join(" ")).join(" | ")}`);
   if(w===360)for(const p of await page.evaluate(()=>{const o=[];for(const el of document.querySelectorAll("#main-content button,#main-content select,#main-content input")){const r=el.getBoundingClientRect();if(r.width&&r.height&&(r.height<40||r.width<40))o.push("small "+(el.textContent||el.getAttribute("aria-label")||"").trim().slice(0,30)+` ${Math.round(r.width)}x${Math.round(r.height)}`);if(r.right>innerWidth+1&&!el.closest(".table-scroll"))o.push("overflow "+el.outerHTML.slice(0,60))}if(document.documentElement.scrollWidth>innerWidth+1)o.push("page overflow");return o}))out.push(`${dark?"dark":"light"} ${w} ${item} ${p}`);
 }}}
 expect(out,out.join("\n")).toEqual([]);});
