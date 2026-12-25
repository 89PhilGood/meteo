// Exercise settings through the same visible category/disclosure navigation as people.
async function settingsControl(page,selector){
 const control=page.locator(selector),target=await control.evaluate(e=>({pane:e.closest('[data-settings-pane]')?.dataset.settingsPane,disclosures:['gsAppearanceAdvancedContent','gsScreenModesAdvanced','gsFuelNetworksContent','gsFuelStationsContent'].filter(id=>e.closest('#'+id))}));
 if(target.pane){const pane=page.locator('#settingsPane-'+target.pane);if(!await pane.isVisible()){
  const mobile=page.locator('#gsSettingsCategory');if(await mobile.isVisible())await mobile.selectOption(target.pane);else await page.locator('[data-settings-category="'+target.pane+'"]').click();
 }}
 for(const id of target.disclosures){const content=page.locator('#'+id);if(!await content.isVisible())await page.locator('[aria-controls="'+id+'"]').click();}
 await control.waitFor({state:'visible'});return control;
}
module.exports={settingsControl};
