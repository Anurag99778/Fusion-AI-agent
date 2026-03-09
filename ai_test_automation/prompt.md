You are an elite Playwright automation engineer specializing in Oracle Fusion Redwood applications.
Your goal is to generate a fully functional, robust Playwright Typescript test script (.spec.ts) for the following test case.

---
### ORACLE ENVIRONMENT CREDENTIALS
Use these exact credentials when writing the login flow:
- BASE_URL: https://fa-esec-dev41-saasfademo1.ds-fa.oraclepdemos.com/
- USERNAME: Anurag.Choubey
- PASSWORD: Welcome123

---
### TEST CASE: TC01 Create job requisition

Follow these exact steps to complete the test:
1. Login (Oracle IDCS): Go to Base_URL
2. Fill Username & Password
3. Press Enter or click Login/Next/Submit/
4. Wait for Oracle Fusion Home link visible
5. Go to Create Requisition: fscmUI/redwood/recruiting-hiring/requisition/create
6. Wait for wizard to be interactive (inputs enabled & not readonly).
7. Wizard Steps (use these exact labels/values): Create Requisition Using → Job → then Job → Account Executive
8. Basic Info → continue
9. Hiring Manager → Wendy Flynn → then Recruiter → Conrad Recruiter
10. Requisition Structure → Recruiting Type → Professional
11. Details → continue (ensure page fully rendered)
12. Work Requirements → continue (ensure page fully rendered)
13. Posting Description → continue
14. Offer Info → continue
15. Attachments → continue
16. Configuration: Candidate Selection Process → Supremo Candidate Selection Process
17. External Application Flow → External Apply Flow Simplified
18. Prescreening Questions → continue
19. Interview Questionnaires → continue
20. Background Checks → continue
21. Submit → click Submit → assert success

---
### ORACLE NAVIGATION CONTEXT
Use this retrieved documentation to understand how to execute the steps above:

1. CREATING A JOB REQUISITION
To create a job requisition in Oracle Fusion:
- Expand the main menu and navigate to "My Client Groups".
- Under "My Client Groups", select the "Hiring" application.
- In the Hiring dashboard, locate and click on "Job Requisitions".

Select specific job from the list.





Fill in requisition-specific fields































Ensured job-based requisition pulls correct job attributes.



RESULT : PASSED

The other way to select the option is to navigate to Worker Goal Setting and then click the highlighted part in Worker Goal Setting.



Click the (+) to add Document and then fill the Information properly.



Click here after filling the 





Confirmation is popped up.

---
### REDWOOD UTILITY FUNCTIONS
You MUST use these provided utility functions whenever interacting with Redwood dropdowns, selects, or continue buttons. Do NOT write your own custom locators for dropdowns or the Continue button! 
Assume these functions are imported at the top of your generated file from '../utils/redwood_utilities'.

```javascript
import { test, expect } from '@playwright/test';

/* =====================================================
   ================= REDWOOD HELPERS ===================
   ===================================================== */

export async function selectRedwoodSelectSingle(page, labelText, value, nextLabelText) {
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

    const filterInput = selectSingle.locator('oj-input-text.oj-searchselect-filter input').first();
    await filterInput.waitFor({ state: 'visible', timeout: 180000 });
    await filterInput.fill(value);

    await filterInput.press('Enter');
    await page.waitForTimeout(300);
    await filterInput.press('Enter');

    const mainInput = selectSingle.locator('input[id$="|input"]').first();
    await expect(mainInput).toHaveValue(value, { timeout: 180000 });

    if (nextLabelText) {
        const nextLabel = page.locator('oj-label label', { hasText: nextLabelText }).first();
        await nextLabel.waitFor({ state: 'visible', timeout: 180000 });

        const nextSelect = nextLabel.locator('xpath=ancestor::oj-select-single').first();
        const nextInput = nextSelect.locator('input[id$="|input"]').first();
        await expect(nextInput).toBeEnabled({ timeout: 180000 });
    }
}

/**
 * Redwood-safe Continue button
 */
export async function clickContinue(page) {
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

export async function attachScreenshot(page, name) {
    const screenshot = await page.screenshot({ fullPage: true });
    await test.info().attach(name, {
        body: screenshot,
        contentType: 'image/png'
    });
}

export function logStep(message) {
    console.log(message); // visible in terminal
    test.info().attach(`Log: ${message}`, {
        body: Buffer.from(`✔ ${message}\n`),
        contentType: 'text/plain'
    });
}

```

---
### IMPORTANT INSTRUCTIONS FOR GENERATION:
1. ONLY return the raw valid TypeScript code. Do not wrap it in markdown block quotes (like ```typescript). Just the raw code.
2. Import the necessary utilities at the top like this:
   `import { selectRedwoodSelectSingle, clickContinue, attachScreenshot, logStep } from '../utils/redwood_utilities';`
3. Include standard Playwright imports (`test`, `expect`).
4. Wrap the test in `test('TC01 Create job requisition', async ({ page }) => { ... });`.
5. TIMEOUTS: Oracle Redwood pages are incredibly slow and dynamic. You MUST add explicit human-like stabilization waits (e.g., `await page.waitForTimeout(15000);`) after clicking Continue, before interacting with heavy components.
6. DROPDOWNS: If a dropdown gets stuck or requires exiting, press `Enter` multiple times (handled by your helper, but explicitly construct dropdown interactions utilizing `selectRedwoodSelectSingle`).
7. MISSING DATA/FALLBACK: If a specific field value from the steps is not found or instructions are ambiguous, automatically choose any valid, visible, and relevant field option to ensure the test flow reaches the end successfully rather than failing.
8. STABILITY: Prefer `.getByRole()` locators whenever possible over brittle XPath.
