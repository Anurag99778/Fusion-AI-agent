import { test, expect } from '@playwright/test';

test.setTimeout(300000);

test('Oracle HCM – Create Job Requisition (Redwood SAFE)', async ({ page }) => {

  /* =====================================================
     1. LOGIN
     ===================================================== */
  await page.goto('https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/', {
    waitUntil: 'domcontentloaded'
  });

  await page.getByRole('textbox', { name: /user name/i }).fill('wendy.flynn');
  await page.getByRole('textbox', { name: /password/i }).fill('Welcome@123');
  await page.getByRole('textbox', { name: /password/i }).press('Enter');

  await page.waitForSelector('a:has-text("Home")', { timeout: 180000 });
  console.log('✅ Logged in');

  /* =====================================================
     2. NAVIGATE TO REDWOOD CREATE PAGE
     ===================================================== */
  await page.goto(
    'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/redwood/recruiting-hiring/requisition/create',
    { waitUntil: 'domcontentloaded' }
  );

  await attachScreenshot(page, 'Create Requisition page loaded');
  console.log('✅ Requisition Create page loaded');

  /* =====================================================
     3. WAIT FOR WIZARD TO BE INTERACTIVE
     ===================================================== */
  await page.waitForFunction(() => {
    const inputs = Array.from(document.querySelectorAll('input'));
    return inputs.some(
      i => i.offsetParent !== null && !i.disabled && !i.readOnly
    );
  }, { timeout: 180000 });

  console.log('✅ Wizard is interactive');

  /* =====================================================
     4. CREATE REQUISITION USING → JOB
     ===================================================== */
  await selectRedwoodSelectSingle(
    page,
    'Create Requisition Using',
    'Job',
    'Job'
  );

  /* =====================================================
     5. JOB → ACCOUNT EXECUTIVE
     ===================================================== */
  await selectRedwoodSelectSingle(
    page,
    'Job',
    'Account Executive'
  );

  await attachScreenshot(page, 'Create first page');
  await clickContinue(page);
  await attachScreenshot(page, 'After Continue – Job Selection');

  await page.getByRole('heading', { name: /basic info/i })
    .waitFor({ state: 'visible', timeout: 180000 });

  console.log('✅ Basic Info page loaded');

  await clickContinue(page);
  await attachScreenshot(page, 'After Continue – Basic Info');

  
  /* =====================================================
     6. HIRING MANAGER & RECRUITER
     ===================================================== */
  await selectRedwoodSelectSingle(
    page,
    'Hiring Manager',
    'Wendy Flynn',
    'Recruiter'
  );

  await selectRedwoodSelectSingle(
    page,
    'Recruiter',
    'Conrad Recruiter'
  );

  await clickContinue(page);
  await attachScreenshot(page, 'After Continue – Hiring Manager & Recruiter');

  await page.getByRole('heading', { name: /requisition structure/i })
    .waitFor({ state: 'visible', timeout: 180000 });

  console.log('✅ requisition structure');

  await selectRedwoodSelectSingle(
    page,
    'Recruiting Type',
    'Professional'
  );

  await clickContinue(page);
  await attachScreenshot(page, 'After Continue – Requisition Structure');

  await page.getByRole('button', { name: 'Submit' })
    .waitFor({ state: 'visible', timeout: 180000 });

  await page.getByRole('button', { name: 'Submit' }).click();

  await attachScreenshot(page, 'After Submit – Requisition Created');
  console.log('🎉 Job Requisition created successfully');
});

/* =====================================================
   ================= REDWOOD HELPERS ===================
   ===================================================== */

async function selectRedwoodSelectSingle(page, labelText, value, nextLabelText) {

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
  await filterInput.press('Enter');
  await page.waitForTimeout(300);
  await filterInput.press('Enter');
  await page.waitForTimeout(300);

  if (
    labelText === 'Hiring Manager' ||
    labelText == 'Job' ||
    labelText === 'Recruiter' ||
    labelText === 'Recruiting Type' ||
    labelText === 'External Application Flow' ||
    labelText === 'Candidate Selection Process'
  ) {
    await filterInput.press('Enter');
    await page.waitForTimeout(300);
    await filterInput.press('Enter');
    await page.waitForTimeout(300);
    await filterInput.press('Enter');
    await page.waitForTimeout(300);
  }

  const mainInput = selectSingle.locator('input[id$="|input"]').first();
  await expect(mainInput).toHaveValue(value, { timeout: 180000 });

  if (nextLabelText) {
    const nextLabel = page.locator('oj-label label', { hasText: nextLabelText }).first();
    await nextLabel.waitFor({ state: 'visible', timeout: 180000 });

    const nextSelect = nextLabel.locator('xpath=ancestor::oj-select-single').first();
    const nextInput = nextSelect.locator('input[id$="|input"]').first();
    await expect(nextInput).toBeEnabled({ timeout: 180000 });

    await filterInput.press('Enter');
    await page.waitForTimeout(300);
    await filterInput.press('Enter');
    await page.waitForTimeout(300);
  }
}

/**
 * Redwood-safe Continue button
 */
async function clickContinue(page) {

  const progressBtn = page.locator(
    'oj-c-progress-button[aria-label="Continue"], oj-c-progress-button:has-text("Continue")'
  ).first();

  await progressBtn.waitFor({ state: 'attached', timeout: 180000 });

  await page.evaluate(el => {
    el.dispatchEvent(new CustomEvent('ojAction', { bubbles: true }));
  }, await progressBtn.elementHandle());

  await page.waitForFunction(() => {
    const spinner = document.querySelector('.oj-progress-spinner');
    return !spinner;
  }, { timeout: 180000 });
}

async function attachScreenshot(page, name) {
  const screenshot = await page.screenshot({ fullPage: true });
  await test.info().attach(name, {
    body: screenshot,
    contentType: 'image/png'
  });
}
