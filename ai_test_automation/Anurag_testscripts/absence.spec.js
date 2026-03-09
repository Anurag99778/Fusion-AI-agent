import { test, expect } from '@playwright/test';

test.setTimeout(300000);

test('Add Absence – Oracle Fusion HCM (STABLE)', async ({ page }) => {

  // --------------------------------------------------
  // 1. Login
  // --------------------------------------------------
  await page.goto('https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/');

  await page.waitForSelector('#idcs-signin-basic-signin-form-username', {
    state: 'visible',
    timeout: 90000
  });

  await page.fill('#idcs-signin-basic-signin-form-username', 'adam.richardson');
  await page.fill('input[type="password"]', 'Welcome@123');
  await page.getByRole('button', { name: 'Sign In' }).click();

  // --------------------------------------------------
  // 2. Home
  // --------------------------------------------------
  await page.waitForSelector('a:has-text("Home")', { timeout: 120000 });
  await page.getByRole('link', { name: 'Home', exact: true }).click();

  // --------------------------------------------------
  // 3. Me → Time and Absences
  // --------------------------------------------------
  await page.waitForSelector('a:has-text("Me")', { timeout: 120000 });
  await page.getByRole('link', { name: 'Me', exact: true }).click();

  await page.waitForSelector('a:has-text("Time and Absences")', { timeout: 90000 });
  await page.getByRole('link', { name: 'Time and Absences' }).click();

  // --------------------------------------------------
  // 4. Add Absence
  // --------------------------------------------------
  await page.waitForSelector('a:has-text("Add Absence")', { timeout: 90000 });
  await page.getByRole('link', { name: /Add Absence/i }).click();

  // --------------------------------------------------
  // 5. Continue Without Journey
  // --------------------------------------------------
  const continueBtn = page.getByRole('button', {
    name: /Continue Without Journey/i
  });

  await continueBtn.waitFor({ state: 'visible', timeout: 60000 });
  await continueBtn.click();

  // Allow Redwood to stabilize
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // --------------------------------------------------
  // 6. Absence Type (Fusion LOV)
  // --------------------------------------------------
  const absenceTypeCombo = page.getByRole('combobox', {
    name: /absence type/i
  });

  await absenceTypeCombo.waitFor({ state: 'visible', timeout: 120000 });
  await absenceTypeCombo.click();
  await absenceTypeCombo.fill('Vacation');

  await page.waitForTimeout(2000);

  await page.getByText('PRGUS Vacation Leave', { exact: true })
    .waitFor({ state: 'visible', timeout: 60000 });

  await page.getByText('PRGUS Vacation Leave', { exact: true }).click();

  // --------------------------------------------------
  // 7. Start Date
  // --------------------------------------------------
  const startDate = page.locator('#absence-start-date input');
  await startDate.waitFor({ state: 'visible', timeout: 120000 });
  await startDate.fill('');
  await startDate.type('09/02/2025', { delay: 100 });
  await startDate.press('Enter');

  // --------------------------------------------------
  // 8. End Date (MANDATORY)
  // --------------------------------------------------
  const endDate = page.locator('#absence-end-date input');
  await endDate.waitFor({ state: 'visible', timeout: 120000 });
  await endDate.fill('');
  await endDate.type('09/02/2025', { delay: 100 });
  await endDate.press('Enter');

  // --------------------------------------------------
  // 9. Submit (Fusion-safe)
  // --------------------------------------------------
  const submitBtn = page.getByRole('button', { name: 'Submit' });
  await submitBtn.waitFor({ state: 'visible', timeout: 120000 });

  await Promise.all([
    page.waitForResponse(resp =>
      resp.url().toLowerCase().includes('absence') &&
      resp.status() === 200
    ),
    submitBtn.click()
  ]);

  // --------------------------------------------------
  // 10. Final Confirmation (Navigation-based)
  // --------------------------------------------------
  await page.waitForURL(/time-and-absences|absences/i, {
    timeout: 120000
  });

  console.log('✅ TEST PASSED: Absence submitted successfully');
});
