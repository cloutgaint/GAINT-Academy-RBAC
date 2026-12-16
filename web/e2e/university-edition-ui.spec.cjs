const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;
const email=process.env.ACADEMY_UNIVERSITY_TEST_EMAIL;
const password=process.env.ACADEMY_UNIVERSITY_TEST_PASSWORD;
async function login(page,email,password){
  await page.goto('/');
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
