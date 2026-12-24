const {test,expect}=require('@playwright/test');
const collegeEmail=process.env.ACADEMY_COLLEGE_TEST_EMAIL;
const password=process.env.ACADEMY_COLLEGE_TEST_PASSWORD;
const api='http://127.0.0.1:8199/api/v1';
async function collegeToken(request,email){
  const response=await request.post(api+'/auth/login',{data:{email,password}});
  expect(response.ok()).toBeTruthy();
  return {Authorization:'Bearer '+(await response.json()).access_token};
}
async function collegeAcademicFixture(request,{publish=false}={}){
  const headers=await collegeToken(request,collegeEmail);
  const studentHeaders=await collegeToken(request,process.env.ACADEMY_COLLEGE_STUDENT_EMAIL);
  const student=await (await request.get(api+'/auth/me',{headers:studentHeaders})).json();
  const tag=Date.now()+'-'+Math.random().toString(36).slice(2,6);
  const created=await request.post(api+'/academic/groups',{headers,data:{code:'COL-'+tag,name:'College UI '+tag,academic_year:'2026-27',campus_id:1}});
  expect(created.status()).toBe(201);
  const group=await created.json();
  expect((await request.post(api+'/academic/groups/'+group.id+'/allocations',{headers,data:{user_id:student.id}})).ok()).toBeTruthy();
  const itemResponse=await request.post(api+'/academic/groups/'+group.id+'/items',{headers,data:{kind:'Exams',title:'College assessment '+tag,subject:'Quality Engineering',day:'2026-12-20',details:'Isolated browser fixture'}});
  expect(itemResponse.ok()).toBeTruthy();
  const item=await itemResponse.json();
  if(publish){
    const itemPath=api+'/academic/groups/'+group.id+'/items/'+item.id;
    expect((await request.put(itemPath+'/grade',{headers,data:{student_id:student.id,marks:88,feedback:'Verified College result'}})).ok()).toBeTruthy();
    expect((await request.post(itemPath+'/publish',{headers,data:{}})).ok()).toBeTruthy();
  }
  return {group,item,student};
}
test.describe('College Edition UI',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test account credentials');
  for(const width of [320,360,390,430,768,1024,1440,1920]){
    test('dashboard fits viewport '+width,async({page})=>{
      await page.setViewportSize({width,height:900});
      await page.goto('/?institution=college');
      await page.getByLabel('Email address').fill(collegeEmail);
      await page.locator('#login-password').fill(password);
      await page.getByRole('button',{name:'Sign in',exact:true}).click();
      await expect(page.locator('.shell')).toHaveClass(/college-web/);
      const toggle=page.locator('.college-theme-toggle');
      await expect(toggle).toBeVisible();
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      const initial=await toggle.getAttribute('aria-pressed');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed',initial==='true'?'false':'true');
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      await page.reload();
      await expect(page.locator('.college-theme-toggle')).toHaveAttribute('aria-pressed',initial==='true'?'false':'true');
    });
  }
});

for(const edition of ['school','university']){
  test(edition+' edition remains isolated from College theme',async({page})=>{
    const email=process.env['ACADEMY_'+edition.toUpperCase()+'_TEST_EMAIL'];
    const secret=process.env['ACADEMY_'+edition.toUpperCase()+'_TEST_PASSWORD'];
    test.skip(!email||!secret,'Configure dedicated '+edition+' test account credentials');
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(()=>localStorage.setItem('gaint.college.web.theme','dark'));
    await page.goto('/?institution='+edition);
    await page.getByLabel('Email address').fill(email);
    await page.locator('#login-password').fill(secret);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    const shell=page.locator('.shell');
    await expect(shell).toHaveClass(new RegExp('institution-'+edition));
    await expect(shell).not.toHaveClass(/college-web|college-dark/);
    await expect(page.locator('.college-theme-toggle')).toHaveCount(0);
    await expect(page.locator('.college-sidebar-logout')).toHaveCount(0);
    await expect(page.locator('.college-profile-menu')).toHaveCount(0);
    await page.reload();
    await expect(shell).toHaveClass(new RegExp('institution-'+edition));
    await expect(shell).not.toHaveClass(/college-web|college-dark/);
    await expect(page.locator('.college-theme-toggle')).toHaveCount(0);
    await expect(page.locator('.college-sidebar-logout')).toHaveCount(0);
    await expect(page.locator('.college-profile-menu')).toHaveCount(0);
  });
}

test.describe('College directory workflows',()=>{
  const moduleName=process.env.ACADEMY_COLLEGE_RECORD_TEST_MODULE;
  test.skip(!collegeEmail||!password||!moduleName,'Configure a dedicated College test account and authorized directory module');
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto('/?institution=college');
    await page.getByLabel('Email address').fill(collegeEmail);
    await page.locator('#login-password').fill(password);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.locator('.shell')).toHaveClass(/college-web/);
    await page.getByRole('button',{name:'Open navigation',exact:true}).click();
    await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:moduleName,exact:true}).click();
    await expect(page.locator('.directory-workspace')).toBeVisible();
    await expect(page.locator('.directory-pagination')).toBeVisible();
  });
  test('student profile disclosure opens and closes without losing directory state',async({page})=>{
    const profile=page.getByRole('button',{name:/^View profile:/}).first();
    await expect(profile).toBeVisible();
    await profile.click();
    const form=page.locator('.directory-workspace .record-form');
    await expect(form).toBeVisible();
    await form.getByRole('button',{name:'Close profile',exact:true}).click();
    await expect(form).toHaveCount(0);
    await expect(profile).toBeVisible();
  });
  test('pagination starts at first page and search resets page',async({page})=>{
    const pagination=page.locator('.directory-pagination');
    await expect(pagination.getByRole('button',{name:'Previous accounts'})).toBeDisabled();
    await page.getByRole('textbox',{name:'Find student'}).fill('no-match-'+Date.now());
    await page.getByRole('button',{name:'Search students'}).click();
    await expect(page.locator('.school-directory-empty')).toBeVisible();
    await expect(pagination.getByRole('button',{name:'Previous accounts'})).toBeDisabled();
    await expect(pagination.getByRole('button',{name:'Next accounts'})).toBeDisabled();
  });
  test('authorized account-management action keeps the College shell',async({page})=>{
    await page.getByRole('button',{name:'Manage student accounts',exact:true}).click();
    await expect(page.locator('.college-accountadmin')).toBeVisible();
    await expect(page.locator('.shell')).toHaveClass(/college-web/);
  });
});

test.describe('College navigation and accessibility',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test account credentials');
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto('/?institution=college');
    await page.getByLabel('Email address').fill(collegeEmail);
    await page.locator('#login-password').fill(password);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.locator('.shell')).toHaveClass(/college-web/);
  });
  test('mobile navigation supports keyboard search and Escape',async({page})=>{
    const opener=page.getByRole('button',{name:'Open navigation',exact:true});
    await opener.click();
    const nav=page.getByRole('navigation',{name:'Role navigation'});
    await expect(nav).toBeVisible();
    const filter=page.getByRole('textbox',{name:'Filter modules'});
    await filter.fill('Dashboard');
    await expect(nav.getByRole('button',{name:'Dashboard',exact:true})).toBeVisible();
    await filter.press('Enter');
    await expect(page.locator('#main-content')).toHaveAttribute('aria-label','Dashboard');
    await opener.click();
    await filter.fill('no-match-'+Date.now());
    await expect(nav.getByRole('button')).toHaveCount(0);
    await filter.press('Escape');
    await expect(filter).toHaveValue('');
  });
  test('navigation respects configured role menu expectations',async({page})=>{
    const allowed=process.env.ACADEMY_COLLEGE_ALLOWED_MODULE;
    const denied=process.env.ACADEMY_COLLEGE_DENIED_MODULE;
    test.skip(!allowed||!denied,'Configure expected allowed and denied modules for test role');
    await page.getByRole('button',{name:'Open navigation',exact:true}).click();
    const nav=page.getByRole('navigation',{name:'Role navigation'});
    await expect(nav.getByRole('button',{name:denied,exact:true})).toHaveCount(0);
    await nav.getByRole('button',{name:allowed,exact:true}).click();
    await expect(page.locator('#main-content')).toHaveAttribute('aria-label',allowed);
  });
  test('dashboard accessibility in light and dark themes',async({page})=>{
    const {default:AxeBuilder}=require('@axe-core/playwright');
    const toggle=page.locator('.college-theme-toggle');
    for(const dark of [false,true]){
      if((await toggle.getAttribute('aria-pressed'))!==String(dark)) await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
      const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      expect(results.violations).toEqual([]);
    }
  });
});

test.describe('College header and logout regression',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test account credentials');
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/?institution=college');
    await page.getByLabel('Email address').fill(collegeEmail);
    await page.locator('#login-password').fill(password);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.locator('.shell')).toHaveClass(/college-web/);
  });
  test('profile disclosure opens and closes with Escape',async({page})=>{
    const profile=page.locator('.college-profile-menu');
    const trigger=profile.locator('summary');
    await expect(trigger).toBeVisible();
    await trigger.click();
    await expect(profile.locator('.college-profile-popover')).toBeVisible();
    await expect(profile.getByRole('button',{name:'Logout',exact:true})).toBeVisible();
    await trigger.press('Escape');
    await expect(profile.locator('.college-profile-popover')).not.toBeVisible();
    await expect(trigger).toBeFocused();
  });
  for(const width of [390,1440]){
    test('sidebar logout returns to sign in at '+width,async({page})=>{
      await page.setViewportSize({width,height:844});
      if(width===390) await page.getByRole('button',{name:'Open navigation',exact:true}).click();
      const logout=page.locator('.college-sidebar-logout');
      await expect(logout).toBeVisible();
      await logout.click();
      await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
      await expect(page.locator('.college-web')).toHaveCount(0);
    });
  }
});

test.describe('College module responsive regression',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test credentials');
  const modules=[
    ['ATTENDANCE','.academic-group-workspace','ADMIN'],
    ['TIMETABLE','.academic-workspace','ADMIN'],
    ['ASSIGNMENTS','.college-academic-items','FACULTY'],
    ['EXAMS','.college-academic-items','ADMIN'],
    ['RESULTS','.college-results','FACULTY'],
    ['FEES','.finance-workspace','ADMIN'],
    ['LEDGER','.finance-ledger-workspace','ACCOUNTS'],
    ['LIBRARY','.college-operations','ADMIN'],
    ['TRANSPORT','.transport-workspace','ADMIN'],
    ['HOSTEL','.college-workflow','CAMPUS'],
    ['COMMUNICATION','.college-communication','ADMIN'],
    ['SAFETY','.college-studentsafety','STUDENT'],
    ['HR','.college-hrworkspace','HR'],
    ['ACCESS_CONTROL','.settings-section','ADMIN'],
    ['DIRECTORY','.directory-workspace','ADMIN'],
    ['ACCOUNT_ADMIN','.college-accountadmin','ADMIN'],
    ['AUDIT','.audit-workspace','AUDITOR'],
    ['COMPLIANCE','.auditor-compliance','AUDITOR'],
    ['COMMUNITY','.college-communityworkspace','ADMIN'],
    ['NOTICES','.college-notices','ADMIN'],
    ['REPORTS','.college-roleworkflows-detail','ADMIN'],
    ['LIVE_SAFETY_MAP','.live-safety-map-workspace','CAMPUS']
  ];
  for(const [key,selector,role] of modules){
    test(key.toLowerCase()+' workspace fits desktop and mobile',async({page})=>{
      const module=process.env['ACADEMY_COLLEGE_'+key+'_MODULE'];
      const roleEmail=process.env['ACADEMY_COLLEGE_'+role+'_EMAIL'];
      const rolePassword=process.env['ACADEMY_COLLEGE_'+role+'_PASSWORD'];
      test.skip(!module||!roleEmail||!rolePassword,'Configure the module label and its authorized College role account');
      await page.setViewportSize({width:1440,height:900});
      await page.goto('/?institution=college');
      await page.getByLabel('Email address').fill(roleEmail);
      await page.locator('#login-password').fill(rolePassword);
      await page.getByRole('button',{name:'Sign in',exact:true}).click();
      await expect(page.locator('.shell')).toHaveClass(/college-web/);
      await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:module,exact:true}).click();
      const workspace=page.locator(selector).first();
      await expect(workspace).toBeVisible();
      const toggle=page.locator('.college-theme-toggle');
      for(const dark of [false,true]){
        if(await toggle.getAttribute('aria-pressed')!==String(dark)) await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
        for(const width of [1440,768,390,360]){
          await page.setViewportSize({width,height:900});
          await expect(workspace).toBeVisible();
          await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
        }
      }
    });
  }
});

for(const role of ['STUDENT','FACULTY','PARENT','ADMIN','ACCOUNTS','HR','CAMPUS','AUDITOR']){
  test('College '+role.toLowerCase()+' dashboard responsive themes',async({page})=>{
    const email=process.env['ACADEMY_COLLEGE_'+role+'_EMAIL'];
    const secret=process.env['ACADEMY_COLLEGE_'+role+'_PASSWORD'];
    test.skip(!email||!secret,'Configure dedicated College role credentials');
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/?institution=college');
    await page.getByLabel('Email address').fill(email);
    await page.locator('#login-password').fill(secret);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.locator('.shell')).toHaveClass(/college-web/);
    const dashboard=page.locator('.college-dashboard');
    await expect(dashboard).toBeVisible();
    const toggle=page.locator('.college-theme-toggle');
    for(const dark of [false,true]){
      if(await toggle.getAttribute('aria-pressed')!==String(dark)) await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
      for(const width of [1440,768,390,360]){
        await page.setViewportSize({width,height:900});
        await expect(dashboard).toBeVisible();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      }
    }
  });
}

for(const role of ['HOD','PRINCIPAL']){
  test('College '+role.toLowerCase()+' dashboard responsive themes',()=>{
    test.skip(true,role+' is not defined by the current backend RBAC or demo seed; frontend tests cannot manufacture permissions.');
  });
}

test.describe('College academic controls and language layouts',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test credentials');
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/?institution=college');
    await page.getByLabel('Email address').fill(collegeEmail);
    await page.locator('#login-password').fill(password);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.locator('.shell')).toHaveClass(/college-web/);
  });
  for(const language of ['en','te','hi']){
    test('dashboard language layout '+language,async({page})=>{
      const choice=page.locator('.language-choice select');
      await choice.selectOption(language);
      await expect(choice).toHaveValue(language);
      for(const width of [1440,768,390,360]){
        await page.setViewportSize({width,height:900});
        await expect(page.locator('.college-dashboard')).toBeVisible();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      }
    });
  }
  test('assessment disclosure and grading constraints',async({page,request})=>{
    const module=process.env.ACADEMY_COLLEGE_ASSESSMENT_MODULE;
    test.skip(!module,'Configure module with existing assessment items');
    const fixture=await collegeAcademicFixture(request);
    await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:module,exact:true}).click();
    await page.locator('.college-academic-items').getByLabel('Academic group').selectOption(String(fixture.group.id));
    const assessment=page.locator('.academic-assessment').first();
    const toggle=assessment.locator('button[aria-expanded]').first();
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded','true');
    await expect(assessment.locator('.academic-assessment-body')).toBeVisible();
    await expect(toggle).toBeEnabled();
    const marks=assessment.locator('input[type=number]');
    if(await marks.count()){
      await marks.fill('101');
      expect(await marks.evaluate(el=>el.validity.rangeOverflow)).toBe(true);
      await marks.fill('0');
      expect(await marks.evaluate(el=>el.validity.valid)).toBe(true);
    }
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded','false');
  });
  test('published report card responsive controls',async({page,request})=>{
    const module=process.env.ACADEMY_COLLEGE_REPORT_CARD_MODULE;
    test.skip(!module,'Configure module with a selected group and published marks');
    const fixture=await collegeAcademicFixture(request,{publish:true});
    await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:module,exact:true}).click();
    await page.locator('.college-academic-items').getByLabel('Academic group').selectOption(String(fixture.group.id));
    const report=page.locator('.college-reportcards-detail').first();
    await expect(report.locator('#academy-report-card')).toBeVisible();
    await expect(report.getByRole('button',{name:'Download PDF',exact:true})).toBeEnabled();
    await expect(report.getByRole('button',{name:'Print / Save as PDF',exact:true})).toBeEnabled();
    await page.setViewportSize({width:360,height:900});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  });
});

test.describe('College navigation search regression in both themes',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test credentials');
  test('search count, empty state and clearing stay consistent',async({page})=>{
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/?institution=college');
    await page.getByLabel('Email address').fill(collegeEmail);
    await page.locator('#login-password').fill(password);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.locator('.shell')).toHaveClass(/college-web/);
    const nav=page.getByRole('navigation',{name:'Role navigation'});
    const filter=page.getByRole('textbox',{name:'Filter modules'});
    const toggle=page.locator('.college-theme-toggle');
    await expect(nav.getByRole('button',{name:'Dashboard',exact:true})).toBeVisible();
    for(const dark of [false,true]){
      if(await toggle.getAttribute('aria-pressed')!==String(dark)) await toggle.click();
      await filter.fill('  Dashboard  ');
      await expect(nav.getByRole('button',{name:'Dashboard',exact:true})).toBeVisible();
      await expect.poll(async()=>Number((await nav.locator('.college-search-count').innerText()).trim().split(/\s+/)[0])).toBe(await nav.getByRole('button').count());
      await filter.fill('no-match-'+Date.now());
      await expect(nav.getByRole('button')).toHaveCount(0);
      await expect(nav.locator('.menu-empty')).toBeVisible();
      await page.getByRole('button',{name:'Clear search'}).click();
      await expect(filter).toHaveValue('');
      await expect(nav.getByRole('button',{name:'Dashboard',exact:true})).toBeVisible();
      await expect(nav.locator('.menu-empty')).toHaveCount(0);
    }
  });
});

test('College parent live location uses a clean no-key fallback',async({page},info)=>{
  test.skip(!process.env.ACADEMY_COLLEGE_PARENT_EMAIL||!process.env.ACADEMY_COLLEGE_PARENT_PASSWORD,'Configure dedicated College parent credentials');
  const consoleErrors=[];
  page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text())});
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/?institution=college');
  await page.getByLabel('Email address').fill(process.env.ACADEMY_COLLEGE_PARENT_EMAIL);
  await page.locator('#login-password').fill(process.env.ACADEMY_COLLEGE_PARENT_PASSWORD);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:'Live Location',exact:true}).click();
  await expect(page.locator('.map-placeholder')).toContainText('Map preview unavailable');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('college-parent-live-location-fallback.png'),fullPage:true});
  expect(consoleErrors).toEqual([]);
});

test('College theme uses approved login palette',async({page})=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test credentials');
  await page.goto('/?institution=college');
  await page.getByLabel('Email address').fill(collegeEmail);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  const shell=page.locator('.college-web');
  await expect(shell).toBeVisible();
  const toggle=page.locator('.college-theme-toggle');
  if(await toggle.getAttribute('aria-pressed')==='true') await toggle.click();
  for(const [token,value] of Object.entries({'--brand-primary':'#6d28d9','--c-bg':'#f5f3ff','--college-hover-border':'#a78bfa','--college-button-hover':'#5b21b6'})){
    await expect.poll(()=>shell.evaluate((el,key)=>getComputedStyle(el).getPropertyValue(key).trim(),token)).toBe(value);
  }
});
