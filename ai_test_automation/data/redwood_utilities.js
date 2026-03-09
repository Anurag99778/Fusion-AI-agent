// =================================================================
// Redwood Utilities — Oracle Fusion HCM Automation Library
// Built from 14 battle-tested working scripts (Anurag_testscripts/)
// =================================================================
// PROVEN SELECTORS — do not modify these without re-testing!
// =================================================================

const { expect } = require('@playwright/test');

// ── LOGIN ─────────────────────────────────────────────────────────

/**
 * Login to Oracle Fusion HCM (IDCS / ADF login page).
 * Handles both IDCS form (#idcs-signin-*) and ADF textbox roles.
 */
async function oracleLogin(page, baseUrl, username, password) {
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });

    // Wait for username field — try IDCS id first, then getByRole
    try {
        await page.waitForSelector('#idcs-signin-basic-signin-form-username', {
            state: 'visible', timeout: 30000
        });
        await page.fill('#idcs-signin-basic-signin-form-username', username);
        await page.fill('input[type="password"]', password);
        await page.getByRole('button', { name: /sign in/i }).click();
    } catch {
        // ADF-style login
        const usernameInput = page.getByRole('textbox', { name: /user name/i });
        await usernameInput.waitFor({ state: 'visible', timeout: 90000 });
        await usernameInput.fill(username);
        const passwordInput = page.getByRole('textbox', { name: /password/i });
        await passwordInput.fill(password);
        await passwordInput.press('Enter');
    }

    // Wait for Oracle Home to confirm login success
    await page.waitForSelector('a:has-text("Home")', { timeout: 180000 });
    console.log('✅ oracleLogin: Logged in successfully');
}

// ── NAVIGATION ────────────────────────────────────────────────────

/**
 * Navigate directly to a Redwood URL after login.
 * Use this for direct Redwood page navigation (faster than menu clicks).
 */
async function navigateToUrl(page, url, waitMs = 5000) {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(waitMs);
}

/**
 * Navigate via the ADF Home menu structure.
 * Example: navigateViaMenu(page, 'My Client Groups', null)
 */
async function navigateViaMenu(page, topMenu, subMenu = null) {
    await page.getByRole('link', { name: 'Home', exact: true }).click();
    await page.waitForSelector(`a:has-text("${topMenu}")`, { timeout: 120000 });
    await page.getByRole('link', { name: topMenu }).click();

    if (subMenu) {
        await page.waitForSelector(`a:has-text("${subMenu}")`, { timeout: 90000 });
        await page.getByRole('link', { name: subMenu }).click();
    }
    await page.waitForTimeout(2000);
}

/**
 * Navigate to a module via My Client Groups → Show More → target link.
 * Used for: Manage Grades, Manage Jobs, etc.
 */
async function navigateToClientGroupsAction(page, actionName) {
    await navigateViaMenu(page, 'My Client Groups');

    // Expand "Show More Quick Actions" if available
    try {
        const showMore = page.getByRole('link', { name: /show more quick actions/i });
        await showMore.waitFor({ state: 'visible', timeout: 30000 });
        await showMore.click();
    } catch { /* already expanded */ }

    await page.getByRole('link', { name: actionName }).first()
        .waitFor({ state: 'visible', timeout: 120000 });
    await page.getByRole('link', { name: actionName }).first().click();
    await page.waitForTimeout(2000);
}

// ── WAIT HELPERS ──────────────────────────────────────────────────

/**
 * Wait for Redwood wizard to become interactive (inputs enabled and visible).
 * Critical after navigating to a wizard URL.
 */
async function waitForWizardInteractive(page, timeout = 180000) {
    await page.waitForFunction(() => {
        const inputs = Array.from(document.querySelectorAll('input'));
        return inputs.some(
            i => i.offsetParent !== null && !i.disabled && !i.readOnly
        );
    }, { timeout });
    console.log('✅ waitForWizardInteractive: Wizard is ready');
}

/**
 * Wait for all Redwood spinners and busy states to clear.
 * Call after clickContinue() or any heavy action.
 */
async function waitForRedwoodSpinner(page, timeout = 180000) {
    try {
        // Wait for spinner to appear first (short timeout)
        await page.locator('.oj-progress-spinner').first()
            .waitFor({ state: 'visible', timeout: 3000 });
    } catch { /* spinner might not appear */ }

    // Then wait for it to disappear
    await page.waitForFunction(() => {
        return !document.querySelector('.oj-progress-spinner') &&
            !document.querySelector('[aria-busy="true"]');
    }, { timeout });
}

/**
 * Wait for a specific wizard heading to be visible.
 * Use this to confirm step transition before interacting.
 */
async function waitForWizardStep(page, stepNameRegex, timeout = 180000) {
    await page.getByRole('heading', { name: stepNameRegex })
        .waitFor({ state: 'visible', timeout });
    await waitForRedwoodSpinner(page);
    await page.waitForTimeout(800); // human-like stabilization
}

// ── oj-select-single (PROVEN: dispatches mouse events on arrow) ───

/**
 * Select a value from an Oracle Redwood oj-select-single dropdown.
 *
 * PROVEN STRATEGY (from 14 working test scripts):
 * 1. Find the oj-label → walk up to oj-select-single ancestor
 * 2. Dispatch mousedown/mouseup/click events on .oj-searchselect-arrow
 * 3. Wait for the filter input (oj-input-text.oj-searchselect-filter input)
 * 4. Fill value + press Enter x3 (required for Redwood to commit)
 * 5. Verify value in main input (input[id$="|input"])
 * 6. If nextLabelText provided, wait for dependent field to be enabled
 *
 * @param {Page} page
 * @param {string} labelText - Exact or partial label text on page
 * @param {string} value - Option text to select
 * @param {string|null} nextLabelText - Label of next dependent field to wait for
 */
async function selectRedwoodSelectSingle(page, labelText, value, nextLabelText = null) {
    // 1. Locate oj-label → ancestor oj-select-single
    const label = page.locator('oj-label label', { hasText: labelText }).first();
    await label.waitFor({ state: 'visible', timeout: 180000 });

    const selectSingle = label.locator('xpath=ancestor::oj-select-single').first();
    await selectSingle.waitFor({ state: 'attached', timeout: 180000 });

    // 2. Open dropdown via mouse events on arrow (NOT .click() — Redwood ignores it)
    const arrow = selectSingle.locator('.oj-searchselect-arrow').first();
    await arrow.waitFor({ state: 'visible', timeout: 180000 });

    await page.evaluate(el => {
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }, await arrow.elementHandle());

    // 3. Wait for filter input to appear
    const filterInput = selectSingle.locator(
        'oj-input-text.oj-searchselect-filter input'
    ).first();
    await filterInput.waitFor({ state: 'visible', timeout: 180000 });

    // 4. Fill value and press Enter x3 (Redwood requires multiple confirms)
    await filterInput.fill(value);
    await filterInput.press('Enter');
    await page.waitForTimeout(300);
    await filterInput.press('Enter');
    await page.waitForTimeout(300);
    await filterInput.press('Enter');
    await page.waitForTimeout(300);

    // 5. Verify value committed to main input
    const mainInput = selectSingle.locator('input[id$="|input"]').first();
    await expect(mainInput).toHaveValue(value, { timeout: 180000 });

    // 6. Optionally wait for dependent field to become enabled
    if (nextLabelText) {
        const nextLabel = page.locator('oj-label label', { hasText: nextLabelText }).first();
        const nextSelectSingle = nextLabel.locator('xpath=ancestor::oj-select-single').first();
        const nextInput = nextSelectSingle.locator('input[id$="|input"]').first();
        await expect(nextInput).toBeEnabled({ timeout: 180000 });
    }
}

/**
 * Alias: selectRedwoodDropdown = selectRedwoodSelectSingle
 * Use for any oj-select-single field.
 */
const redwoodDropdown = selectRedwoodSelectSingle;

// ── oj-select-single (SEARCH TYPE: Hiring Manager, Recruiter) ─────

/**
 * Fill a search-enabled oj-select-single field (e.g. Hiring Manager, Recruiter).
 * Unlike selectRedwoodSelectSingle, this types directly into the main input.
 *
 * PROVEN STRATEGY (from jobreq.spec.js):
 * 1. Find label → ancestor oj-select-single → main input[id$="|input"]
 * 2. Fill value text directly (search triggers live)
 * 3. Wait for listbox to populate
 * 4. Press Enter x3 to commit
 */
async function selectRedwoodSearchSelect(page, labelText, value, nextLabelText = null) {
    const label = page.locator('oj-label label', { hasText: labelText }).first();
    await label.waitFor({ state: 'visible', timeout: 180000 });

    const selectSingle = label.locator('xpath=ancestor::oj-select-single').first();
    const input = selectSingle.locator('input[id$="|input"]').first();

    await input.waitFor({ state: 'visible', timeout: 180000 });
    await expect(input).toBeEnabled({ timeout: 180000 });

    // Type search value
    await input.fill(value);

    // Wait for search results to load in listbox
    await page.waitForFunction(
        el => {
            const list = el.closest('oj-select-single')?.querySelector('[role="listbox"]');
            return list && list.children.length > 0;
        },
        await input.elementHandle(),
        { timeout: 180000 }
    );

    // Commit with Enter x3
    await input.press('Enter');
    await page.waitForTimeout(300);
    await input.press('Enter');
    await page.waitForTimeout(300);
    await input.press('Enter');

    // Verify something was selected
    await expect(input).toHaveValue(/.+/, { timeout: 180000 });

    if (nextLabelText) {
        const nextInput = page
            .locator('oj-label label', { hasText: nextLabelText })
            .locator('xpath=ancestor::oj-select-single')
            .locator('input[id$="|input"]')
            .first();
        await expect(nextInput).toBeEnabled({ timeout: 180000 });
    }
}

// ── CONTINUE BUTTON (oj-c-progress-button) ───────────────────────

/**
 * Click the Continue / Next wizard button in Oracle Redwood.
 *
 * PROVEN STRATEGY (from 14 working test scripts):
 * - Target: oj-c-progress-button (NOT inner <button>)
 * - Dispatch: CustomEvent('ojAction') — Redwood native event
 * - Wait: spinner to clear via waitForFunction
 *
 * DO NOT use .click() — it doesn't trigger the ojAction lifecycle.
 */
async function clickContinue(page, timeout = 180000) {
    const progressBtn = page.locator(
        'oj-c-progress-button[aria-label="Continue"], ' +
        'oj-c-progress-button:has-text("Continue")'
    ).first();

    await progressBtn.waitFor({ state: 'attached', timeout });

    // Dispatch ojAction (Redwood-native event — the only reliable trigger)
    await page.evaluate(el => {
        el.dispatchEvent(new CustomEvent('ojAction', { bubbles: true }));
    }, await progressBtn.elementHandle());

    // Wait for spinner to clear (page transition complete)
    await page.waitForFunction(() => {
        return !document.querySelector('.oj-progress-spinner');
    }, { timeout });
}

// ── STANDARD BUTTON ───────────────────────────────────────────────

/**
 * Click a standard Redwood button (Submit, Create, Yes, OK, etc.)
 * with a robust multi-fallback strategy.
 */
async function redwoodClick(page, label, timeout = 120000) {
    const btn = page.getByRole('button', { name: label, exact: false }).first();
    await btn.waitFor({ state: 'visible', timeout });

    try {
        await btn.click({ timeout: 10000 });
        return;
    } catch { /* try JS dispatch */ }

    // Fallback: JS click on the element
    await page.evaluate((lbl) => {
        const buttons = Array.from(document.querySelectorAll('button, oj-button, oj-c-button'));
        const target = buttons.find(b => b.innerText?.includes(lbl));
        if (target) target.click();
    }, label);
}

// ── INPUT FIELDS (ADF + Redwood) ──────────────────────────────────

/**
 * Fill an input field. Supports both:
 * - Redwood: getByLabel (preferred)
 * - ADF: locator('input[aria-label]') with keyboard.type({ delay: 100 })
 *   (ADF fields require delayed typing to trigger change events)
 */
async function redwoodInput(page, fieldLabel, value, useDelay = false) {
    const strategies = [
        async () => {
            const el = page.getByLabel(fieldLabel, { exact: false });
            await el.waitFor({ state: 'visible', timeout: 60000 });
            await el.fill(value);
            await page.keyboard.press('Tab');
        },
        async () => {
            const el = page.locator(`input[aria-label="${fieldLabel}"]`);
            await el.waitFor({ state: 'visible', timeout: 60000 });
            await el.click();
            if (useDelay) {
                await page.keyboard.type(value, { delay: 100 });
            } else {
                await el.fill(value);
            }
            await page.keyboard.press('Tab');
        },
    ];

    for (const strategy of strategies) {
        try {
            await strategy();
            return;
        } catch (_) { /* try next */ }
    }
    throw new Error(`redwoodInput: Could not fill "${fieldLabel}"`);
}

// ── DATE ─────────────────────────────────────────────────────────

/**
 * Set a date in an Oracle Fusion date picker.
 * @param {string} dateValue - Format: MM/DD/YYYY
 */
async function redwoodDate(page, label, dateValue) {
    try {
        const el = page.getByLabel(label, { exact: false });
        await el.fill('');
        await el.type(dateValue, { delay: 80 });
        await el.press('Enter');
    } catch {
        // Try locator with id pattern (absence.spec.js pattern)
        const el = page.locator(`#${label.toLowerCase().replace(/ /g, '-')}-date input, input[aria-label*="${label}"]`).first();
        await el.fill('');
        await el.type(dateValue, { delay: 80 });
        await el.press('Enter');
    }
}

// ── DIALOG ───────────────────────────────────────────────────────

/**
 * Click a button in a visible dialog (Yes/No, OK/Cancel).
 */
async function redwoodDialog(page, buttonLabel, timeout = 60000) {
    const btn = page.getByRole('button', { name: buttonLabel, exact: false });
    await btn.waitFor({ state: 'visible', timeout });
    await btn.click();
}

// ── TABLE ─────────────────────────────────────────────────────────

/**
 * Click a row in an Oracle table matching text.
 */
async function redwoodTableSelect(page, rowText) {
    await page.getByRole('row', { name: rowText, exact: false }).first().click();
}

// ── ASSERTIONS ────────────────────────────────────────────────────

/**
 * Assert no error messages are visible on the page.
 */
async function assertNoErrors(page) {
    const errorMsg = page.getByText(/error|failed|invalid|required/i);
    await expect(errorMsg).toHaveCount(0);
}

/**
 * Assert page navigated to a URL matching a pattern after submission.
 */
async function assertSuccess(page, urlPattern, timeout = 120000) {
    await page.waitForURL(urlPattern, { timeout });
    await assertNoErrors(page);
}

// ── SCREENSHOTS ───────────────────────────────────────────────────

/**
 * Attach a screenshot to the Playwright test report.
 * Compatible with both test.info() and testInfo parameter.
 */
async function attachScreenshot(page, labelOrTestInfo, label) {
    const screenshot = await page.screenshot({ fullPage: true });

    // If called as attachScreenshot(page, testInfo, 'label')
    if (typeof labelOrTestInfo === 'object' && labelOrTestInfo.attach) {
        await labelOrTestInfo.attach(label, {
            body: screenshot, contentType: 'image/png'
        });
        return;
    }

    // If called as attachScreenshot(page, 'label') using test.info()
    try {
        const { test } = require('@playwright/test');
        await test.info().attach(labelOrTestInfo, {
            body: screenshot, contentType: 'image/png'
        });
    } catch {
        console.log(`📸 Screenshot captured: ${labelOrTestInfo}`);
    }
}

// ── LOGGING ──────────────────────────────────────────────────────

/**
 * Log a step with ISO timestamp for traceability.
 */
function logStep(message) {
    console.log(`[${new Date().toISOString()}] ${message}`);
}

// ── EXPORTS ───────────────────────────────────────────────────────
module.exports = {
    // Login & Navigation
    oracleLogin,
    navigateToUrl,
    navigateViaMenu,
    navigateToClientGroupsAction,

    // Waits
    waitForWizardInteractive,
    waitForRedwoodSpinner,
    waitForWizardStep,

    // Dropdowns (oj-select-single)
    selectRedwoodSelectSingle,   // Standard dropdown (uses arrow + filter input)
    selectRedwoodSearchSelect,   // Search dropdown (Hiring Manager, Recruiter)
    redwoodDropdown,             // Alias for selectRedwoodSelectSingle

    // Actions
    clickContinue,               // oj-c-progress-button via ojAction event
    redwoodClick,                // Standard button click with fallback
    redwoodInput,                // Input field fill
    redwoodDate,                 // Date picker fill
    redwoodDialog,               // Dialog button click
    redwoodTableSelect,          // Table row selection

    // Assertions
    assertNoErrors,
    assertSuccess,

    // Utilities
    attachScreenshot,
    logStep,
};
