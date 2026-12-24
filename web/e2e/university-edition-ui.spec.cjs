const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;
const email=process.env.ACADEMY_UNIVERSITY_TEST_EMAIL;
const password=process.env.ACADEMY_UNIVERSITY_TEST_PASSWORD;
async function login(page,email,password){
  const edition = /^(school|college)\./.exec(email)?.[1] || 'university';
  await page.goto('/?institution=' + edition);
  await page.getByLabel('Email address').fill(email);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
}
test.describe('University web edition',()=>{
  test.skip(!email||!password,'Configure dedicated University test credentials');
  for(const width of [360,390,768,1024,1440]){
    test('responsive dashboard and persistent theme '+width,async({page})=>{
      await page.setViewportSize({width,height:900});
      await login(page,email,password);
      const shell=page.locator('.shell');
      await expect(shell).toHaveClass(/university-web/);
      await expect(shell).not.toHaveClass(/college-web/);
      await expect(page.locator('.university-dashboard')).toBeVisible();
      const toggle=page.locator('.university-theme-toggle');
      await expect(toggle).toHaveAttribute('aria-pressed','false');
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      await toggle.click();
      await expect(shell).toHaveClass(/university-dark/);
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      await page.reload();
      await expect(toggle).toHaveAttribute('aria-pressed','true');
      await toggle.click();
      await expect(shell).not.toHaveClass(/university-dark/);
    });
  }
  test('dashboard accessibility in both themes',async({page})=>{
    await login(page,email,password);
    await expect(page.locator('.university-dashboard')).toBeVisible();
    for(const dark of [false,true]){
      if(dark) await page.locator('.university-theme-toggle').click();
      const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      expect(results.violations).toEqual([]);
    }
  });
});
for(const edition of ['school','college']){
  test(edition+' is isolated from University theme',async({page})=>{
    const prefix='ACADEMY_'+edition.toUpperCase()+'_TEST_';
    const email=process.env[prefix+'EMAIL'],password=process.env[prefix+'PASSWORD'];
    test.skip(!email||!password,'Configure dedicated edition test credentials');
    await page.addInitScript(()=>localStorage.setItem('gaint.university.web.theme','dark'));
    await login(page,email,password);
    await expect(page.locator('.shell')).toHaveClass(new RegExp('institution-'+edition));
    await expect(page.locator('.shell')).not.toHaveClass(/university-web|university-dark/);
    await expect(page.locator('.university-theme-toggle')).toHaveCount(0);
  });
}

test.describe('University module workflows',()=>{
  test.skip(!email||!password,'Configure University test credentials');
  async function openModule(page,name){
    const nav=page.getByRole('navigation',{name:'Role navigation'});
    await nav.getByRole('button',{name,exact:true}).click();
  }
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:1440,height:900});
    await login(page,email,password);
    await expect(page.locator('.university-dashboard')).toBeVisible();
  });
  test('authorized and unauthorized module visibility',async({page})=>{
    const allowed=process.env.ACADEMY_UNIVERSITY_ALLOWED_MODULE;
    const denied=process.env.ACADEMY_UNIVERSITY_DENIED_MODULE;
    test.skip(!allowed||!denied,'Configure expected role permissions');
    const nav=page.getByRole('navigation',{name:'Role navigation'});
    await expect(nav.getByRole('button',{name:allowed,exact:true})).toBeVisible();
    await expect(nav.getByRole('button',{name:denied,exact:true})).toHaveCount(0);
    await openModule(page,allowed);
    await expect(page.locator('#main-content')).toHaveAttribute('aria-label',allowed);
  });
  test('academic group selection workspace',async({page})=>{
    const name=process.env.ACADEMY_UNIVERSITY_ACADEMIC_TEST_MODULE;
    test.skip(!name,'Configure an authorized academic group module');
    await openModule(page,name);
    await expect(page.locator('.academic-group-workspace')).toBeVisible();
    await expect(page.locator('.academic-group-picker select')).toBeVisible();
  });
  test('record search and pagination',async({page})=>{
    const name=process.env.ACADEMY_UNIVERSITY_RECORD_TEST_MODULE;
    test.skip(!name,'Configure an authorized generic record module');
    await openModule(page,name);
    const pagination=page.locator('.record-pagination');
    await expect(pagination.getByRole('button',{name:'Previous'})).toBeDisabled();
    await page.getByRole('textbox',{name:'Search records'}).fill('no-match-'+Date.now());
    await expect(page.locator('.record-empty')).toBeVisible();
    await expect(pagination.getByRole('button',{name:'Next'})).toBeDisabled();
  });
  test('delete cancellation preserves record',async({page})=>{
    const name=process.env.ACADEMY_UNIVERSITY_RECORD_TEST_MODULE;
    test.skip(!name,'Configure a writable test module with a deletable record');
    await openModule(page,name);
    const row=page.locator('.college-records tbody tr').filter({has:page.getByRole('button',{name:'Delete',exact:true})}).first();
    await expect(row).toBeVisible();
    const original=await row.innerText();
    await row.getByRole('button',{name:'Delete',exact:true}).click();
    const dialog=page.locator('.college-delete-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button',{name:'Cancel'})).toBeFocused();
    await dialog.getByRole('button',{name:'Cancel'}).click();
    await expect(dialog).not.toBeVisible();
    await expect(row).toHaveText(original);
  });
});

test.describe('University directory responsive regression',()=>{
  test.skip(!email||!password,'Configure dedicated University test credentials');
  test.beforeEach(async({page})=>{
    await page.setViewportSize({width:1440,height:900});
    await login(page,email,password);
    await expect(page.locator('.shell')).toHaveClass(/university-web/);
  });
  for(const kind of ['STUDENT','STAFF']){
    test(kind.toLowerCase()+' directory search pagination and mobile layout',async({page})=>{
      const label=process.env['ACADEMY_UNIVERSITY_'+kind+'_DIRECTORY_MODULE'];
      test.skip(!label,'Configure an authorized University directory navigation label');
      const nav=page.getByRole('navigation',{name:'Role navigation'});
      await nav.getByRole('button',{name:label,exact:true}).click();
      const workspace=page.locator('.directory-workspace');
      await expect(workspace).toBeVisible();
      await expect(workspace.locator('.directory-search input')).toBeVisible();
      await expect(workspace.locator('.directory-pagination')).toBeVisible();
      await workspace.locator('.directory-search input').fill('no-match-'+Date.now());
      await workspace.locator('.directory-search button').click();
      await expect(workspace.locator('.school-directory-empty')).toBeVisible();
      await expect(workspace.locator('.directory-pagination button').last()).toBeDisabled();
      for(const width of [1440,768,390,360]){
        await page.setViewportSize({width,height:900});
        await expect(workspace).toBeVisible();
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
      }
    });
  }
});

test('University palette follows the institution from sign-in through its modules', async ({ page }) => {
  test.skip(!email || !password, 'Configure dedicated University test credentials');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const card = page.getByRole('button', { name: /University/ });
  await expect(card.getByText('Login')).toHaveCSS('background-color', 'rgb(23, 93, 109)');
  await card.click();
  const signIn = page.getByRole('button', { name: 'Sign in', exact: true });
  await expect(signIn).toHaveCSS('background-color', 'rgb(23, 93, 109)');
  await page.getByLabel('Email address').fill(email);
  await page.locator('#login-password').fill(password);
  await signIn.click();

  const hero = page.locator('.university-dashboard > header');
  await expect(hero).toHaveCSS('border-top-color', 'rgb(100, 181, 196)');
  await expect(hero.getByRole('heading')).toHaveCSS('color', 'rgb(28, 46, 54)');
  await expect(page.locator('.university-web .topbar')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  const sidebar = page.locator('.university-web .sidebar');
  await expect(sidebar).toHaveCSS('background-color', 'rgb(240, 247, 248)');
  await expect(sidebar.locator('.institution')).toHaveCSS('background-color', 'rgb(232, 244, 246)');
  const nav = page.getByRole('navigation', { name: 'Role navigation' });
  await expect(nav.getByRole('button', { name: 'Dashboard', exact: true })).toHaveCSS('background-color', 'rgb(216, 237, 241)');
  const content = page.locator('#main-content');
  for (const name of ['Students', 'Attendance', 'University Communication']) {
    await nav.getByRole('button', { name, exact: true }).click();
    await expect(content).toHaveAttribute('aria-label', name);
    await expect(content).toHaveCSS('background-color', 'rgb(247, 250, 251)');
  }
  await page.locator('.university-theme-toggle').click();
  await expect(content).toHaveCSS('background-color', 'rgb(19, 30, 36)');
  await expect(sidebar).toHaveCSS('background-color', 'rgb(23, 37, 46)');
});
