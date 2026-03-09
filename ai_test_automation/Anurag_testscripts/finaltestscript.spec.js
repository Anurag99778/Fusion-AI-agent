import { test, expect } from '@playwright/test';

test.setTimeout(300000);

test('Oracle HCM – Create Job Requisition (Redwood SAFE)', async ({ page }) => {

  /* =====================================================
     1. LOGIN
     ===================================================== */
  await test.step('Login to Oracle HCM', async () => {
    await page.goto('https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/', {
      waitUntil: 'domcontentloaded'
    });

    await page.getByRole('textbox', { name: /user name/i }).fill('wendy.flynn');
    await page.getByRole('textbox', { name: /password/i }).fill('Welcome@123');
    await page.getByRole('textbox', { name: /password/i }).press('Enter');

    await page.waitForSelector('a:has-text("Home")', { timeout: 180000 });

    await attachScreenshot(page, 'Logged in – Home page');
  });

  /* =====================================================
     2. NAVIGATE TO CREATE REQUISITION
     ===================================================== */
  await test.step('Open Redwood Create Requisition page', async () => {
    await page.goto(
      'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/redwood/recruiting-hiring/requisition/create',
      { waitUntil: 'domcontentloaded' }
    );

    await attachScreenshot(page, 'Create Requisition page loaded');
  });

  /* =====================================================
     3. WIZARD INTERACTIVE
     ===================================================== */
  await test.step('Wait for Redwood wizard to be interactive', async () => {
    await page.waitForFunction(() => {
      const inputs = Array.from(document.querySelectorAll('input'));
      return inputs.some(i => i.offsetParent !== null && !i.disabled);
    }, { timeout: 180000 });

    await attachScreenshot(page, 'Wizard interactive');
  });

  /* =====================================================
     4. CREATE USING JOB
     ===================================================== */
  await test.step('Select Create Requisition Using = Job', async () => {
    await selectRedwoodSelectSingle(page, 'Create Requisition Using', 'Job', 'Job');
    await attachScreenshot(page, 'Create Requisition Using - Job');
  });

  /* =====================================================
     5. JOB SELECTION
     ===================================================== */
  await test.step('Select Job = Account Executive', async () => {
    await selectRedwoodSelectSingle(page, 'Job', 'Account Executive');
    await attachScreenshot(page, 'Job selected - Account Executive');
  });

  await test.step('Continue from Job page', async () => {
    await attachScreenshot(page, 'Before Continue - Job selection');
    await clickContinue(page);
  });

  /* =====================================================
     BASIC INFO
     ===================================================== */
  await test.step('Basic Info page', async () => {
    await page.getByRole('heading', { name: /basic info/i })
      .waitFor({ state: 'visible', timeout: 180000 });

    await attachScreenshot(page, 'Basic Info page');
  });

  await test.step('Continue from Basic Info', async () => {
    await attachScreenshot(page, 'Before Continue - Basic Info');
    await clickContinue(page);
  });

  await test.step('Continue auto section', async () => {
    await attachScreenshot(page, 'Before Continue - Auto section');
    await clickContinue(page);
  });

  /* =====================================================
     HIRING TEAM
     ===================================================== */
  await test.step('Select Hiring Manager', async () => {
    await selectRedwoodSelectSingle(page, 'Hiring Manager', 'Wendy Flynn', 'Recruiter');
    await attachScreenshot(page, 'Hiring Manager selected');
  });

  await test.step('Select Recruiter', async () => {
    await selectRedwoodSelectSingle(page, 'Recruiter', 'Conrad Recruiter');
    await attachScreenshot(page, 'Recruiter selected');
  });

  await test.step('Continue from Hiring Team', async () => {
    await attachScreenshot(page, 'Before Continue - Hiring Team');
    await clickContinue(page);
  });

  /* =====================================================
     REQUISITION STRUCTURE
     ===================================================== */
  await test.step('Requisition Structure page', async () => {
    await page.getByRole('heading', { name: /requisition structure/i })
      .waitFor({ state: 'visible', timeout: 180000 });

    await attachScreenshot(page, 'Requisition Structure page');
  });

  await test.step('Select Recruiting Type', async () => {
    await selectRedwoodSelectSingle(page, 'Recruiting Type', 'Professional');
    await attachScreenshot(page, 'Recruiting Type - Professional');
  });

  await test.step('Continue from Requisition Structure', async () => {
    await attachScreenshot(page, 'Before Continue - Requisition Structure');
    await clickContinue(page);
  });

  /* =====================================================
     SUBMIT
     ===================================================== */
  await test.step('Submit Job Requisition', async () => {
    await page.getByRole('button', { name: 'Submit' })
      .waitFor({ state: 'visible', timeout: 180000 });

    await attachScreenshot(page, 'Before Submit');

    await page.getByRole('button', { name: 'Submit' }).click();

    await page.waitForTimeout(3000);
    await attachScreenshot(page, 'After Submit - Success');
  });

});

/* =====================================================
   ATTACH SCREENSHOT TO REPORT
   ===================================================== */
async function attachScreenshot(page, name) {
  const screenshot = await page.screenshot({ fullPage: true });
  await test.info().attach(name, {
    body: screenshot,
    contentType: 'image/png'
  });
}

/* =====================================================
   REDWOOD HELPERS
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

  const mainInput = selectSingle.locator('input[id$="|input"]').first();
  await expect(mainInput).toHaveValue(value, { timeout: 180000 });
}

/**
 * Redwood-safe Continue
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
