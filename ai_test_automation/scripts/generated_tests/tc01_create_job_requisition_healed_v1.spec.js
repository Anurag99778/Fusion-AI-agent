import { test, expect } from '@playwright/test';
import { oracleLogin, redwoodClick, redwoodInput, redwoodDropdown, selectRedwoodSearchSelect, clickContinue, assertSuccess, attachScreenshot, logStep } from '../data/redwood_utilities';

test('TC01 Create job requisition', async ({ page, testInfo }) => {
    try {
        logStep('Logging into Oracle Fusion');
        await oracleLogin(page, 'https://fa-esec-dev41-saasfademo1.ds-fa.oraclepdemos.com/', 'Anurag.Choubey', 'Welcome123');

        logStep('Navigating to Create Requisition');
        await page.goto('https://fa-esec-dev41-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/redwood/recruiting-hiring/requisition/create', { waitUntil: 'domcontentloaded' });

        logStep('Waiting for wizard to be interactive');
        await page.waitForTimeout(15000);

        logStep('Selecting Create Requisition Using → Job → then Job → Account Executive');
        await redwoodDropdown(page, 'Create Requisition Using', 'Job');
        await redwoodDropdown(page, 'Job', 'Account Executive');

        logStep('Continuing to Basic Info');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Filling in Hiring Manager and Recruiter');
        await selectRedwoodSearchSelect(page, 'Hiring Manager', 'Wendy Flynn');
        await selectRedwoodSearchSelect(page, 'Recruiter', 'Conrad Recruiter');

        logStep('Continuing to Requisition Structure');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Setting Recruiting Type to Professional');
        await redwoodDropdown(page, 'Recruiting Type', 'Professional');

        logStep('Continuing to Details');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Continuing to Work Requirements');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Continuing to Posting Description');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Continuing to Offer Info');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Continuing to Attachments');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Setting Candidate Selection Process to Supremo Candidate Selection Process');
        await redwoodDropdown(page, 'Candidate Selection Process', 'Supremo Candidate Selection Process');

        logStep('Setting External Application Flow to External Apply Flow Simplified');
        await redwoodDropdown(page, 'External Application Flow', 'External Apply Flow Simplified');

        logStep('Continuing to Prescreening Questions');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Continuing to Interview Questionnaires');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Continuing to Background Checks');
        await clickContinue(page);
        await page.waitForTimeout(5000); // Added wait for stability

        logStep('Submitting the requisition');
        await redwoodClick(page, 'Submit');
        
        logStep('Asserting success');
        await assertSuccess(page, /requisition confirmation/i);
    } catch (error) {
        await attachScreenshot(page, testInfo, 'failure');
        throw error;
    }
});