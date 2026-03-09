import { test, expect } from '@playwright/test';

test.setTimeout(300000);

test('Reports & Analytics – Export Report (Oracle HCM Fusion POC)', async ({ page }) => {

  // --------------------------------------------------
  // 1. Login (IDCS)
  // --------------------------------------------------
  await page.goto(
    'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/'
  );

  await page.getByRole('textbox', { name: /user name/i })
    .waitFor({ state: 'visible', timeout: 120000 });

  await page.getByRole('textbox', { name: /user name/i }).fill('wendy.flynn');
  await page.getByRole('textbox', { name: /password/i }).fill('Welcome@123');
  await page.getByRole('textbox', { name: /password/i }).press('Enter');

  // --------------------------------------------------
  // 2. Wait for Home (ADF / Redwood safe)
  // --------------------------------------------------
  await page.waitForSelector('a:has-text("Home")', { timeout: 180000 });
  await page.getByRole('link', { name: 'Home', exact: true }).click();

  // --------------------------------------------------
  // 3. Navigate → Tools → Reports and Analytics
  // --------------------------------------------------
  await page.waitForSelector('a:has-text("Tools")', { timeout: 120000 });
  await page.getByRole('link', { name: 'Tools' }).click();

  await page.waitForSelector('a:has-text("Reports and Analytics")', {
    timeout: 120000
  });
  await page.getByRole('link', { name: 'Reports and Analytics' }).click();

  // --------------------------------------------------
  // 4. Open BI Catalog (Popup Window)
  // --------------------------------------------------
  const popupPromise = page.waitForEvent('popup');

  await page.getByRole('button', { name: /browse catalog/i })
    .waitFor({ state: 'visible', timeout: 120000 });

  await page.getByRole('button', { name: /browse catalog/i }).click();

  const biPage = await popupPromise;

  await biPage.waitForLoadState('domcontentloaded');
  await biPage.waitForTimeout(3000); // BI pages are slow by nature

  // --------------------------------------------------
  // 5. Open a Report (Read-only validation)
  // --------------------------------------------------
  const reportLink = biPage.getByTitle(/employee goal status overview/i);

  await reportLink.waitFor({ state: 'visible', timeout: 120000 });
  await reportLink.click();

  // --------------------------------------------------
  // 6. Export → Data → Excel
  // --------------------------------------------------
  await biPage.getByText('Export')
    .waitFor({ state: 'visible', timeout: 60000 });
  await biPage.getByText('Export').click();

  await biPage.getByText('Data', { exact: true })
    .waitFor({ state: 'visible', timeout: 60000 });
  await biPage.getByText('Data', { exact: true }).click();

  const downloadPromise = biPage.waitForEvent('download');

  await biPage.locator('#menuoptionCell_Excel')
    .waitFor({ state: 'visible', timeout: 60000 });
  await biPage.locator('#menuoptionCell_Excel').click();

  const download = await downloadPromise;

  // --------------------------------------------------
  // 7. Save the Report Locally
  // --------------------------------------------------
  const fileName = await download.suggestedFilename();
  const filePath = `./downloads/${fileName}`;

  await download.saveAs(filePath);

  console.log(`📁 Report downloaded successfully: ${filePath}`);

  // --------------------------------------------------
  // 8. Final Validation
  // --------------------------------------------------
  expect(fileName).toMatch(/\.xls|\.xlsx/i);

  await biPage.getByRole('link', { name: 'OK' }).click();

  console.log('✅ TEST PASSED: Report exported and saved successfully');
});