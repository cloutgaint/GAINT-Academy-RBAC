const {test,expect}=require('@playwright/test');
const api='http://127.0.0.1:8199/api/v1';
const password='Password@123';
async function auth(request,role){const response=await request.post(api+'/auth/login',{data:{email:role+'@gaintacademy.com',password}});expect(response.ok()).toBeTruthy();return {Authorization:'Bearer '+(await response.json()).access_token}}
async function login(page,role='student'){await page.goto('/');await page.getByLabel('Email address').fill(role+'@gaintacademy.com');await page.locator('#login-password').fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('navigation',{name:'Role navigation'})).toBeAttached()}
async function installNativeAdapter(page){await page.evaluate(()=>{window.__nativeDocuments=[];window.__nativePrints=[];window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android',Plugins:{AcademyDownloads:{open:async value=>{window.__nativeDocuments.push(value);return {opened:true}},print:async value=>{window.__nativePrints.push(value);return {printDialogShown:true}}}}}})}

test('native identity printing includes only the selected card and a real PNG QR',async({page})=>{
 await login(page);await installNativeAdapter(page);
 await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:'Identity & Documents',exact:true}).click();
 await page.getByRole('button',{name:'Generate temporary identity code',exact:true}).click();await expect(page.getByAltText('Temporary identity QR')).toBeVisible();
 await page.getByRole('button',{name:'Print identity',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.__nativePrints.length)).toBe(1);
 const printed=await page.evaluate(()=>window.__nativePrints[0]);
 expect(printed.text).toContain('Demo Student');expect(printed.text).not.toContain('Print identity');expect(printed.text).not.toContain('Generate temporary identity');
 expect(printed.imageBase64).toMatch(/^iVBOR/);expect(Object.keys(printed).sort()).toEqual(['imageBase64','text','title']);
});

test('native certificate bulk selection downloads an authorized real ZIP',async({page,request})=>{
 const studentAuth=await auth(request,'student'),admin=await auth(request,'admin');
 const student=await (await request.get(api+'/auth/me',{headers:studentAuth})).json();
 const issued=await request.post(api+'/identity-documents/certificates',{headers:admin,data:{student_id:student.id,title:'Native download '+Date.now(),description:'Mobile parity acceptance',template:'Academic'}});expect(issued.status()).toBe(201);const certificate=await issued.json();
 await login(page);await installNativeAdapter(page);
 await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:'Identity & Documents',exact:true}).click();
 await page.getByRole('checkbox',{name:'Select certificate '+certificate.id,exact:true}).check();
 await page.getByRole('button',{name:'Download selected certificates (1)',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.__nativeDocuments.length)).toBe(1);
 const saved=await page.evaluate(()=>window.__nativeDocuments[0]);expect(saved.mimeType).toBe('application/zip');expect(saved.action).toBe('share');expect(Buffer.from(saved.base64,'base64').subarray(0,4)).toEqual(Buffer.from([80,75,3,4]));
 expect(Object.keys(saved).sort()).toEqual(['action','base64','filename','mimeType']);
});

test('native print sanitizes controls and refuses stale sessions before rendering',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(async()=>{
  const {printContent}=await import('/src/downloads.js');
  const node=document.createElement('section');const p=document.createElement('p');p.textContent='<script>literal feedback</script>';node.append(p);const button=document.createElement('button');button.textContent='Private app action';node.append(button);
  let payload,calls=0;
  const platform={isNativePlatform:()=>true,getPlatform:()=> 'ios',Plugins:{AcademyDownloads:{print:async value=>{payload=value;calls++;return {printDialogShown:true}}}}};
  await printContent(node,{platform,getToken:()=> 'current'});
  let rejected=false;try{await printContent(node,{platform,expectedToken:'old',getToken:()=> 'current'})}catch(error){rejected=/Session changed/.test(error.message)}
  return {payload,calls,rejected};
 });
 expect(result.calls).toBe(1);expect(result.rejected).toBe(true);expect(result.payload.text).toContain('<script>literal feedback</script>');expect(result.payload.text).not.toContain('Private app action');expect(result.payload).not.toHaveProperty('html');
});

test('campus administrators can verify identity without being offered unauthorized QR marking',async({page,request})=>{
 await login(page,'campus');await installNativeAdapter(page);
 await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:'Identity & Documents',exact:true}).click();
 await expect(page.getByRole('button',{name:'Verify identity or certificate',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Mark QR attendance',exact:true})).toHaveCount(0);
 const denied=await request.post(api+'/identity-documents/attendance',{headers:await auth(request,'campus'),data:{group_id:1,token:'untrusted'}});
 expect(denied.status()).toBe(403);
});
