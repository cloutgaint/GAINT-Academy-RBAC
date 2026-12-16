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
  });
}
