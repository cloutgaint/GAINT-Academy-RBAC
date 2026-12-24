const {test,expect}=require('@playwright/test');
const email=process.env.ACADEMY_SCHOOL_TEST_EMAIL;
const password=process.env.ACADEMY_SCHOOL_TEST_PASSWORD;
async function login(page,email,password){
  await page.goto('/');
  await page.getByLabel('Email address').fill(email);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
}
test.describe('School Edition UI',()=>{
  test.skip(!email||!password,'Configure dedicated School test account credentials');
  for(const width of [360,390,768,1024,1440]){
    test('responsive dashboard and persistent theme '+width,async({page})=>{
      await page.setViewportSize({width,height:900});
      await login(page,email,password);
      await expect(page.locator('.shell')).toHaveClass(/school-web/);
      await expect(page.locator('.school-role-dashboard')).toBeVisible();
      const toggle=page.locator('.school-theme-toggle');
      for(const dark of [false,true]){
        if(await toggle.getAttribute('aria-pressed')!==String(dark)) await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      }
      await page.reload();
      await expect(toggle).toHaveAttribute('aria-pressed','true');
    });
  }
  test('profile keyboard controls and logout',async({page})=>{
    await page.setViewportSize({width:1440,height:900});
    await login(page,email,password);
    const profile=page.locator('.school-profile-menu');
    const trigger=profile.locator('summary');
    await trigger.click();
    await expect(profile.locator('.school-profile-popover')).toBeVisible();
    await trigger.press('Escape');
    await expect(profile.locator('.school-profile-popover')).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await page.locator('.school-sidebar-footer button').click();
    await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
  });
  test('record workspace search and pagination',async({page})=>{
    const module=process.env.ACADEMY_SCHOOL_RECORD_TEST_MODULE;
    test.skip(!module,'Configure an authorized generic School record module');
    await page.setViewportSize({width:1440,height:900});
    await login(page,email,password);
    await page.locator('.sidebar').getByRole('button',{name:module,exact:true}).click();
    const workspace=page.locator('.college-records');
    await expect(workspace).toBeVisible();
    const search=workspace.getByRole('textbox',{name:'Search records'});
    await expect(search).toBeVisible();
    const name=workspace.getByRole('textbox',{name:'Record name'});
    const editable=await name.count()>0;
    if(editable) await name.fill('Unsaved browser test draft');
    await search.fill('no-match-'+Date.now());
    await expect(workspace.locator('.record-empty')).toBeVisible();
    if(editable) await expect(name).toHaveValue('Unsaved browser test draft');
    await expect(workspace.locator('.record-pagination').getByRole('button',{name:'Previous'})).toBeDisabled();
    await expect(workspace.locator('.record-pagination').getByRole('button',{name:'Next'})).toBeDisabled();
    await search.clear();
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  });
  for(const [key,selector] of [
    ['ATTENDANCE','.academic-group-workspace'],
    ['HOMEWORK','.college-academic-items'],
    ['ASSIGNMENTS','.college-academic-items'],
    ['EXAMS','.college-academic-items'],
    ['RESULTS','.college-results'],
    ['TIMETABLE','.academic-workspace']
  ]){
    test('academic workspace '+key.toLowerCase(),async({page})=>{
      const module=process.env['ACADEMY_SCHOOL_'+key+'_MODULE'];
      test.skip(!module,'Configure authorized academic module label');
      await page.setViewportSize({width:1440,height:900});
      await login(page,email,password);
      await page.locator('.sidebar').getByRole('button',{name:module,exact:true}).click();
      const workspace=page.locator(selector).first();
      await expect(workspace).toBeVisible();
      const group=workspace.locator('select').first();
      await expect(group).toBeVisible();
      await expect.poll(()=>group.locator('option:not([value=""])').count()).toBeGreaterThan(0);
      const value=await group.locator('option:not([value=""])').first().getAttribute('value');
      await group.selectOption(value);
      await expect(group).toHaveValue(value);
      if(key==='TIMETABLE') await expect(workspace.locator('.weekly-calendar-scroll')).toBeVisible();
      for(const width of [1440,768,390,360]){
        await page.setViewportSize({width,height:900});
        await expect(group).toBeVisible();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      }
    });
  }
  for(const [key,selector] of [
    ['FEES','.finance-workspace'],
    ['LEDGER','.finance-ledger-workspace'],
    ['LIBRARY','.college-operations'],
    ['TRANSPORT','.transport-workspace'],
    ['COMMUNICATION','.college-communication'],
    ['SAFETY','.college-studentsafety'],
    ['PARENT_TRACKING','.tracking-grid'],
    ['HR','.college-hrworkspace'],
    ['ACCESS_CONTROL','.settings-section']
  ]){
    test('operational workspace '+key.toLowerCase(),async({page})=>{
      const module=process.env['ACADEMY_SCHOOL_'+key+'_MODULE'];
      test.skip(!module,'Configure authorized operational module label');
      await page.setViewportSize({width:1440,height:900});
      await login(page,email,password);
      await expect(page.locator('.shell')).toHaveClass(/school-web/);
      await page.locator('.sidebar').getByRole('button',{name:module,exact:true}).click();
      const workspace=page.locator(selector).first();
      await expect(workspace).toBeVisible();
      const toggle=page.locator('.school-theme-toggle');
      for(const dark of [false,true]){
        if(await toggle.getAttribute('aria-pressed')!==String(dark)) await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
        for(const width of [1440,768,390,360]){
          await page.setViewportSize({width,height:900});
          await expect(workspace).toBeVisible();
          await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
        }
        await page.setViewportSize({width:1440,height:900});
      }
    });
  }
  test('role scoped navigation',async({page})=>{
    const allowed=process.env.ACADEMY_SCHOOL_ALLOWED_MODULE;
    const denied=process.env.ACADEMY_SCHOOL_DENIED_MODULE;
    test.skip(!allowed||!denied,'Configure allowed and denied module labels for this role');
    await page.setViewportSize({width:1440,height:900});
    await login(page,email,password);
    await expect(page.locator('.shell')).toHaveClass(/school-web/);
    const nav=page.locator('.sidebar');
    await expect(nav.getByRole('button',{name:allowed,exact:true})).toBeVisible();
    await expect(nav.getByRole('button',{name:denied,exact:true})).toHaveCount(0);
    await nav.getByRole('button',{name:allowed,exact:true}).click();
    await expect(page.locator('.content').getByRole('heading',{name:allowed,exact:true}).first()).toBeVisible();
  });
  test('record validation and delete cancellation',async({page})=>{
    const module=process.env.ACADEMY_SCHOOL_WRITABLE_RECORD_MODULE;
    test.skip(!module,'Configure writable generic module with an existing test record');
    await page.setViewportSize({width:1440,height:900});
    await login(page,email,password);
    await page.locator('.sidebar').getByRole('button',{name:module,exact:true}).click();
    const workspace=page.locator('.college-records');
    await expect(workspace).toBeVisible();
    const form=workspace.locator('.record-form');
    await form.getByRole('textbox',{name:'Record name'}).fill('   ');
    await form.getByRole('button',{name:'Add',exact:true}).click();
    await expect(workspace.locator('.error')).toContainText('Please enter a record name first.');
    const row=workspace.locator('tbody tr').filter({has:page.getByRole('button',{name:'Delete',exact:true})}).first();
    await expect(row).toBeVisible();
    const original=await row.innerText();
    await row.getByRole('button',{name:'Delete',exact:true}).click();
    const dialog=workspace.locator('.college-delete-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button',{name:'Cancel',exact:true})).toBeFocused();
    await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
    await expect(dialog).not.toBeVisible();
    await expect(row).toHaveText(original);
  });
  test('assessment panel and grading controls',async({page})=>{
    const module=process.env.ACADEMY_SCHOOL_ASSESSMENT_MODULE;
    test.skip(!module,'Configure academic item module with existing assessments');
    await login(page,email,password);
    await page.locator('.sidebar').getByRole('button',{name:module,exact:true}).click();
    const workspace=page.locator('.college-academic-items');
    const group=workspace.locator('select').first();
    await expect.poll(()=>group.locator('option:not([value=""])').count()).toBeGreaterThan(0);
    await group.selectOption(await group.locator('option:not([value=""])').first().getAttribute('value'));
    const assessment=workspace.locator('.academic-assessment').first();
    const toggle=assessment.locator('button').first();
    await expect(toggle).toHaveAttribute('aria-expanded','false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded','true');
    await expect(assessment.locator('.academic-assessment-body')).toBeVisible();
    const marks=assessment.locator('input[type=number]');
    if(await marks.count()){
      await marks.fill('101');
      expect(await marks.evaluate(el=>el.validity.rangeOverflow)).toBe(true);
      await marks.fill('0');
      expect(await marks.evaluate(el=>el.validity.valid)).toBe(true);
    }
    await expect(toggle).toBeEnabled();
    await toggle.click();
    await expect(assessment.locator('.academic-assessment-body')).toHaveCount(0);
  });
  test('published report card controls',async({page})=>{
    const module=process.env.ACADEMY_SCHOOL_REPORT_CARD_MODULE;
    test.skip(!module,'Configure module with published report cards');
    await login(page,email,password);
    await page.locator('.sidebar').getByRole('button',{name:module,exact:true}).click();
    const group=page.locator('.college-results>label select,.college-academic-items>label select').first();
    await expect.poll(()=>group.locator('option:not([value=""])').count()).toBeGreaterThan(0);
    await group.selectOption(await group.locator('option:not([value=""])').first().getAttribute('value'));
    const report=page.locator('.college-reportcards-detail');
    await expect(report.locator('#academy-report-card')).toBeVisible();
    await expect(report.getByRole('button',{name:'Download PDF',exact:true})).toBeEnabled();
    await expect(report.getByRole('button',{name:'Print / Save as PDF',exact:true})).toBeEnabled();
    await page.setViewportSize({width:360,height:900});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  });
  test('multilingual dashboard layout',async({page})=>{
    await login(page,email,password);
    const language=page.locator('.language-choice select');
    for(const value of ['en','te','hi']){
      await language.selectOption(value);
      await expect(language).toHaveValue(value);
      for(const width of [1440,768,390,360]){
        await page.setViewportSize({width,height:900});
        await expect(page.locator('.school-role-dashboard')).toBeVisible();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      }
    }
    await language.selectOption('en');
  });
  test('mobile sidebar search keyboard controls',async({page})=>{
    await page.setViewportSize({width:390,height:900});
    await login(page,email,password);
    await page.getByRole('button',{name:'Open navigation',exact:true}).click();
    const search=page.locator('.sidebar .nav-search input');
    await expect(search).toBeVisible();
    await search.fill('no-match-'+Date.now());
    await expect(page.locator('.sidebar .menu-empty')).toBeVisible();
    await search.press('Escape');
    await expect(search).toHaveValue('');
    await search.fill('no-match-'+Date.now());
    await page.locator('.sidebar .college-search-clear').click();
    await expect(search).toHaveValue('');
    await page.getByRole('button',{name:'Close navigation',exact:true}).click();
    await expect(page.getByRole('button',{name:'Open navigation',exact:true})).toBeVisible();
  });
  test('accessibility in both themes',async({page})=>{
    await login(page,email,password);
    const {default:AxeBuilder}=require('@axe-core/playwright');
    const toggle=page.locator('.school-theme-toggle');
    for(const dark of [false,true]){
      if(await toggle.getAttribute('aria-pressed')!==String(dark)) await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
      const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      expect(result.violations).toEqual([]);
    }
  });
});
for(const edition of ['college','university']){
  test(edition+' isolated from School theme',async({page})=>{
    const email=process.env['ACADEMY_'+edition.toUpperCase()+'_TEST_EMAIL'];
    const password=process.env['ACADEMY_'+edition.toUpperCase()+'_TEST_PASSWORD'];
    test.skip(!email||!password,'Configure dedicated edition test credentials');
    await page.addInitScript(()=>localStorage.setItem('gaint.school.web.theme','dark'));
    await login(page,email,password);
    await expect(page.locator('.shell')).toHaveClass(new RegExp('institution-'+edition));
    await expect(page.locator('.school-web,.school-dark,.school-theme-toggle,.school-profile-menu,.school-sidebar-footer')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.shell')).toHaveClass(new RegExp('institution-'+edition));
    await expect(page.locator('.school-web,.school-dark,.school-theme-toggle,.school-profile-menu,.school-sidebar-footer')).toHaveCount(0);
  });
}

for(const role of ['STUDENT','PARENT','PRINCIPAL','ADMIN']){
  test('School dashboard role '+role.toLowerCase(),async({page})=>{
    const email=process.env['ACADEMY_SCHOOL_'+role+'_EMAIL'];
    const password=process.env['ACADEMY_SCHOOL_'+role+'_PASSWORD'];
    test.skip(!email||!password,'Configure dedicated School role test credentials');
    await page.setViewportSize({width:1440,height:900});
    await login(page,email,password);
    await expect(page.locator('.shell')).toHaveClass(/school-web/);
    await expect(page.locator('.school-role-dashboard')).toBeVisible();
    const toggle=page.locator('.school-theme-toggle');
    for(const dark of [false,true]){
      if(await toggle.getAttribute('aria-pressed')!==String(dark)) await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed',String(dark));
      for(const width of [1440,768,390,360]){
        await page.setViewportSize({width,height:900});
        await expect(page.locator('.school-role-dashboard')).toBeVisible();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      }
    }
  });
}

test('School theme uses approved brand tokens', async ({page}) => {
  test.skip(!email || !password, 'Configure dedicated School test account credentials');
  await login(page,email,password);
  const shell=page.locator('.school-web');
  await expect(shell).toBeVisible();
  const toggle=page.locator('.school-theme-toggle');
  if(await toggle.getAttribute('aria-pressed')==='true') await toggle.click();
  await expect.poll(()=>shell.evaluate(el=>getComputedStyle(el).getPropertyValue('--brand-primary').trim())).toBe('#047857');
  await expect.poll(()=>shell.evaluate(el=>getComputedStyle(el).getPropertyValue('--s-bg').trim())).toBe('#f0f9ff');
  await expect.poll(()=>shell.evaluate(el=>getComputedStyle(el).getPropertyValue('--school-hover-border').trim())).toBe('#34d399');
});
