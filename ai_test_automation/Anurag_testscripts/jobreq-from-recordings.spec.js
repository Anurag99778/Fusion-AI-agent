import { test, expect } from '@playwright/test';

test.setTimeout(600000);

test('Oracle HCM – Create Job Requisition (from live recording)', async ({ page }) => {

  /* =====================================================
     RECORDED ACTIONS - Generated from real user interactions
     Timestamp: 2026-01-30T06:39:12.587Z
     Total Actions: 73
     ===================================================== */

  // Step 1: Navigate
  await page.goto('https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/faces/AtkHomePageWelcome?_adf.ctrl-state=of7c6y9mc_1&_adf.no-new-window-redirect=true&_afrLoop=2519523237285005&_afrWindowMode=2&_afrWindowId=null&_afrFS=16&_afrMT=screen&_afrMFW=1280&_afrMFH=720&_afrMFDW=1280&_afrMFDH=720&_afrMFC=8&_afrMFCI=0&_afrMFM=0&_afrMFR=96&_afrMFG=0&_afrMFS=0&_afrMFO=0', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Step 2: Navigate
  await page.goto('https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/faces/FuseWelcome?_adf.ctrl-state=of7c6y9mc_5&fnd=%3B%3B%3B%3Bfalse%3B256%3B%3B%3B&_afrLoop=2519544541120933', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  // Step 3: Navigate
  await page.goto('https://fa-etit-saasfademo1.ds-fa.oraclepdemos.com/fscmUI/redwood/internalmobility/opportunitymarketplace/search', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);

  console.log('🎉 All recorded actions completed!');
});
