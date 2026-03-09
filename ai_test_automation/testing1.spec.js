import { test, expect } from '@playwright/test';
import { selectRedwoodSelectSingle, clickContinue, attachScreenshot, logStep } from './data/redwood_utilities';

test('TC01 Create job requisition', async ({ page }) => {

    const BASE_URL = 'https://fa-esec-dev41-saasfademo1.ds-fa.oraclepdemos.com/';
    const USERNAME = 'Anurag.Choubey';
    const PASSWORD = 'Welcome123';

    /* =====================================================
    ================= LOGIN FLOW ========================
    ===================================================== */

    logStep('Navigating to Oracle Login');
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

    await page.waitForTimeout(8000);

    const usernameInput = page.getByRole('textbox').first();
    await usernameInput.waitFor({ state: 'visible', timeout: 180000 });
    await usernameInput.fill(USERNAME);

    const passwordInput = page.locator('input[type="password"]').first();
    await passwordInput.waitFor({ state: 'visible', timeout: 180000 });
    await passwordInput.press('Enter');
   
    logStep('Waiting for Oracle Fusion Home to load');
    await page.waitForTimeout(20000);

    await page.waitForLoadState('networkidle', { timeout: 180000 });

    await attachScreenshot(page, 'home_loaded');

    /* =====================================================
    ================= NAVIGATE TO CREATE REQUISITION ====
    ===================================================== */

    logStep('Navigating directly to Create Requisition page');

    await page.goto(`${BASE_URL}/fscmUI/redwood/recruiting-hiring/requisition/create`, {
        waitUntil: 'domcontentloaded'
    });

    await page.waitForTimeout(20000);

    await page.waitForLoadState('networkidle', { timeout: 180000 });

    logStep('Waiting for Redwood wizard to become interactive');

    await page.locator('oj-label').first().waitFor({ state: 'visible', timeout: 180000 });

    await page.waitForTimeout(15000);

    /* =====================================================
    ================= WIZARD STEP 1 =====================
    ===================================================== */

    logStep('Selecting Create Requisition Using → Job');

    await selectRedwoodSelectSingle(page, 'Create Requisition Using', 'Job', 'Job');

    await page.waitForTimeout(5000);

    logStep('Selecting Job → Account Executive');

    await selectRedwoodSelectSingle(page, 'Job', 'Account Executive');

    await attachScreenshot(page, 'job_selected');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= BASIC INFO ========================
    ===================================================== */

    logStep('Proceeding Basic Info');

    await attachScreenshot(page, 'basic_info');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= HIRING TEAM =======================
    ===================================================== */

    logStep('Selecting Hiring Manager');

    await selectRedwoodSelectSingle(page, 'Hiring Manager', 'Wendy Flynn', 'Recruiter');

    await page.waitForTimeout(5000);

    logStep('Selecting Recruiter');

    await selectRedwoodSelectSingle(page, 'Recruiter', 'Conrad Recruiter');

    await attachScreenshot(page, 'hiring_team');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= REQUISITION STRUCTURE =============
    ===================================================== */

    logStep('Selecting Recruiting Type');

    await selectRedwoodSelectSingle(page, 'Recruiting Type', 'Professional');

    await attachScreenshot(page, 'requisition_structure');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= DETAILS PAGE ======================
    ===================================================== */

    logStep('Details page fully rendered');

    await page.waitForTimeout(15000);

    await attachScreenshot(page, 'details_page');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= WORK REQUIREMENTS =================
    ===================================================== */

    logStep('Work Requirements page fully rendered');

    await page.waitForTimeout(15000);

    await attachScreenshot(page, 'work_requirements');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= POSTING DESCRIPTION ===============
    ===================================================== */

    logStep('Posting Description page');

    await page.waitForTimeout(10000);

    await attachScreenshot(page, 'posting_description');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= OFFER INFO ========================
    ===================================================== */

    logStep('Offer Info page');

    await page.waitForTimeout(10000);

    await attachScreenshot(page, 'offer_info');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= ATTACHMENTS =======================
    ===================================================== */

    logStep('Attachments page');

    await page.waitForTimeout(10000);

    await attachScreenshot(page, 'attachments');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= CONFIGURATION =====================
    ===================================================== */

    logStep('Selecting Candidate Selection Process');

    await selectRedwoodSelectSingle(
        page,
        'Candidate Selection Process',
        'Supremo Candidate Selection Process',
        'External Application Flow'
    );

    await page.waitForTimeout(5000);

    logStep('Selecting External Application Flow');

    await selectRedwoodSelectSingle(
        page,
        'External Application Flow',
        'External Apply Flow Simplified'
    );

    await attachScreenshot(page, 'configuration');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= PRESCREENING QUESTIONS ============
    ===================================================== */

    logStep('Prescreening Questions');

    await page.waitForTimeout(10000);

    await attachScreenshot(page, 'prescreening');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= INTERVIEW QUESTIONNAIRES ==========
    ===================================================== */

    logStep('Interview Questionnaires');

    await page.waitForTimeout(10000);

    await attachScreenshot(page, 'interview_questionnaires');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= BACKGROUND CHECKS =================
    ===================================================== */

    logStep('Background Checks');

    await page.waitForTimeout(10000);

    await attachScreenshot(page, 'background_checks');

    await clickContinue(page);
    await page.waitForTimeout(15000);

    /* =====================================================
    ================= SUBMIT ============================
    ===================================================== */

    logStep('Submitting Requisition');

    const submitButton = page.getByRole('button', { name: /submit/i }).first();
    await submitButton.waitFor({ state: 'visible', timeout: 180000 });
    await submitButton.click();

    await page.waitForTimeout(15000);

    logStep('Validating submission success');

    const successMessage = page.locator('text=/success|submitted|requisition created/i').first();

    await expect(successMessage).toBeVisible({ timeout: 180000 });

    await attachScreenshot(page, 'requisition_submitted');

    logStep('TC01 Create job requisition completed successfully');

});
