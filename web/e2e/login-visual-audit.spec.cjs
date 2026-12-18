const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
const path=require('node:path');
const sizes=[{width:320,height:740},{width:390,height:844},{width:768,height:1024},{width:1440,height:900}];
async function capture(page,info,name){
 const target=info.outputPath('visual',name+'.png');
 await fs.mkdir(path.dirname(target),{recursive:true});
 await page.screenshot({path:target,animations:'disabled',fullPage:true});
}
test('institution selection visual audit',async({page},info)=>{
 await page.goto('/');
 await expect(page.getByRole('heading',{name:/welcome to gaint academy/i})).toBeVisible();
 for(const size of sizes){
  await page.setViewportSize(size);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await capture(page,info,'home-'+size.width);
 }
});
for(const edition of ['school','college','university']){
 test(edition+' login multilingual visual audit',async({page},info)=>{
  test.setTimeout(120000);
  await page.goto('/?institution='+edition);
  await expect(page.locator('#login-password')).toBeVisible();
  for(const size of sizes){
   await page.setViewportSize(size);
   for(const [lang,label] of [['en','English'],['te','తెలుగు'],['hi','हिन्दी']]){
    const button=page.getByRole('button',{name:label,exact:true});
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed','true');
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    await capture(page,info,edition+'-'+size.width+'-'+lang);
   }
  }
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.getByRole('button',{name:'Back to home',exact:true}).click();
  await expect(page.getByRole('heading',{name:/welcome to gaint academy/i})).toBeVisible();
 });
}
