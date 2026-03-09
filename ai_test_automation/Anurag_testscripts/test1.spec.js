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
     2. NAVIGATE TO CREATE PAGE
     ===================================================== */
  await page.goto(
    'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/redwood/recruiting-hiring/requisition/create',
    { waitUntil: 'domcontentloaded' }
  );

  console.log('✅ Create page loaded');

  /* =====================================================
     3. WAIT FOR WIZARD
     ===================================================== */
  await page.waitForFunction(() => {
    return Array.from(document.querySelectorAll('input'))
      .some(i => i.offsetParent !== null && !i.disabled);
  }, { timeout: 180000 });

  /* =====================================================
     4. CREATE REQUISITION USING → JOB
     ===================================================== */
  await selectRedwoodSelectSingle(page, 'Create Requisition Using', 'Job', 'Job');

  /* =====================================================
     5. JOB → ACCOUNT EXECUTIVE
     ===================================================== */
  await selectRedwoodSelectSingle(page, 'Job', 'Account Executive');
  await clickContinue(page);

  await page.getByRole('heading', { name: /basic info/i })
    .waitFor({ state: 'visible', timeout: 180000 });

  await clickContinue(page);
  await clickContinue(page);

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

  /* =====================================================
     7. REQUISITION STRUCTURE
     ===================================================== */
  await page.getByRole('heading', { name: /requisition structure/i })
    .waitFor({ state: 'visible', timeout: 180000 });

  await selectRedwoodSelectSingle(page, 'Recruiting Type', 'Professional');
  await clickContinue(page);

  /* =====================================================
     8. DETAILS (WAIT FULL RENDER BEFORE CONTINUE)
     ===================================================== */
  await page.getByRole('heading', { name: /details/i })
    .waitFor({ state: 'visible', timeout: 180000 });

  console.log('⏳ Waiting for Details page to fully render');

  // 🔒 Wait until ALL spinners are gone
  await page.waitForFunction(() => {
    return !document.querySelector('.oj-progress-spinner') &&
           !document.querySelector('[aria-busy="true"]');
  }, { timeout: 180000 });

  // 🧍 Human-like stabilization wait
  await page.waitForTimeout(1500);

  await clickContinue(page);

  /* =====================================================
     REMAINING STEPS
     ===================================================== */
  const steps = [
    /work requirements/i,
    /posting description/i,
    /skills/i,
    /offer info/i,
    /estimated time to hire/i,
    /attachments/i
  ];

  for (const step of steps) {
    await page.getByRole('heading', { name: step })
      .waitFor({ state: 'visible', timeout: 180000 });

    await page.waitForFunction(() => {
      return !document.querySelector('.oj-progress-spinner') &&
             !document.querySelector('[aria-busy="true"]');
    }, { timeout: 180000 });

    await page.waitForTimeout(800);
    await clickContinue(page);
  }

  /* =====================================================
     CONFIGURATION
     ===================================================== */
  await page.getByRole('heading', { name: /configuration/i })
    .waitFor({ state: 'visible', timeout: 180000 });

  await selectRedwoodSelectSingle(
    page,
    'Candidate Selection Process',
    'Default Candidate Selection Process - CSP-DEFAULT',
    'External Application Flow'
  );

  await selectRedwoodSelectSingle(
    page,
    'External Application Flow',
    'External Apply Flow - ORA_GLOBAL_EXTERNAL'
  );

  await clickContinue(page);

  /* =====================================================
     SUBMIT
     ===================================================== */
  await page.getByRole('heading', { name: /interview questionnaires/i })
    .waitFor({ state: 'visible', timeout: 180000 });

  await page.getByRole('button', { name: 'Submit' }).click();

  console.log('🎉 Job Requisition created successfully');
});

/* =====================================================
   HELPERS
   ===================================================== */

async function selectRedwoodSelectSingle(page, labelText, value, nextLabelText) {

  const label = page.locator('oj-label label', { hasText: labelText }).first();
  await label.waitFor({ state: 'visible', timeout: 180000 });

  const selectSingle = label.locator('xpath=ancestor::oj-select-single').first();
  const arrow = selectSingle.locator('.oj-searchselect-arrow').first();
  await arrow.click();

  const filterInput = selectSingle.locator(
    'oj-input-text.oj-searchselect-filter input'
  ).first();

  await filterInput.fill(value);

  // ⌨ Base selection
  await filterInput.press('Enter');
  await page.waitForTimeout(300);
  await filterInput.press('Enter');
  await page.waitForTimeout(300);

  // 🔥 EXTRA ENTERS ONLY FOR HIRING MANAGER
  if (labelText === 'Hiring Manager') {
    await filterInput.press('Enter');
    await page.waitForTimeout(300);
  }

  const mainInput = selectSingle.locator('input[id$="|input"]').first();
  await expect(mainInput).toHaveValue(value, { timeout: 180000 });

  if (nextLabelText) {
    const nextLabel = page.locator('oj-label label', { hasText: nextLabelText }).first();
    const nextInput = nextLabel
      .locator('xpath=ancestor::oj-select-single')
      .locator('input[id$="|input"]').first();

    await expect(nextInput).toBeEnabled({ timeout: 180000 });
  }
}

async function clickContinue(page) {
  const btn = page.locator(
    'oj-c-progress-button[aria-label="Continue"], oj-c-progress-button:has-text("Continue")'
  ).first();

  await btn.waitFor({ state: 'attached', timeout: 180000 });

  await page.evaluate(el => {
    el.dispatchEvent(new CustomEvent('ojAction', { bubbles: true }));
  }, await btn.elementHandle());

  await page.waitForFunction(() => {
    return !document.querySelector('.oj-progress-spinner');
  }, { timeout: 180000 });
}
