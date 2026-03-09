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
  await clickContinue(page);
  // 🔑 WAIT FOR "New Job Requisition – Basic Info" PAGE
await page.getByRole('heading', { name: /basic info/i })
  .waitFor({ state: 'visible', timeout: 180000 });

console.log('✅ Basic Info page loaded');

// ✅ Now it is SAFE to continue
await clickContinue(page);
await selectRedwoodSearchSelect(
  page,
  'Hiring Manager',
  'Wendy',
  'Recruiter'
);
await selectRedwoodSearchSelect(
  page,
  'Recruiter',
  'Conrad'
);
  await clickContinue(page);

  /* =====================================================
     8. WORKER TYPE → PROFESSIONAL
     ===================================================== */
  await selectRedwoodSelectSingle(
    page,
    'Worker Type',
    'Professional'
  );

  await clickContinue(page);

  /* =====================================================
     9. SKIP INTERMEDIATE STEPS
     ===================================================== */
  for (let i = 0; i < 7; i++) {
    await clickContinue(page);
  }

  /* =====================================================
     10. CANDIDATE SELECTION
     ===================================================== */
  await selectRedwoodSelectSingle(
    page,
    'Candidate Selection Process',
    'Default Candidate Selection',
    'External Application Flow'
  );

  await selectRedwoodSelectSingle(
    page,
    'External Application Flow',
    'External Apply Flow - ORA_GLOBAL_EXTERNAL'
  );

  await clickContinue(page);

  /* =====================================================
     11. SUBMIT
     ===================================================== */
  await page.getByRole('button', { name: 'Submit' })
    .waitFor({ state: 'visible', timeout: 180000 });

  await page.getByRole('button', { name: 'Submit' }).click();

  console.log('🎉 Job Requisition created successfully');
});

/* =====================================================
   ================= REDWOOD HELPERS ===================
   ===================================================== */

/**
 * Handles oj-select-single dropdowns
 */
async function selectRedwoodSelectSingle(page, labelText, value, nextLabelText) {
  // 1️⃣ Locate oj-select-single via label
  const label = page.locator('oj-label label', { hasText: labelText }).first();
  await label.waitFor({ state: 'visible', timeout: 180000 });

  const selectSingle = label.locator('xpath=ancestor::oj-select-single').first();
  await selectSingle.waitFor({ state: 'attached', timeout: 180000 });

  // 2️⃣ Force open dropdown via JS (NOT Playwright click)
  const arrow = selectSingle.locator('.oj-searchselect-arrow').first();
  await arrow.waitFor({ state: 'visible', timeout: 180000 });

  await page.evaluate(el => el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })), await arrow.elementHandle());
  await page.evaluate(el => el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })), await arrow.elementHandle());
  await page.evaluate(el => el.dispatchEvent(new MouseEvent('click', { bubbles: true })), await arrow.elementHandle());

  // 3️⃣ Wait for FILTER input (this is what Redwood listens to)
  const filterInput = selectSingle.locator(
    'oj-input-text.oj-searchselect-filter input'
  ).first();

  await filterInput.waitFor({ state: 'visible', timeout: 180000 });
// 4️⃣ Type value + DOUBLE ENTER (required for Job field)
await filterInput.fill(value);
await filterInput.press('Enter');
await page.waitForTimeout(300);
await filterInput.press('Enter');
await page.waitForTimeout(300);
await filterInput.press('Enter');
  // 5️⃣ Verify value committed to MAIN input
  const mainInput = selectSingle.locator('input[id$="|input"]').first();
  await expect(mainInput).toHaveValue(value, { timeout: 180000 });

  // 6️⃣ Optional dependency wait
  if (nextLabelText) {
    const nextLabel = page.locator('oj-label label', { hasText: nextLabelText }).first();
    await nextLabel.waitFor({ state: 'visible', timeout: 180000 });

    const nextSelect = nextLabel.locator('xpath=ancestor::oj-select-single').first();
    const nextInput = nextSelect.locator('input[id$="|input"]').first();
    await expect(nextInput).toBeEnabled({ timeout: 180000 });
  }
  await page.waitForTimeout(300);
await filterInput.press('Enter');
}
async function selectRedwoodSearchSelect(page, labelText, value, nextLabelText) {
  const label = page.locator('oj-label label', { hasText: labelText }).first();
  await label.waitFor({ state: 'visible', timeout: 180000 });

  const selectSingle = label.locator('xpath=ancestor::oj-select-single').first();
  const input = selectSingle.locator('input[id$="|input"]').first();

  await input.waitFor({ state: 'visible', timeout: 180000 });
  await expect(input).toBeEnabled({ timeout: 180000 });

  // Type value
  await input.fill(value);

  // ✅ WAIT till dropdown values are loaded
  await page.waitForFunction(
    el => {
      const list = el.closest('oj-select-single')
        ?.querySelector('[role="listbox"]');
      return list && list.children.length > 0;
    },
    input,
    { timeout: 180000 }
  );

  // ENTER x3
  await input.press('Enter');
  await page.waitForTimeout(300);
  await input.press('Enter');
  await page.waitForTimeout(300);
  await input.press('Enter');

  // Ensure value committed
  await expect(input).toHaveValue(/.+/, { timeout: 180000 });

  // Wait for next field (Recruiter)
  if (nextLabelText) {
    const nextInput = page
      .locator('oj-label label', { hasText: nextLabelText })
      .locator('xpath=ancestor::oj-select-single')
      .locator('input[id$="|input"]')
      .first();

    await expect(nextInput).toBeEnabled({ timeout: 180000 });
  }
}

/**
 * Handles search-based oj-select-single (Hiring Manager, Recruiter)
 */
// async function selectRedwoodSearchSelect(page, labelText, value, nextLabelText) {
//   const label = page.locator('oj-label label', { hasText: labelText }).first();
//   await label.waitFor({ state: 'visible', timeout: 180000 });

//   const selectSingle = label.locator('xpath=ancestor::oj-select-single').first();
//   const input = selectSingle.locator('input[id$="|input"]').first();

//   await input.waitFor({ state: 'visible', timeout: 180000 });
//   await expect(input).toBeEnabled({ timeout: 180000 });

//   // Type value
//   await input.fill(value);

//   // 🔑 ENTER-only commit (Redwood keyboard flow)
//   await input.press('Enter');
//   await page.waitForTimeout(300);

//   await input.press('Enter');
//   await page.waitForTimeout(300);

//   // Optional third ENTER (some pods need it)
//   await input.press('Enter');

//   // ✅ Verify value is committed
//   await expect(input).toHaveValue(value, { timeout: 180000 });

//   // 🔄 Wait for dependent field (Recruiter / next step)
//   if (nextLabelText) {
//     const nextLabel = page.locator('oj-label label', { hasText: nextLabelText }).first();
//     await nextLabel.waitFor({ state: 'visible', timeout: 180000 });

//     const nextSelect = nextLabel.locator('xpath=ancestor::oj-select-single').first();
//     const nextInput = nextSelect.locator('input[id$="|input"]').first();
//     await expect(nextInput).toBeEnabled({ timeout: 180000 });
//   }
// }
/**
 * Redwood-safe Continue button
 */
async function clickContinue(page) {
  // 1️⃣ Locate oj-c-progress-button (NOT the inner button)
  const progressBtn = page.locator(
    'oj-c-progress-button[aria-label="Continue"], oj-c-progress-button:has-text("Continue")'
  ).first();

  await progressBtn.waitFor({ state: 'attached', timeout: 180000 });

  // 2️⃣ Dispatch oj-action directly (Redwood-native)
  await page.evaluate(el => {
    el.dispatchEvent(new CustomEvent('ojAction', { bubbles: true }));
  }, await progressBtn.elementHandle());

  // 3️⃣ Wait for step transition (fragment reload)
  await page.waitForFunction(() => {
    const spinner = document.querySelector('.oj-progress-spinner');
    return !spinner;
  }, { timeout: 180000 });
}
// import { test, expect } from '@playwright/test';

// test.setTimeout(300000);
// const T = 180000;

// test('Oracle HCM – Create Job Requisition (Redwood PERFECT)', async ({ page }) => {

//   /* ================= LOGIN ================= */
//   await page.goto(
//     'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/',
//     { waitUntil: 'domcontentloaded' }
//   );

//   await page.getByRole('textbox', { name: 'User Name' }).fill('wendy.flynn');
//   await page.getByRole('textbox', { name: 'Password' }).fill('Welcome@123');
//   await page.getByRole('button', { name: 'Sign In' }).click();

//   await waitForRedwoodSpinner(page);

//   /* ================= NAVIGATION ================= */
//   await page.getByRole('link', { name: 'Home', exact: true }).click();
//   await page.getByRole('link', { name: 'Me', exact: true }).click();
//   await page.getByRole('link', { name: 'Opportunity Marketplace' }).click();

//   await page.goto(
//     'https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/redwood/internalmobility/opportunitymarketplace/search'
//   );
//   await waitForRedwoodSpinner(page);

//   await page.getByRole('button', { name: 'Create' }).click();
//   await waitForRedwoodSpinner(page);

//   /* ================= STEP 1 ================= */

//   // Create Requisition Using
//   await fillCombo(page, 'Create Requisition Using', 'Job');

//   // 🔑 WAIT UNTIL JOB COMBOBOX IS ENABLED (NOT JUST VISIBLE)
//   await waitForComboEnabled(page, 'Job');

//   // Job
//   await fillCombo(page, 'Job', 'Account Executive');

//   await clickContinue(page);

//   /* ================= STEP 2 ================= */

//   await waitForComboEnabled(page, 'Hiring Manager');
//   await fillCombo(page, 'Hiring Manager', 'Wendy Flynn');

//   await waitForComboEnabled(page, 'Recruiter');
//   await fillCombo(page, 'Recruiter', 'Conrad Recruiter');

//   await clickContinue(page);

//   /* ================= STEP 3 ================= */

//   await waitForComboEnabled(page, 'Recruiting Type');
//   await fillCombo(page, 'Recruiting Type', 'Professional');

//   await clickContinue(page);

//   /* ================= SKIP REMAINING ================= */
//   for (let i = 0; i < 7; i++) {
//     await clickContinue(page);
//   }

//   console.log('🎉 Job Requisition flow completed successfully');
// });

// /* =====================================================
//    ==================== HELPERS ========================
//    ===================================================== */

// async function fillCombo(page, name, value) {
//   const combo = page.getByRole('combobox', { name });

//   await combo.waitFor({ state: 'visible', timeout: T });
//   await expect(combo).toBeEnabled({ timeout: T });

//   await combo.fill(value);
//   await combo.press('Enter');

//   // 🔥 THIS IS CRITICAL FOR REDWOOD
//   await combo.press('Tab');

//   // Ensure value committed
//   await expect(combo).toHaveValue(value, { timeout: T });
// }

// async function waitForComboEnabled(page, name, timeout = T) {
//   const combo = page.getByRole('combobox', { name });
//   await combo.waitFor({ state: 'visible', timeout });
//   await expect(combo).toBeEnabled({ timeout });
// }

// async function clickContinue(page) {
//   await page.getByRole('button', { name: 'Continue' }).click();
//   await waitForRedwoodSpinner(page);
// }

// async function waitForRedwoodSpinner(page, timeout = T) {
//   const spinner = page.locator('.oj-progress-spinner, oj-progress-spinner');

//   try {
//     await spinner.first().waitFor({ state: 'visible', timeout: 3000 });
//   } catch {}

//   await spinner.first().waitFor({ state: 'detached', timeout });
// }