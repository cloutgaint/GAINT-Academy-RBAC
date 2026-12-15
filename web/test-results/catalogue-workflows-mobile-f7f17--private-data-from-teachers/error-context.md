# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: catalogue-workflows.spec.cjs >> mobile student directory persists contact edits and hides private data from teachers
- Location: e2e/catalogue-workflows.spec.cjs:60:1

# Error details

```
Test timeout of 60000ms exceeded.
```

```
Error: locator.fill: Test timeout of 60000ms exceeded.
Call log:
  - waiting for getByLabel('Email address')

```

# Page snapshot

```yaml
- generic [ref=f1e4]:
  - banner [ref=f1e5]:
    - button "Open navigation" [ref=f1e6] [cursor=pointer]
    - generic [ref=f1e8]:
      - generic [ref=f1e9]: GAINT Academy
      - generic [ref=f1e10]: Dashboard
    - generic [ref=f1e11]:
      - button "Online" [ref=f1e12] [cursor=pointer]
      - generic [ref=f1e13]: GA
      - generic [ref=f1e14]:
        - text: GAINT Administrator
        - generic [ref=f1e15]: Institution Admin
  - main "Dashboard" [ref=f1e16]:
    - generic [ref=f1e18]:
      - heading "Institution overview" [level=1] [ref=f1e19]
      - paragraph [ref=f1e20]: Live accessible records
    - generic [ref=f1e21]:
      - generic [ref=f1e22]:
        - text: Admissions
        - strong [ref=f1e23]: "1"
        - text: Accessible records
      - generic [ref=f1e24]:
        - text: Library
        - strong [ref=f1e25]: "2"
        - text: Accessible records
      - generic [ref=f1e26]:
        - text: Staff
        - strong [ref=f1e27]: "2"
        - text: Accessible records
      - generic [ref=f1e28]:
        - text: Students
        - strong [ref=f1e29]: "3"
        - text: Accessible records
      - generic [ref=f1e30]:
        - text: Transport
        - strong [ref=f1e31]: "2"
        - text: Accessible records
    - generic [ref=f1e32]:
      - heading "Modules" [level=3] [ref=f1e33]
      - generic [ref=f1e34]:
        - button "Students ›" [ref=f1e35] [cursor=pointer]:
          - text: Students
          - generic [ref=f1e36]: ›
        - button "Staff ›" [ref=f1e37] [cursor=pointer]:
          - text: Staff
          - generic [ref=f1e38]: ›
        - button "Payroll ›" [ref=f1e39] [cursor=pointer]:
          - text: Payroll
          - generic [ref=f1e40]: ›
        - button "Admissions ›" [ref=f1e41] [cursor=pointer]:
          - text: Admissions
          - generic [ref=f1e42]: ›
        - button "Academics ›" [ref=f1e43] [cursor=pointer]:
          - text: Academics
          - generic [ref=f1e44]: ›
        - button "Timetable ›" [ref=f1e45] [cursor=pointer]:
          - text: Timetable
          - generic [ref=f1e46]: ›
        - button "Attendance ›" [ref=f1e47] [cursor=pointer]:
          - text: Attendance
          - generic [ref=f1e48]: ›
        - button "Exams & Results ›" [ref=f1e49] [cursor=pointer]:
          - text: Exams & Results
          - generic [ref=f1e50]: ›
        - button "Communication ›" [ref=f1e51] [cursor=pointer]:
          - text: Communication
          - generic [ref=f1e52]: ›
        - button "Notifications ›" [ref=f1e53] [cursor=pointer]:
          - text: Notifications
          - generic [ref=f1e54]: ›
        - button "Learning / LMS ›" [ref=f1e55] [cursor=pointer]:
          - text: Learning / LMS
          - generic [ref=f1e56]: ›
        - button "Events ›" [ref=f1e57] [cursor=pointer]:
          - text: Events
          - generic [ref=f1e58]: ›
        - button "Grievance ›" [ref=f1e59] [cursor=pointer]:
          - text: Grievance
          - generic [ref=f1e60]: ›
        - button "Fees & Payments ›" [ref=f1e61] [cursor=pointer]:
          - text: Fees & Payments
          - generic [ref=f1e62]: ›
        - button "Transport ›" [ref=f1e63] [cursor=pointer]:
          - text: Transport
          - generic [ref=f1e64]: ›
        - button "Library ›" [ref=f1e65] [cursor=pointer]:
          - text: Library
          - generic [ref=f1e66]: ›
        - button "Hostel ›" [ref=f1e67] [cursor=pointer]:
          - text: Hostel
          - generic [ref=f1e68]: ›
        - button "Inventory & Assets ›" [ref=f1e69] [cursor=pointer]:
          - text: Inventory & Assets
          - generic [ref=f1e70]: ›
        - button "Visitors ›" [ref=f1e71] [cursor=pointer]:
          - text: Visitors
          - generic [ref=f1e72]: ›
        - button "Health ›" [ref=f1e73] [cursor=pointer]:
          - text: Health
          - generic [ref=f1e74]: ›
        - button "Reports ›" [ref=f1e75] [cursor=pointer]:
          - text: Reports
          - generic [ref=f1e76]: ›
        - button "Users & Roles ›" [ref=f1e77] [cursor=pointer]:
          - text: Users & Roles
          - generic [ref=f1e78]: ›
        - button "Institution Settings ›" [ref=f1e79] [cursor=pointer]:
          - text: Institution Settings
          - generic [ref=f1e80]: ›
        - button "Audit ›" [ref=f1e81] [cursor=pointer]:
          - text: Audit
          - generic [ref=f1e82]: ›
        - button "Identity & Documents ›" [ref=f1e83] [cursor=pointer]:
          - text: Identity & Documents
          - generic [ref=f1e84]: ›
        - button "K-Links ›" [ref=f1e85] [cursor=pointer]:
          - text: K-Links
          - generic [ref=f1e86]: ›
        - button "Webinars ›" [ref=f1e87] [cursor=pointer]:
          - text: Webinars
          - generic [ref=f1e88]: ›
        - button "Campus Tube ›" [ref=f1e89] [cursor=pointer]:
          - text: Campus Tube
          - generic [ref=f1e90]: ›
        - button "Photo Gallery ›" [ref=f1e91] [cursor=pointer]:
          - text: Photo Gallery
          - generic [ref=f1e92]: ›
        - button "Feedback Surveys ›" [ref=f1e93] [cursor=pointer]:
          - text: Feedback Surveys
          - generic [ref=f1e94]: ›
        - button "Extra Curricular ›" [ref=f1e95] [cursor=pointer]:
          - text: Extra Curricular
          - generic [ref=f1e96]: ›
        - button "Discussion Forum ›" [ref=f1e97] [cursor=pointer]:
          - text: Discussion Forum
          - generic [ref=f1e98]: ›
        - button "Question Banks ›" [ref=f1e99] [cursor=pointer]:
          - text: Question Banks
          - generic [ref=f1e100]: ›
        - button "Campus News ›" [ref=f1e101] [cursor=pointer]:
          - text: Campus News
          - generic [ref=f1e102]: ›
        - button "E-Circulars ›" [ref=f1e103] [cursor=pointer]:
          - text: E-Circulars
          - generic [ref=f1e104]: ›
        - button "Mailing Groups ›" [ref=f1e105] [cursor=pointer]:
          - text: Mailing Groups
          - generic [ref=f1e106]: ›
        - button "Birthday Greetings ›" [ref=f1e107] [cursor=pointer]:
          - text: Birthday Greetings
          - generic [ref=f1e108]: ›
    - generic [ref=f1e109]:
      - heading "Institution notices" [level=3] [ref=f1e110]
      - paragraph [ref=f1e111]: Visible to all authenticated users in this institution. Do not include private student information.
      - generic [ref=f1e112]:
        - generic [ref=f1e113]:
          - text: Title
          - textbox "Title" [ref=f1e114]
        - generic [ref=f1e115]:
          - text: Notice
          - textbox "Notice" [ref=f1e116]
        - button "Publish notice" [ref=f1e117] [cursor=pointer]
      - paragraph [ref=f1e118]: No notices available.
      - button "Previous" [disabled] [ref=f1e119]
      - button "Next" [disabled] [ref=f1e120]
  - navigation "Mobile shortcuts" [ref=f1e121]:
    - button "Home" [ref=f1e122] [cursor=pointer]
    - button "Modules" [ref=f1e126] [cursor=pointer]
    - button "Logout" [ref=f1e132] [cursor=pointer]
```

# Test source

```ts
  1  | ﻿const {test,expect}=require('@playwright/test');
  2  | const api='http://127.0.0.1:8199/api/v1',password='Password@123';
  3  | async function auth(request,role){const r=await request.post(api+'/auth/login',{data:{email:role+'@gaintacademy.com',password}});expect(r.ok()).toBeTruthy();return {Authorization:'Bearer '+(await r.json()).access_token}}
  4  | async function setup(request){
  5  |  const admin=await auth(request,'admin'),teacher=await auth(request,'teacher'),student=await auth(request,'student');
  6  |  const members=await (await request.get(api+'/users',{headers:admin})).json();
  7  |  const sid=members.find(u=>u.email==='student@gaintacademy.com').id,tid=members.find(u=>u.email==='teacher@gaintacademy.com').id;
  8  |  const created=await request.post(api+'/academic/groups',{headers:admin,data:{code:'CAT-'+Date.now()+'-'+Math.random().toString(36).slice(2,5),name:'Catalogue class',academic_year:'2026-27',campus_id:1}});expect(created.status()).toBe(201);const gid=(await created.json()).id;
  9  |  for(const id of [sid,tid])expect((await request.post(api+`/academic/groups/${gid}/allocations`,{headers:admin,data:{user_id:id}})).status()).toBe(201);
  10 |  return {teacher,student,sid,gid};
  11 | }
> 12 | async function enter(page,role,title){await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByLabel('Email address').fill(role+'@gaintacademy.com');await page.locator('#login-password').fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:title,exact:true}).click();await expect(page.locator('#main-content')).toHaveAttribute('aria-label',title)}
     |                                                                                                                                                      ^ Error: locator.fill: Test timeout of 60000ms exceeded.
  13 | async function module(page,title){await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:title,exact:true}).click();await expect(page.locator('#main-content')).toHaveAttribute('aria-label',title)}
  14 | async function create(request,headers,gid,kind,data){let r=await request.post(api+'/community/items',{headers,data:{title:'Acceptance '+kind+' '+Date.now(),kind,group_id:gid,data}});expect(r.status()).toBe(201);let row=await r.json();r=await request.post(api+`/community/items/${row.id}/state`,{headers,data:{version:row.version,status:'Published'}});expect(r.ok()).toBeTruthy();return r.json()}
  15 | async function fits(page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy()}
  16 | 
  17 | test('mobile resource authoring, publication and native external browser',async({page,request})=>{
  18 |  const {teacher,gid}=await setup(request);await enter(page,'teacher','K-Links');
  19 |  const title='Resource '+Date.now();await page.getByLabel('Title',{exact:true}).fill(title);await page.getByRole('combobox',{name:'Academic group',exact:true}).selectOption(String(gid));await page.getByLabel('HTTPS resource URL',{exact:true}).fill('https://example.org/lesson');
  20 |  await page.getByRole('button',{name:'Create draft',exact:true}).click();const card=page.getByRole('article').filter({has:page.getByRole('heading',{name:title,exact:true})});await expect(card).toBeVisible();await card.getByRole('button',{name:'Publish',exact:true}).click();await expect(card).toContainText('Published');
  21 |  await page.evaluate(()=>{window.openedResources=[];window.Capacitor={isNativePlatform:()=>true,Plugins:{Browser:{open:async p=>{window.openedResources.push(p)}}}}});
  22 |  await card.getByRole('button',{name:'Open resource',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.openedResources.length)).toBe(1);expect(await page.evaluate(()=>window.openedResources[0])).toEqual({url:'https://example.org/lesson'});await fits(page);
  23 | });
  24 | 
  25 | test('mobile feedback and past-year question practice persist scoped responses',async({page,request})=>{
  26 |  const {teacher,student,gid}=await setup(request);
  27 |  const survey=await create(request,teacher,gid,'SURVEY',{questions:[{prompt:'Was the lesson useful?',choices:['Yes','No']}]});
  28 |  const bank=await create(request,teacher,gid,'QUESTION_BANK',{subject:'Math',academic_year:'2025-26',questions:[{prompt:'2 plus 2?',choices:['3','4'],answer:'4'}]});
  29 |  await enter(page,'student','Feedback Surveys');const surveyCard=page.getByRole('article').filter({has:page.getByRole('heading',{name:survey.title,exact:true})});await surveyCard.getByRole('combobox',{name:'Was the lesson useful?',exact:true}).selectOption('Yes');await surveyCard.getByRole('button',{name:'Submit answers',exact:true}).click();
  30 |  await expect.poll(async()=> (await (await request.get(api+`/community/items/${survey.id}/responses`,{headers:teacher})).json()).length).toBe(1);
  31 |  await module(page,'Question Banks');const bankCard=page.getByRole('article').filter({has:page.getByRole('heading',{name:bank.title,exact:true})});await bankCard.getByRole('combobox',{name:'2 plus 2?',exact:true}).selectOption('4');await bankCard.getByRole('button',{name:'Submit answers',exact:true}).click();await expect(bankCard).toContainText('Latest score: 1 / 1');await fits(page);
  32 |  const rows=await (await request.get(api+'/community/items?kind=QUESTION_BANK',{headers:student})).json();expect(rows.find(r=>r.id===bank.id).data.questions[0]).not.toHaveProperty('answer');
  33 | });
  34 | 
  35 | test('mobile discussions preserve text and enforce reply ownership',async({page,request})=>{
  36 |  const {teacher,gid}=await setup(request),thread=await create(request,teacher,gid,'FORUM',{});
  37 |  await enter(page,'student','Discussion Forum');const card=page.getByRole('article').filter({has:page.getByRole('heading',{name:thread.title,exact:true})});
  38 |  await card.getByLabel('Your reply',{exact:true}).fill('<script>window.untrusted=true</script> A real question');await card.getByRole('button',{name:'Post reply',exact:true}).click();await expect(card.getByText('<script>window.untrusted=true</script> A real question',{exact:true})).toBeVisible();expect(await page.evaluate(()=>window.untrusted)).toBeUndefined();await fits(page);
  39 | });
  40 | 
  41 | test('mobile mailing groups and birthday greetings queue actual inbox deliveries',async({page,request})=>{
  42 |  const {teacher,student,sid}=await setup(request);const today=new Date(),dob=`2000-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  43 |  expect((await request.put(api+'/profile/me',{headers:student,data:{date_of_birth:dob}})).ok()).toBeTruthy();await enter(page,'teacher','Mailing Groups');
  44 |  const title='Family group '+Date.now();await page.getByLabel('Title',{exact:true}).fill(title);await page.getByRole('listbox',{name:'Eligible recipients',exact:true}).selectOption(String(sid));await page.getByRole('button',{name:'Create draft',exact:true}).click();const card=page.getByRole('article').filter({has:page.getByRole('heading',{name:title,exact:true})});await card.getByRole('button',{name:'Publish',exact:true}).click();await card.getByLabel('Message subject',{exact:true}).fill('Reading reminder');await card.getByLabel('Message',{exact:true}).fill('Bring your workbook');await card.getByRole('button',{name:'Send group message',exact:true}).click();
  45 |  await expect.poll(async()=> (await (await request.get(api+'/communication/inbox',{headers:student})).json()).some(x=>x.title==='Reading reminder')).toBe(true);
  46 |  await module(page,'Birthday Greetings');await page.getByRole('checkbox',{name:'Demo Student',exact:true}).check();await page.getByRole('button',{name:'Send birthday greetings',exact:true}).click();await expect.poll(async()=> (await (await request.get(api+'/communication/inbox',{headers:student})).json()).some(x=>x.title==='Birthday greetings')).toBe(true);await fits(page);
  47 | });
  48 | 
  49 | 
  50 | test('mobile gallery draft upload and removal persist without publishing an empty gallery',async({page,request})=>{
  51 |  const {gid}=await setup(request);await enter(page,'teacher','Photo Gallery');
  52 |  const title='Gallery '+Date.now();await page.getByLabel('Title',{exact:true}).fill(title);await page.getByRole('combobox',{name:'Academic group',exact:true}).selectOption(String(gid));await page.getByRole('button',{name:'Create draft',exact:true}).click();
  53 |  const card=page.getByRole('article').filter({has:page.getByRole('heading',{name:title,exact:true})});
  54 |  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGNkYPjPgA0wYRUdtBIAy0MBD1YkjLoAAAAASUVORK5CYII=','base64');
  55 |  await card.locator('input[type=file]').setInputFiles({name:'photo.png',mimeType:'image/png',buffer:png});
  56 |  await expect(card.getByRole('button',{name:'Remove draft attachment',exact:true})).toBeVisible();await card.getByRole('button',{name:'Remove draft attachment',exact:true}).click();await expect(card.getByRole('button',{name:'Download attachment',exact:true})).toHaveCount(0);
  57 |  await card.getByRole('button',{name:'Publish',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Upload');await expect(card).toContainText('Draft');await fits(page);
  58 | });
  59 | 
  60 | test('mobile student directory persists contact edits and hides private data from teachers',async({page,request})=>{
  61 |  const {sid,student}=await setup(request);await enter(page,'admin','Students');
  62 |  await page.getByRole('button',{name:'View profile: Demo Student',exact:true}).click();await page.getByLabel('Phone',{exact:true}).fill('9876543210');await page.getByLabel('Address',{exact:true}).fill('Private acceptance address');await page.getByRole('button',{name:'Save student profile',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Student profile saved'})).toBeVisible();
  63 |  const own=await (await request.get(api+'/community/students',{headers:student})).json();expect(own.find(x=>x.id===sid).address).toBe('Private acceptance address');await fits(page);
  64 |  await page.getByRole('navigation',{name:'Mobile shortcuts'}).getByRole('button',{name:'Logout',exact:true}).click();await enter(page,'teacher','My Students');await page.getByRole('button',{name:'View profile: Demo Student',exact:true}).click();await expect(page.getByLabel('Phone',{exact:true})).toHaveValue('9876543210');await expect(page.getByLabel('Address',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Save student profile',exact:true})).toHaveCount(0);await fits(page);
  65 | });
  66 | 
```