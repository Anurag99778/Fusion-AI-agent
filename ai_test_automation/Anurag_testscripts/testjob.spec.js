import { test, expect } from '@playwright/test';

test.setTimeout(300000);

test('Oracle HCM – Create Job Requisition (Redwood SAFE)', async ({ page }) => {

  /* ================= LOGIN ================= */
  await page.goto(
    'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/',
    { waitUntil: 'domcontentloaded' }
  );

  await page.getByRole('textbox', { name: /user name/i }).fill('wendy.flynn');
  await page.getByRole('textbox', { name: /password/i }).fill('Welcome@123');
  await page.getByRole('textbox', { name: /password/i }).press('Enter');

  await page.waitForSelector('a:has-text("Home")', { timeout: 180000 });
  console.log('✅ Logged in');

  /* ================= NAVIGATION ================= */
  await page.goto(
    'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/redwood/recruiting-hiring/requisition/create',
    { waitUntil: 'domcontentloaded' }
  );

  console.log('✅ Requisition Create page loaded');

  /* ================= WAIT FOR WIZARD ================= */
  await page.waitForFunction(() => {
    const inputs = Array.from(document.querySelectorAll('input'));
    return inputs.some(i => i.offsetParent !== null && !i.disabled);
  }, { timeout: 180000 });

  console.log('✅ Wizard is interactive');

  /* ================= STEP 1 ================= */
  await selectRedwoodSelectSingle(page, 'Create Requisition Using', 'Job');
  await selectRedwoodSelectSingle(page, 'Job', 'Account Executive');

  await clickContinue(page);

  await page.getByRole('heading', { name: /basic info/i })
    .waitFor({ state: 'visible', timeout: 180000 });

  console.log('✅ Basic Info page loaded');

  /* ================= STEP 2 ================= */
  await selectRedwoodSelectSingle(
    page,
    'Hiring Manager',
    'Wendy Flynn'
  );

  await selectRedwoodSelectSingle(
    page,
    'Recruiter',
    'Conrad Recruiter'
  );

  await clickContinue(page);

  /* ================= STEP 3 ================= */
  await selectRedwoodSelectSingle(page, 'Worker Type', 'Professional');
  await clickContinue(page);

  /* ================= SKIP STEPS ================= */
  for (let i = 0; i < 7; i++) {
    await clickContinue(page);
  }

  /* ================= SUBMIT ================= */
  await page.getByRole('button', { name: 'Submit' })
    .waitFor({ state: 'visible', timeout: 180000 });

  await page.getByRole('button', { name: 'Submit' }).click();

  console.log('🎉 Job Requisition created successfully');
});

/* =====================================================
   ================= REDWOOD HELPERS ===================
   ===================================================== */

async function selectRedwoodSelectSingle(page, labelText, value) {

  const label = page.locator('oj-label label', { hasText: labelText }).first();
  await label.waitFor({ state: 'visible', timeout: 180000 });

  const selectSingle = label.locator('xpath=ancestor::oj-select-single').first();
  await selectSingle.waitFor({ state: 'attached', timeout: 180000 });

  const arrow = selectSingle.locator('.oj-searchselect-arrow').first();
  await arrow.waitFor({ state: 'visible', timeout: 180000 });

  await page.evaluate(el => {
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }, await arrow.elementHandle());

  const filterInput = selectSingle.locator(
    'oj-input-text.oj-searchselect-filter input'
  ).first();

  await filterInput.waitFor({ state: 'visible', timeout: 180000 });

  await filterInput.fill(value);
  await filterInput.press('Enter');
  await page.waitForTimeout(300);

  // 🔑 EXTRA ENTER ONLY FOR HIRING MANAGER & RECRUITER
  if (labelText === 'Hiring Manager' || labelText === 'Recruiter') {
    await filterInput.press('Enter');
    await page.waitForTimeout(300);
  }

  const mainInput = selectSingle.locator('input[id$="|input"]').first();
  await expect(mainInput).toHaveValue(value, { timeout: 180000 });
}

async function clickContinue(page) {
  const progressBtn = page.locator(
    'oj-c-progress-button[aria-label="Continue"], oj-c-progress-button:has-text("Continue")'
  ).first();

  await progressBtn.waitFor({ state: 'attached', timeout: 180000 });

  await page.evaluate(el => {
    el.dispatchEvent(new CustomEvent('ojAction', { bubbles: true }));
  }, await progressBtn.elementHandle());

  await page.waitForFunction(() => {
    return !document.querySelector('.oj-progress-spinner');
  }, { timeout: 180000 });
}
