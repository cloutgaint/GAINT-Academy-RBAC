const {test,expect}=require('@playwright/test');
const collegeEmail=process.env.ACADEMY_COLLEGE_TEST_EMAIL;
const password=process.env.ACADEMY_COLLEGE_TEST_PASSWORD;
test.describe('College Edition UI',()=>{
  test.skip(!collegeEmail||!password,'Configure dedicated College test account credentials');
  for(const width of [360,390,768,1024,1440]){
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
    await page.reload();
    await expect(shell).toHaveClass(new RegExp('institution-'+edition));
    await expect(shell).not.toHaveClass(/college-web|college-dark/);
    await expect(page.locator('.college-theme-toggle')).toHaveCount(0);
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
