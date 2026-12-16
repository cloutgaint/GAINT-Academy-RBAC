const {test,expect}=require('@playwright/test');
const collegeEmail=process.env.ACADEMY_COLLEGE_TEST_EMAIL;
const password=process.env.ACADEMY_COLLEGE_TEST_PASSWORD;
test.describe('College Edition UI',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test account credentials');
  for(const width of [320,360,390,430,768,1024,1440,1920]){
    test('dashboard fits viewport '+width,async({page})=>{
      await page.setViewportSize({width,height:900});
      await page.goto('/');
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
    await page.goto('/');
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

test.describe('College generic record workflows',()=>{
  const moduleName=process.env.ACADEMY_COLLEGE_RECORD_TEST_MODULE;
  test.skip(!collegeEmail||!password||!moduleName,'Configure a dedicated College test account and writable generic record module');
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto('/');
    await page.getByLabel('Email address').fill(collegeEmail);
    await page.locator('#login-password').fill(password);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(page.locator('.shell')).toHaveClass(/college-web/);
    await page.getByRole('button',{name:'Open navigation',exact:true}).click();
    await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:moduleName,exact:true}).click();
    await expect(page.locator('.college-records')).toBeVisible();
    await expect(page.locator('.record-pagination')).toBeVisible();
  });
  test('empty record name displays validation',async({page})=>{
    await page.getByRole('textbox',{name:'Record name',exact:true}).fill('');
    await page.locator('.record-form').getByRole('button',{name:'Add',exact:true}).click();
    await expect(page.locator('.college-records .error')).toContainText('Please enter a record name first.');
  });
  test('pagination starts at first page and search resets page',async({page})=>{
    const pagination=page.locator('.record-pagination');
    await expect(pagination.getByRole('button',{name:'Previous'})).toBeDisabled();
    await page.getByRole('textbox',{name:'Search records'}).fill('no-match-'+Date.now());
    await expect(page.locator('.record-empty')).toBeVisible();
    await expect(pagination.getByRole('button',{name:'Previous'})).toBeDisabled();
    await expect(pagination.getByRole('button',{name:'Next'})).toBeDisabled();
  });
  test('delete dialog cancellation preserves record',async({page})=>{
    const row=page.locator('.college-records tbody tr').filter({has:page.getByRole('button',{name:'Delete',exact:true})}).first();
    await expect(row).toBeVisible();
    const name=await row.locator('td').first().innerText();
    await row.getByRole('button',{name:'Delete',exact:true}).click();
    const dialog=page.locator('.college-delete-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button',{name:'Cancel'})).toBeFocused();
    await dialog.getByRole('button',{name:'Cancel'}).click();
    await expect(dialog).not.toBeVisible();
    await expect(row.locator('td').first()).toHaveText(name);
  });
});

test.describe('College navigation and accessibility',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test account credentials');
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto('/');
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
    await page.goto('/');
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
    ['ATTENDANCE','.academic-group-workspace'],
    ['TIMETABLE','.academic-workspace'],
    ['ASSIGNMENTS','.college-academic-items'],
    ['EXAMS','.college-academic-items'],
    ['RESULTS','.college-results'],
    ['FEES','.finance-workspace'],
    ['LEDGER','.finance-ledger-workspace'],
    ['LIBRARY','.college-operations'],
    ['TRANSPORT','.transport-workspace'],
    ['HOSTEL','.college-operations'],
    ['COMMUNICATION','.college-communication'],
    ['SAFETY','.college-studentsafety'],
    ['HR','.college-hrworkspace'],
    ['ACCESS_CONTROL','.settings-section'],
    ['DIRECTORY','.directory-workspace'],
    ['ACCOUNT_ADMIN','.college-accountadmin'],
    ['AUDIT','.audit-workspace'],
    ['COMPLIANCE','.college-complianceworkspace-detail'],
    ['COMMUNITY','.college-communityworkspace'],
    ['NOTICES','.college-notices'],
    ['LIVE_SAFETY_MAP','.live-safety-map-workspace']
  ];
  for(const [key,selector] of modules){
    test(key.toLowerCase()+' workspace fits desktop and mobile',async({page})=>{
      const module=process.env['ACADEMY_COLLEGE_'+key+'_MODULE'];
      test.skip(!module,'Configure the module label and an authorized test account');
      await page.setViewportSize({width:1440,height:900});
      await page.goto('/');
      await page.getByLabel('Email address').fill(collegeEmail);
      await page.locator('#login-password').fill(password);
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

for(const role of ['STUDENT','FACULTY','HOD','PRINCIPAL','ADMIN']){
  test('College '+role.toLowerCase()+' dashboard responsive themes',async({page})=>{
    const email=process.env['ACADEMY_COLLEGE_'+role+'_EMAIL'];
    const secret=process.env['ACADEMY_COLLEGE_'+role+'_PASSWORD'];
    test.skip(!email||!secret,'Configure dedicated College role credentials');
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/');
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

test.describe('College academic controls and language layouts',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test credentials');
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/');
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
  test('assessment disclosure and grading constraints',async({page})=>{
    const module=process.env.ACADEMY_COLLEGE_ASSESSMENT_MODULE;
    test.skip(!module,'Configure module with existing assessment items');
    await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:module,exact:true}).click();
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
  test('published report card responsive controls',async({page})=>{
    const module=process.env.ACADEMY_COLLEGE_REPORT_CARD_MODULE;
    test.skip(!module,'Configure module with a selected group and published marks');
    await page.getByRole('navigation',{name:'Role navigation'}).getByRole('button',{name:module,exact:true}).click();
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
    await page.goto('/');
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
