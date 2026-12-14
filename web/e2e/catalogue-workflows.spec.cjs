const {test,expect}=require('@playwright/test');
const api='http://127.0.0.1:8199/api/v1',password='Password@123';
async function auth(request,role){const r=await request.post(api+'/auth/login',{data:{email:role+'@gaintacademy.com',password}});expect(r.ok()).toBeTruthy();return {Authorization:'Bearer '+(await r.json()).access_token}}
async function setup(request){
 const admin=await auth(request,'admin'),teacher=await auth(request,'teacher'),student=await auth(request,'student');
 const members=await (await request.get(api+'/users',{headers:admin})).json();
 const sid=members.find(u=>u.email==='student@gaintacademy.com').id,tid=members.find(u=>u.email==='teacher@gaintacademy.com').id;
 const created=await request.post(api+'/academic/groups',{headers:admin,data:{code:'CAT-'+Date.now()+'-'+Math.random().toString(36).slice(2,5),name:'Catalogue class',academic_year:'2026-27',campus_id:1}});expect(created.status()).toBe(201);const gid=(await created.json()).id;
 for(const id of [sid,tid])expect((await request.post(api+`/academic/groups/${gid}/allocations`,{headers:admin,data:{user_id:id}})).status()).toBe(201);
 return {teacher,student,sid,gid};
}
async function enter(page,role,title){await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByLabel('Email address').fill(role+'@gaintacademy.com');await page.locator('#login-password').fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:title,exact:true}).click();await expect(page.locator('#main-content')).toHaveAttribute('aria-label',title)}
async function module(page,title){await page.getByRole('button',{name:'Open navigation',exact:true}).click();await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:title,exact:true}).click();await expect(page.locator('#main-content')).toHaveAttribute('aria-label',title)}
async function create(request,headers,gid,kind,data){let r=await request.post(api+'/community/items',{headers,data:{title:'Acceptance '+kind+' '+Date.now(),kind,group_id:gid,data}});expect(r.status()).toBe(201);let row=await r.json();r=await request.post(api+`/community/items/${row.id}/state`,{headers,data:{version:row.version,status:'Published'}});expect(r.ok()).toBeTruthy();return r.json()}
async function fits(page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy()}

test('mobile resource authoring, publication and native external browser',async({page,request})=>{
 const {teacher,gid}=await setup(request);await enter(page,'teacher','K-Links');
 const title='Resource '+Date.now();await page.getByLabel('Title',{exact:true}).fill(title);await page.getByRole('combobox',{name:'Academic group',exact:true}).selectOption(String(gid));await page.getByLabel('HTTPS resource URL',{exact:true}).fill('https://example.org/lesson');
 await page.getByRole('button',{name:'Create draft',exact:true}).click();const card=page.getByRole('article').filter({has:page.getByRole('heading',{name:title,exact:true})});await expect(card).toBeVisible();await card.getByRole('button',{name:'Publish',exact:true}).click();await expect(card).toContainText('Published');
 await page.evaluate(()=>{window.openedResources=[];window.Capacitor={isNativePlatform:()=>true,Plugins:{Browser:{open:async p=>{window.openedResources.push(p)}}}}});
 await card.getByRole('button',{name:'Open resource',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.openedResources.length)).toBe(1);expect(await page.evaluate(()=>window.openedResources[0])).toEqual({url:'https://example.org/lesson'});await fits(page);
});

test('mobile feedback and past-year question practice persist scoped responses',async({page,request})=>{
 const {teacher,student,gid}=await setup(request);
 const survey=await create(request,teacher,gid,'SURVEY',{questions:[{prompt:'Was the lesson useful?',choices:['Yes','No']}]});
 const bank=await create(request,teacher,gid,'QUESTION_BANK',{subject:'Math',academic_year:'2025-26',questions:[{prompt:'2 plus 2?',choices:['3','4'],answer:'4'}]});
 await enter(page,'student','Feedback Surveys');const surveyCard=page.getByRole('article').filter({has:page.getByRole('heading',{name:survey.title,exact:true})});await surveyCard.getByRole('combobox',{name:'Was the lesson useful?',exact:true}).selectOption('Yes');await surveyCard.getByRole('button',{name:'Submit answers',exact:true}).click();
 await expect.poll(async()=> (await (await request.get(api+`/community/items/${survey.id}/responses`,{headers:teacher})).json()).length).toBe(1);
 await module(page,'Question Banks');const bankCard=page.getByRole('article').filter({has:page.getByRole('heading',{name:bank.title,exact:true})});await bankCard.getByRole('combobox',{name:'2 plus 2?',exact:true}).selectOption('4');await bankCard.getByRole('button',{name:'Submit answers',exact:true}).click();await expect(bankCard).toContainText('Latest score: 1 / 1');await fits(page);
 const rows=await (await request.get(api+'/community/items?kind=QUESTION_BANK',{headers:student})).json();expect(rows.find(r=>r.id===bank.id).data.questions[0]).not.toHaveProperty('answer');
});

test('mobile discussions preserve text and enforce reply ownership',async({page,request})=>{
 const {teacher,gid}=await setup(request),thread=await create(request,teacher,gid,'FORUM',{});
 await enter(page,'student','Discussion Forum');const card=page.getByRole('article').filter({has:page.getByRole('heading',{name:thread.title,exact:true})});
 await card.getByLabel('Your reply',{exact:true}).fill('<script>window.untrusted=true</script> A real question');await card.getByRole('button',{name:'Post reply',exact:true}).click();await expect(card.getByText('<script>window.untrusted=true</script> A real question',{exact:true})).toBeVisible();expect(await page.evaluate(()=>window.untrusted)).toBeUndefined();await fits(page);
});

test('mobile mailing groups and birthday greetings queue actual inbox deliveries',async({page,request})=>{
 const {teacher,student,sid}=await setup(request);const today=new Date(),dob=`2000-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
 expect((await request.put(api+'/profile/me',{headers:student,data:{date_of_birth:dob}})).ok()).toBeTruthy();await enter(page,'teacher','Mailing Groups');
 const title='Family group '+Date.now();await page.getByLabel('Title',{exact:true}).fill(title);await page.getByRole('listbox',{name:'Eligible recipients',exact:true}).selectOption(String(sid));await page.getByRole('button',{name:'Create draft',exact:true}).click();const card=page.getByRole('article').filter({has:page.getByRole('heading',{name:title,exact:true})});await card.getByRole('button',{name:'Publish',exact:true}).click();await card.getByLabel('Message subject',{exact:true}).fill('Reading reminder');await card.getByLabel('Message',{exact:true}).fill('Bring your workbook');await card.getByRole('button',{name:'Send group message',exact:true}).click();
 await expect.poll(async()=> (await (await request.get(api+'/communication/inbox',{headers:student})).json()).some(x=>x.title==='Reading reminder')).toBe(true);
 await module(page,'Birthday Greetings');await page.getByRole('checkbox',{name:'Demo Student',exact:true}).check();await page.getByRole('button',{name:'Send birthday greetings',exact:true}).click();await expect.poll(async()=> (await (await request.get(api+'/communication/inbox',{headers:student})).json()).some(x=>x.title==='Birthday greetings')).toBe(true);await fits(page);
});


test('mobile gallery draft upload and removal persist without publishing an empty gallery',async({page,request})=>{
 const {gid}=await setup(request);await enter(page,'teacher','Photo Gallery');
 const title='Gallery '+Date.now();await page.getByLabel('Title',{exact:true}).fill(title);await page.getByRole('combobox',{name:'Academic group',exact:true}).selectOption(String(gid));await page.getByRole('button',{name:'Create draft',exact:true}).click();
 const card=page.getByRole('article').filter({has:page.getByRole('heading',{name:title,exact:true})});
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGNkYPjPgA0wYRUdtBIAy0MBD1YkjLoAAAAASUVORK5CYII=','base64');
 await card.locator('input[type=file]').setInputFiles({name:'photo.png',mimeType:'image/png',buffer:png});
 await expect(card.getByRole('button',{name:'Remove draft attachment',exact:true})).toBeVisible();await card.getByRole('button',{name:'Remove draft attachment',exact:true}).click();await expect(card.getByRole('button',{name:'Download attachment',exact:true})).toHaveCount(0);
 await card.getByRole('button',{name:'Publish',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Upload');await expect(card).toContainText('Draft');await fits(page);
});

test('mobile student directory persists contact edits and hides private data from teachers',async({page,request})=>{
 const {sid,student}=await setup(request);await enter(page,'admin','Students');
 await page.getByRole('button',{name:'View profile: Demo Student',exact:true}).click();await page.getByLabel('Phone',{exact:true}).fill('9876543210');await page.getByLabel('Address',{exact:true}).fill('Private acceptance address');await page.getByRole('button',{name:'Save student profile',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Student profile saved'})).toBeVisible();
 const own=await (await request.get(api+'/community/students',{headers:student})).json();expect(own.find(x=>x.id===sid).address).toBe('Private acceptance address');await fits(page);
 await page.getByRole('navigation',{name:'Mobile shortcuts'}).getByRole('button',{name:'Logout',exact:true}).click();await enter(page,'teacher','My Students');await page.getByRole('button',{name:'View profile: Demo Student',exact:true}).click();await expect(page.getByLabel('Phone',{exact:true})).toHaveValue('9876543210');await expect(page.getByLabel('Address',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Save student profile',exact:true})).toHaveCount(0);await fits(page);
});
