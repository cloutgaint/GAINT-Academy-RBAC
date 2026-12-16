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
