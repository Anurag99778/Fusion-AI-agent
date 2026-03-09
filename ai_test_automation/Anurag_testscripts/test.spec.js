import { test, expect } from '@playwright/test';

test.setTimeout(300000);

test('Add Absence – Oracle Fusion HCM (STABLE)', async ({ page }) => {

  // --------------------------------------------------
  // 1. Open Launchpad & Login
  // --------------------------------------------------
  await page.goto(
    'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/'
  );

  await page.waitForSelector(
    '#idcs-signin-basic-signin-form-username',
    { state: 'visible', timeout: 90000 }
  );

  await page.fill('#idcs-signin-basic-signin-form-username', 'adam.richardson');
  await page.fill('input[type="password"]', 'Welcome@123');
  await page.getByRole('button', { name: 'Sign In' }).click();

  // --------------------------------------------------
  // 2. Wait for Home & Click Home (CRITICAL)
  // --------------------------------------------------
  await page.waitForSelector('a:has-text("Home")', { timeout: 120000 });
  await page.getByRole('link', { name: 'Home', exact: true }).click();

  // --------------------------------------------------
  // 3. Navigate: Me → Time and Absences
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
  // 5. Continue Without Journey (Redwood-safe)
  // --------------------------------------------------
  const continueBtn = page.getByRole('button', {
    name: /Continue Without Journey/i
  });

  await continueBtn.waitFor({ state: 'visible', timeout: 60000 });
  await expect(continueBtn).toBeEnabled();
  await continueBtn.scrollIntoViewIfNeeded();
  await continueBtn.click();

  // --------------------------------------------------
// 6. Select Absence Type = Vacation (Fusion LOV-safe)
// --------------------------------------------------

const absenceTypeCombo = page.getByRole('combobox', {
  name: /absence type/i
});

await absenceTypeCombo.waitFor({ state: 'visible', timeout: 120000 });
await absenceTypeCombo.scrollIntoViewIfNeeded();
await absenceTypeCombo.click();

// 🔑 MUST TYPE to trigger LOV backend call
await absenceTypeCombo.fill('Vacation');

// Wait for Fusion to fetch LOV results
await page.waitForTimeout(2000);

// Now the option EXISTS
const vacationOption = page.getByText('PRGUS Vacation Leave', {
  exact: true
});

await vacationOption.waitFor({ state: 'visible', timeout: 60000 });
await vacationOption.click();


  // --------------------------------------------------
  // 7. Set Start Date
  // --------------------------------------------------
  const startDate = page.locator('#absence-start-date input');
  await startDate.waitFor({ state: 'visible', timeout: 120000 });
  await startDate.click();
  await startDate.fill('09/02/2025');
  await startDate.press('Enter');

  // --------------------------------------------------
  // 8. Submit Absence
  // --------------------------------------------------
  const submitBtn = page.getByRole('button', { name: 'Submit' });

  await submitBtn.waitFor({ state: 'attached', timeout: 120000 });
  await expect(submitBtn).toBeEnabled();
  await submitBtn.scrollIntoViewIfNeeded();

  // Robust submit fallback: try normal click, force click, JS click and synthetic events
  async function robustRoleClick(locator) {
    try {
      await locator.click({ timeout: 5000 });
      return;
    } catch (e) {
      console.log('Playwright click failed, trying force click', e.message);
    }
    try {
      await locator.click({ force: true });
      return;
    } catch (e) {
      console.log('Force click failed, trying JS fallback');
    }
    try {
      await page.evaluate((name) => {
        const el = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === name);
        if (el) el.click();
      }, 'Submit');
      return;
    } catch (e) {
      console.log('JS click fallback failed');
    }
    // Synthetic events
    await page.evaluate(() => {
      const el = Array.from(document.querySelectorAll('button')).find(b => b.innerText.trim() === 'Submit');
      if (!el) throw new Error('Submit button not found for synthetic events');
      ['pointerdown','pointerup','click'].forEach(type => el.dispatchEvent(new Event(type, { bubbles: true })));
    });
  }

  await robustRoleClick(submitBtn);

// Wait for Fusion confirmation
const confirmation = page
  .getByText(/Absence submitted|Absence saved|Your absence was submitted/i)
  .or(page.getByRole('heading', { name: /Absences/i }));

await expect(confirmation).toBeVisible({ timeout: 120000 });
console.log(' TEST PASSED: Absence submitted successfully');

});
