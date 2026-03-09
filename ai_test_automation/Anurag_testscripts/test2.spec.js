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

  /* =====================================================
     2. NAVIGATE TO CREATE PAGE
     ===================================================== */
  await page.goto(
    'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/redwood/recruiting-hiring/requisition/create',
    { waitUntil: 'domcontentloaded' }
  );

  /* =====================================================
     3. WIZARD READY
     ===================================================== */
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('input'))
      .some(i => i.offsetParent !== null && !i.disabled)
  );

  /* =====================================================
     4. CREATE USING JOB
     ===================================================== */
  await selectRedwoodSelectSingle(page, 'Create Requisition Using', 'Job', 'Job');
  await selectRedwoodSelectSingle(page, 'Job', 'Account Executive');

  await clickContinue(page);

  /* =====================================================
     BASIC INFO
     ===================================================== */
  await page.getByRole('heading', { name: /basic info/i }).waitFor();
  await clickContinue(page);

  /* =====================================================
     HIRING MANAGER & RECRUITER (FIXED)
     ===================================================== */
  await selectRedwoodSelectSingle(page, 'Hiring Manager', 'Wendy Flynn', 'Recruiter');
  await selectRedwoodSelectSingle(page, 'Recruiter', 'Conrad Recruiter');

  await clickContinue(page);

  /* =====================================================
     REQUISITION STRUCTURE
     ===================================================== */
  await page.getByRole('heading', { name: /requisition structure/i }).waitFor();
  await selectRedwoodSelectSingle(page, 'Recruiting Type', 'Professional');
  await clickContinue(page);

  /* =====================================================
     DETAILS (FIXED CONTINUE)
     ===================================================== */
  await page.getByRole('heading', { name: /details/i }).waitFor();
  await waitForRedwoodPageFullyRendered(page);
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
    await page.getByRole('heading', { name: step }).waitFor();
    await waitForRedwoodPageFullyRendered(page);
    await clickContinue(page);
  }

  /* =====================================================
     CONFIGURATION
     ===================================================== */
  await page.getByRole('heading', { name: /configuration/i }).waitFor();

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

  await waitForRedwoodPageFullyRendered(page);
  await clickContinue(page);

  /* =====================================================
     SUBMIT
     ===================================================== */
  await page.getByRole('heading', { name: /interview questionnaires/i }).waitFor();
  await waitForRedwoodPageFullyRendered(page);

  await page.getByRole('button', { name: 'Submit' }).click();
});

/* =====================================================
   REDWOOD HELPERS
   ===================================================== */

async function selectRedwoodSelectSingle(page, labelText, value, nextLabelText) {

  const label = page.locator('oj-label label', { hasText: labelText }).first();
  const select = label.locator('xpath=ancestor::oj-select-single').first();
  const arrow = select.locator('.oj-searchselect-arrow');

  await arrow.click();

  const filter = select.locator('oj-input-text input');
  await filter.fill(value);

  // 🔥 FORCE COMMIT FOR HIRING MANAGER
  const enterCount = labelText === 'Hiring Manager' ? 6 : 3;

  for (let i = 0; i < enterCount; i++) {
    await filter.press('Enter');
    await page.waitForTimeout(250);
  }

  const mainInput = select.locator('input[id$="|input"]');
  await expect(mainInput).toHaveValue(value);

  // Ensure dependent field activates
  if (nextLabelText) {
    const next = page.locator('oj-label label', { hasText: nextLabelText });
    await next.waitFor({ state: 'visible' });
  }
}

/**
 * 🔒 CONTINUE BUTTON – GUARANTEED CLICK
 */
async function clickContinue(page) {

  const btn = page.locator(
    'oj-c-progress-button:has-text("Continue")'
  ).first();

  await btn.waitFor({ state: 'visible' });

  await page.evaluate(el => el.scrollIntoView({ block: 'center' }), await btn.elementHandle());

  await page.evaluate(el => {
    el.dispatchEvent(new CustomEvent('ojAction', { bubbles: true }));
    el.click(); // native fallback
  }, await btn.elementHandle());

  await waitForRedwoodPageFullyRendered(page);
}

/**
 * 🔒 REDWOOD FULL RENDER
 */
async function waitForRedwoodPageFullyRendered(page) {

  await page.waitForFunction(() =>
    !document.querySelector('.oj-progress-spinner') &&
    !document.querySelector('[aria-busy="true"]')
  );

  await page.evaluate(async () => {
    // @ts-ignore
    const bc = window.oj?.Context?.getPageContext()?.getBusyContext();
    if (bc) await bc.whenReady();
  });

  await page.waitForTimeout(800);
}
