import { test, expect } from '@playwright/test';

test.setTimeout(300000);

test('Global HR – Create Grade (Oracle HCM Fusion)', async ({ page }) => {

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
  await page.getByRole('button', { name: /sign in/i }).click();

  // --------------------------------------------------
  // 2. Home (ADF safe)
  // --------------------------------------------------
  await page.waitForSelector('a:has-text("Home")', { timeout: 180000 });
  await page.getByRole('link', { name: 'Home', exact: true }).click();

  // --------------------------------------------------
  // 3. Navigate → My Client Groups
  // --------------------------------------------------
  await page.waitForSelector('a:has-text("My Client Groups")', {
    timeout: 120000
  });
  await page.getByRole('link', { name: 'My Client Groups' }).click();

  // --------------------------------------------------
  // 4. Show More → Manage Grades
  // --------------------------------------------------
  await page.getByRole('link', { name: /show more quick actions/i })
    .waitFor({ state: 'visible', timeout: 60000 });

  await page.getByRole('link', { name: /show more quick actions/i }).click();

  await page.getByRole('link', { name: 'Manage Grades' })
    .first()
    .waitFor({ state: 'visible', timeout: 120000 });

  await page.getByRole('link', { name: 'Manage Grades' }).first().click();

 // --------------------------------------------------
// 5. Create Grade (opens wizard directly)
// --------------------------------------------------
const createBtn = page.getByRole('button', { name: 'Create' });
await createBtn.waitFor({ state: 'visible', timeout: 120000 });
await createBtn.click();

// --------------------------------------------------
// 6. Enter Grade Details (CODEGEN-CORRECT)
// --------------------------------------------------

// Ensure Create Grade page
await page.getByRole('heading', {
  name: 'Create Grade: Grade Details'
}).waitFor({ state: 'visible', timeout: 180000 });

// Generate unique values
const gradeName = `AUTO_GRADE_${Date.now()}`;
const gradeCode = `AUTO_CODE_${Date.now()}`;

// ---- NAME ----
const nameField = page.locator('input[aria-label="Name"]');
await nameField.waitFor({ state: 'visible', timeout: 120000 });
await nameField.click();
await page.keyboard.type(gradeName, { delay: 100 });
await page.keyboard.press('Tab');

// ---- CODE ----
const codeField = page.locator('input[aria-label="Code"]');
await codeField.waitFor({ state: 'visible', timeout: 120000 });
await codeField.click();
await page.keyboard.type(gradeCode, { delay: 100 });
await page.keyboard.press('Tab');

// Allow ADF to process
await page.waitForTimeout(2000);
  // --------------------------------------------------
  // 7. Navigate Wizard (Next → Next → Next)
  // --------------------------------------------------
  for (let i = 0; i < 3; i++) {
    const nextBtn = page.getByRole('button', { name: 'Next' });
    await nextBtn.waitFor({ state: 'visible', timeout: 120000 });
    await nextBtn.click();
    await page.waitForTimeout(1500); // ADF transition wait
  }

  // --------------------------------------------------
  // 8. Submit Grade
  // --------------------------------------------------
  const submitBtn = page.getByRole('button', { name: 'Submit' });
  await submitBtn.waitFor({ state: 'visible', timeout: 120000 });
  await submitBtn.click();

  // --------------------------------------------------
  // 9. Confirmation Dialogs
  // --------------------------------------------------
  const yesBtn = page.getByRole('button', { name: 'Yes' });
  await yesBtn.waitFor({ state: 'visible', timeout: 60000 });
  await yesBtn.click();

  const okBtn = page.getByRole('button', { name: 'OK' });
  await okBtn.waitFor({ state: 'visible', timeout: 60000 });
  await okBtn.click();

  // --------------------------------------------------
  // 10. Final Validation
  // --------------------------------------------------
  const errorMessage = page.getByText(/error|failed|invalid|required/i);
  await expect(errorMessage).toHaveCount(0);

  console.log(`✅ TEST PASSED: Grade created successfully → ${gradeName}`);
});