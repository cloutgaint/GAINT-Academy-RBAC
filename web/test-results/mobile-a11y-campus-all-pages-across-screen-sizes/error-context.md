# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: mobile-a11y.spec.cjs >> campus: all pages across screen sizes
- Location: e2e/mobile-a11y.spec.cjs:51:3

# Error details

```
Error: [
 {
  "role": "campus",
  "width": 768,
  "page": "Dashboard",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Students",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Staff",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Campus Attendance",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Transport",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Live Safety Map",
  "kind": "layout",
  "detail": "page overflow 865>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Visitors",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Inventory",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Assets",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Events",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Hostel",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Health",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Online Exams",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Learning Materials",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Grievance",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Reports",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Notifications",
  "kind": "layout",
  "detail": "page overflow 785>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Identity & Documents",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "K-Links",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Webinars",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Campus Tube",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Photo Gallery",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Feedback Surveys",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Extra Curricular",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Discussion Forum",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Question Banks",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "Campus News",
  "kind": "layout",
  "detail": "page overflow 782>768"
 },
 {
  "role": "campus",
  "width": 768,
  "page": "E-Circulars",
  "kind": "layout",
  "detail": "page overflow 782>768"
 }
]

expect(received).toEqual(expected) // deep equality

- Expected  -   1
+ Received  + 198

- Array []
+ Array [
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Dashboard",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Students",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Staff",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Campus Attendance",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Transport",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 865>768",
+     "kind": "layout",
+     "page": "Live Safety Map",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Visitors",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Inventory",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Assets",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Events",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Hostel",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Health",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Online Exams",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Learning Materials",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Grievance",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Reports",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 785>768",
+     "kind": "layout",
+     "page": "Notifications",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Identity & Documents",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "K-Links",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Webinars",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Campus Tube",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Photo Gallery",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Feedback Surveys",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Extra Curricular",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Discussion Forum",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Question Banks",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "Campus News",
+     "role": "campus",
+     "width": 768,
+   },
+   Object {
+     "detail": "page overflow 782>768",
+     "kind": "layout",
+     "page": "E-Circulars",
+     "role": "campus",
+     "width": 768,
+   },
+ ]
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - generic [ref=e5]:
      - generic [aria-hidden] [ref=e6]: G
      - generic [ref=e7]:
        - text: GAINT
        - generic [ref=e8]: ACADEMY
    - generic [ref=e9]:
      - text: GAINT Academy
      - generic [ref=e10]: University
    - textbox "Filter modules" [ref=e15]:
      - /placeholder: Find a module
    - navigation "Role navigation" [ref=e16]:
      - button "Dashboard" [ref=e17] [cursor=pointer]
      - button "Students" [ref=e18] [cursor=pointer]
      - button "Staff" [ref=e19] [cursor=pointer]
      - button "Campus Attendance" [ref=e20] [cursor=pointer]
      - button "Transport" [ref=e21] [cursor=pointer]
      - button "Live Safety Map" [ref=e22] [cursor=pointer]
      - button "Visitors" [ref=e23] [cursor=pointer]
      - button "Inventory" [ref=e24] [cursor=pointer]
      - button "Assets" [ref=e25] [cursor=pointer]
      - button "Events" [ref=e26] [cursor=pointer]
      - button "Hostel" [ref=e27] [cursor=pointer]
      - button "Health" [ref=e28] [cursor=pointer]
      - button "Online Exams" [ref=e29] [cursor=pointer]
      - button "Learning Materials" [ref=e30] [cursor=pointer]
      - button "Grievance" [ref=e31] [cursor=pointer]
      - button "Reports" [ref=e32] [cursor=pointer]
      - button "Notifications" [ref=e33] [cursor=pointer]
      - button "Identity & Documents" [ref=e34] [cursor=pointer]
      - button "K-Links" [ref=e35] [cursor=pointer]
      - button "Webinars" [ref=e36] [cursor=pointer]
      - button "Campus Tube" [ref=e37] [cursor=pointer]
      - button "Photo Gallery" [ref=e38] [cursor=pointer]
      - button "Feedback Surveys" [ref=e39] [cursor=pointer]
      - button "Extra Curricular" [ref=e40] [cursor=pointer]
      - button "Discussion Forum" [ref=e41] [cursor=pointer]
      - button "Question Banks" [ref=e42] [cursor=pointer]
      - button "Campus News" [ref=e43] [cursor=pointer]
      - button "E-Circulars" [ref=e44] [cursor=pointer]
  - generic [ref=e45]:
    - banner [ref=e46]:
      - generic [ref=e47]:
        - generic [ref=e48]: GAINT Academy
        - generic [ref=e49]: E-Circulars
      - generic [ref=e50]:
        - button "Online" [active] [ref=e51] [cursor=pointer]
        - generic [ref=e52]:
          - generic [ref=e53]: Language
          - combobox "Language" [ref=e54]:
            - option "English" [selected]
            - option "తెలుగు"
            - option "हिन्दी"
        - generic [ref=e55]: CA
        - generic [ref=e56]:
          - text: Campus Administrator
          - generic [ref=e57]: Campus Admin
        - button "Request account deletion" [ref=e58] [cursor=pointer]
        - button "Logout" [ref=e59] [cursor=pointer]
    - main "E-Circulars" [ref=e60]:
      - generic [ref=e61]:
        - heading "E-Circulars" [level=1] [ref=e62]
        - status
        - button "Refresh" [ref=e63] [cursor=pointer]
        - generic [ref=e64]:
          - heading "Create draft" [level=2] [ref=e65]
          - generic [ref=e66]:
            - text: Title
            - textbox "Title" [ref=e67]
          - generic [ref=e68]:
            - text: Details
            - textbox "Details" [ref=e69]
          - generic [ref=e70]:
            - text: Academic group
            - combobox "Academic group" [ref=e71]:
              - option "Current campus" [selected]
              - option "Catalogue class"
              - option "Catalogue class"
              - option "Catalogue class"
              - option "Catalogue class"
              - option "Catalogue class"
              - option "Catalogue class"
              - option "Browser acceptance group"
              - option "Timetable 1796893885817"
          - button "Create draft" [ref=e72] [cursor=pointer]
        - paragraph [ref=e73]: No records available.
        - generic [ref=e74]:
          - button "Previous" [disabled] [ref=e75]
          - button "Next" [disabled] [ref=e76]
```

# Test source

```ts
  1  | // Phase 05 acceptance: every role x every authorized page x screen sizes.
  2  | // Fails on horizontal page overflow, undersized touch targets on phones, and
  3  | // serious/critical axe-core WCAG 2.1 AA violations.
  4  | const {test,expect}=require("@playwright/test");
  5  | const AxeBuilder=require("@axe-core/playwright").default;
  6  | const fs=require("fs");
  7  | const base=process.env.ACADEMY_WEB||"http://127.0.0.1:5179";
  8  | const evidence=process.env.ACADEMY_EVIDENCE||"/tmp";
  9  | const password="Password@123";
  10 | const ROLES=["admin","teacher","student","parent","accounts","hr","campus","auditor"];
  11 | const VIEWPORTS=[[320,640],[360,780],[390,844],[414,896],[768,1024],[1024,768],[1440,900]];
  12 | const AXE_WIDTHS=new Set([360,1440]);
  13 | const SHOT_WIDTHS=new Set([360,768,1440]);
  14 | const findings=[];
  15 | 
  16 | async function login(page,role){
  17 |   await page.goto(base);
  18 |   await page.locator("#login-email").fill(role+"@gaintacademy.com");
  19 |   await page.locator("#login-password").fill(password);
  20 |   await page.getByRole("button",{name:"Sign in",exact:true}).click();
  21 |   await expect(page.getByRole("navigation",{name:"Role navigation"})).toBeAttached();
  22 | }
  23 | async function open(page,name,mobile){
  24 |   const nav=page.getByRole("navigation",{name:"Role navigation"});
  25 |   if(mobile&&!(await nav.isVisible())) await page.getByRole("navigation",{name:"Mobile shortcuts"}).getByRole("button",{name:"Modules"}).click();
  26 |   await nav.getByRole("button",{name,exact:true}).click();
  27 |   if(mobile) await expect(nav).toBeHidden();
  28 |   await page.waitForLoadState("networkidle");
  29 |   await page.waitForTimeout(150);
  30 | }
  31 | async function layoutProblems(page,mobile){
  32 |   return page.evaluate(mobile=>{
  33 |     const out=[];const vw=window.innerWidth;
  34 |     if(document.documentElement.scrollWidth>vw+1) out.push(`page overflow ${document.documentElement.scrollWidth}>${vw}`);
  35 |     if(mobile){
  36 |       for(const el of document.querySelectorAll(".content button, .content select, .content input:not([type=checkbox]):not([type=radio]):not([type=hidden]), .mobile-tabbar button, .topbar button")){
  37 |         const r=el.getBoundingClientRect();
  38 |         if(!r.width||!r.height||getComputedStyle(el).visibility==="hidden") continue;
  39 |         if(r.height<40||r.width<40) out.push(`small target ${el.tagName.toLowerCase()} "${(el.textContent||el.getAttribute("aria-label")||el.name||"").trim().slice(0,30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  40 |       }
  41 |       for(const el of document.querySelectorAll(".content *")){
  42 |         const r=el.getBoundingClientRect();
  43 |         if(r.width&&r.right>vw+1&&!el.closest(".table-scroll,.tree-wrap,.google-map-wrapper,[data-no-cards]")) {out.push(`element beyond viewport <${el.tagName.toLowerCase()} class="${el.className}">`);break;}
  44 |       }
  45 |     }
  46 |     return out;
  47 |   },mobile);
  48 | }
  49 | 
  50 | for(const role of ROLES){
  51 |   test(`${role}: all pages across screen sizes`,async({page})=>{
  52 |     test.setTimeout(15*60*1000);
  53 |     await page.setViewportSize({width:1440,height:900});
  54 |     await login(page,role);
  55 |     const nav=page.getByRole("navigation",{name:"Role navigation"});
  56 |     await expect.poll(async()=> (await nav.getByRole("button").allTextContents()).length).toBeGreaterThan(1);
  57 |     const items=(await nav.getByRole("button").allTextContents()).map(s=>s.trim());
  58 |     expect(items.length).toBeGreaterThan(1);
  59 |     for(const [w,h] of VIEWPORTS){
  60 |       await page.setViewportSize({width:w,height:h});
  61 |       const mobile=w<=720;
  62 |       for(const item of items){
  63 |         await open(page,item,mobile);
  64 |         // back navigation is available on phones for every non-dashboard page
  65 |         if(mobile&&item!=="Dashboard") await expect(page.getByRole("button",{name:"Dashboard"}).first()).toBeVisible();
  66 |         for(const p of await layoutProblems(page,mobile)) findings.push({role,width:w,page:item,kind:"layout",detail:p});
  67 |         if(AXE_WIDTHS.has(w)){
  68 |           const r=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  69 |           for(const v of r.violations.filter(v=>["serious","critical"].includes(v.impact))) findings.push({role,width:w,page:item,kind:"axe",detail:`${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0,2).map(n=>n.target.join(" ")).join(" | ")}`});
  70 |         }
  71 |         if(SHOT_WIDTHS.has(w)) await page.screenshot({path:`${evidence}/screens/${role}-${w}-${item.replace(/[^a-z0-9]+/gi,"_")}.png`,fullPage:true});
  72 |       }
  73 |     }
  74 |     // keyboard: skip to main content works and focus is visible on the first nav item
  75 |     await page.setViewportSize({width:1440,height:900});
  76 |     await page.keyboard.press("Tab");
  77 |     const focused=await page.evaluate(()=>document.activeElement?.tagName);
  78 |     expect(focused).toBeTruthy();
  79 |     fs.writeFileSync(`${evidence}/findings-${role}.json`,JSON.stringify(findings.filter(f=>f.role===role),null,1));
  80 |     const mine=findings.filter(f=>f.role===role);
> 81 |     expect(mine,JSON.stringify(mine.slice(0,40),null,1)).toEqual([]);
     |                                                          ^ Error: [
  82 |   });
  83 | }
  84 | 
  85 | test("login screen across screen sizes",async({page})=>{
  86 |   const problems=[];
  87 |   for(const [w,h] of VIEWPORTS){
  88 |     await page.setViewportSize({width:w,height:h});
  89 |     await page.goto(base);
  90 |     for(const p of await layoutProblems(page,false)) problems.push(`${w}: ${p}`);
  91 |     if(AXE_WIDTHS.has(w)){
  92 |       const r=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  93 |       for(const v of r.violations.filter(v=>["serious","critical"].includes(v.impact))) problems.push(`${w}: ${v.id} ${v.nodes.map(n=>n.target.join(" ")).slice(0,3).join(" | ")}`);
  94 |     }
  95 |     await page.screenshot({path:`${evidence}/screens/login-${w}.png`,fullPage:true});
  96 |   }
  97 |   expect(problems).toEqual([]);
  98 | });
  99 | 
```