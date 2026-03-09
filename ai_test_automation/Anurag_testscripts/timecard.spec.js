import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { validateAIAndInput } from '../lib/validation.js';

test.setTimeout(300000);

// Helper: sanitize visible UI data before sending to AI (remove PII such as employee name)
function sanitizeUIData(ui) {
  // keep only week_start and rows with day, status, allocations (project names allowed but treated as benign)
  return {
    week_start: ui.week_start,
    rows: ui.rows.map(r => ({ day: r.day, status: r.status, allocations: (r.allocations||[]).map(a=>({project:a.project.replace(/[^a-zA-Z0-9 \-]/g,''), pct: a.pct})) }))
  };
}

// Rule validator to check AI output
function validateAIOutput(aiOutput) {
  // aiOutput: {week_start, rows: [{day,status,allocations: [{project,pct,hours}], hours}]}
  if (!aiOutput || !Array.isArray(aiOutput.rows)) throw new Error('Invalid AI output structure');
  for (const r of aiOutput.rows) {
    if (r.status==='work') {
      // total hours must equal 9
      const total = r.allocations.reduce((s,a)=>s+(a.hours||0),0);
      if (Math.abs(total - 9.0) > 0.1) throw new Error(`Invalid hours total for ${r.day}: ${total}`);
    }
  }
  return true;
}

// Logger helper
async function captureAudit(page, name) {
  const dir = path.join(process.cwd(),'playwright-report','audit');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const screenshot = path.join(dir, `${name}.png`);
  await page.screenshot({ path: screenshot, fullPage: true });
  console.log(`Audit: screenshot saved to ${screenshot}`);
}

// Example test: uses the test UI (local) for demo. Replace with Oracle HCM navigation for real runs.
test('Prototype: Fill Timecard using AI reasoning (local test UI)', async ({ page }) => {
  // Navigate to local test UI
  await page.goto('http://127.0.0.1:8080/timecard.html');

  // Capture screenshot and DOM snapshot for audit
  await captureAudit(page, 'before_read');

  // Read the UI: build a sanitized representation of visible data
  // Read the UI and convert it to a day-centric sanitized structure
  const uiData = await page.evaluate(() => {
    const week = document.getElementById('week').innerText;
    const dayNames = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

    // Gather rows (each row is a project allocation)
    const allocationRows = Array.from(document.querySelectorAll('#timecard tbody tr')).map(tr => {
      const project = (tr.querySelector('select[aria-label="Project"]') || {}).value || 'Unspecified';
      const task = (tr.querySelector('select[aria-label="Task"]') || {}).value || '';
      const hours = Array.from(tr.querySelectorAll('.hours-input')).map(i=>Number(i.value||0));
      return { project, task, hours };
    });

    // Build day-centric rows
    const rows = dayNames.map((d, idx) => {
      const dayAllocations = [];
      let dayTotal = 0;
      // detect if this day has any Time Off or Fixed Holiday rows
      let isLeave = false, isHoliday = false;
      for (const r of allocationRows) {
        const h = Number(r.hours[idx] || 0);
        if (r.task === 'Time Off' && h > 0) isLeave = true;
        if (r.task === 'Fixed Holiday' && h > 0) isHoliday = true;
        if (h > 0) {
          dayAllocations.push({ project: r.project, hours: h });
          dayTotal += h;
        }
      }

      // convert allocations to pct integers
      const allocations = [];
      if (dayTotal > 0) {
        for (const a of dayAllocations) {
          const pct = Math.round(100 * (a.hours / dayTotal));
          allocations.push({ project: a.project, pct });
        }
        // fix rounding drift to ensure sum close to 100 by adjusting first allocation
        const sumPct = allocations.reduce((s,x)=>s+(x.pct||0),0);
        const diff = 100 - sumPct;
        if (allocations.length>0 && diff !== 0) allocations[0].pct = allocations[0].pct + diff;
      }

      const status = isHoliday ? 'holiday' : (isLeave ? 'leave' : 'work');
      return { day: d, status, allocations };
    });

    return { week_start: week, rows };
  });

  // Check if this timecard is already submitted in the UI; if so, abort
  const isSubmitted = await page.locator('#submitted').isChecked().catch(()=>false);
  if (isSubmitted) {
    console.log('Timecard already submitted according to UI — aborting automation');
    await captureAudit(page, 'already_submitted');
    return;
  }

  const sanitized = sanitizeUIData(uiData);
  console.log('Sanitized UI data:', sanitized);

  // Send sanitized data to AI stub (Python service) for reasoning
  const resp = await page.request.post('http://localhost:5001/reason', { data: sanitized });
  if (resp.status() !== 200) {
    const text = await resp.text();
    throw new Error('AI stub error: ' + text);
  }
  const aiOutput = await resp.json();
  console.log('AI Output:', aiOutput);

  // Log LLM provenance metadata if present
  if (aiOutput && aiOutput._meta) console.log('AI provenance:', aiOutput._meta);

  // If tests expect a real LLM run, fail early if we got a fallback
  const expectRealLLM = process.env.USE_REAL_LLM === 'true' || process.env.USE_REAL_LLM === '1';
  if (expectRealLLM) {
    const meta = aiOutput._meta || {};
    if (!meta.source || meta.source === 'fallback') {
      throw new Error('Expected a real LLM response but received fallback; check AI stub logs and environment variables');
    }
  }

  // Validate AI output (rule-based) and cross-check with sanitized input
  validateAIAndInput(aiOutput, sanitized);

  // Map AI response back to UI: fill per-project per-day inputs based on AI allocations
  await page.evaluate((ai) => {
    const rows = Array.from(document.querySelectorAll('#timecard tbody tr'));
    // For each day (ai.rows is day-centric ordered Mon..Sun)
    ai.rows.forEach((dayRow, dayIdx) => {
      // if not a working day, clear inputs for that day
      if (dayRow.status !== 'work') {
        rows.forEach(tr => { const inp = tr.querySelectorAll('.hours-input')[dayIdx]; if (inp) inp.value = ''; });
        return;
      }

      // Clear existing inputs for the day so we can apply AI allocations
      rows.forEach(tr => { const inp = tr.querySelectorAll('.hours-input')[dayIdx]; if (inp) inp.value = ''; });

      // Apply allocations
      for (const alloc of (dayRow.allocations || [])) {
        // try to find an existing row with matching project
        let tr = rows.find(t => (t.querySelector('select[aria-label="Project"]').value || '') === alloc.project);
        if (!tr) {
          // add a new allocation row and set its project
          const addBtn = document.getElementById('addRow');
          if (addBtn) addBtn.click();
          // refresh rows list and take the newly appended row
          const newRows = Array.from(document.querySelectorAll('#timecard tbody tr'));
          tr = newRows[newRows.length - 1];
          const sel = tr.querySelector('select[aria-label="Project"]');
          if (sel) sel.value = alloc.project;
          // update rows array for next iterations
          rows.push(tr);
        }
        const inp = tr.querySelectorAll('.hours-input')[dayIdx];
        if (inp) inp.value = String(alloc.hours || 0);
      }
    });

    // Recompute totals if the page exposes computeTotals()
    if (typeof computeTotals === 'function') computeTotals();
  }, aiOutput);

  await captureAudit(page, 'after_fill');

  // Attempt robust submit: multiple fallbacks
  // Robust click helper: try normal click, keyboard, JS click, and synthetic events
  async function robustClick(locator, name) {
    await locator.waitFor({ state: 'visible', timeout: 120000 });
    try {
      await locator.click({ timeout: 5000 });
      console.log(`${name}: clicked via Playwright click`);
      return;
    } catch (e) {
      console.log(`${name}: playwright click failed: ${e.message}`);
    }

    try {
      await locator.focus();
      await locator.press('Enter');
      console.log(`${name}: submitted via keyboard Enter`);
      return;
    } catch (e) {
      console.log(`${name}: keyboard fallback failed`);
    }

    try {
      await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (el) el.click();
      }, '#submit');
      console.log(`${name}: submitted via JS click`);
      return;
    } catch (e) {
      console.log(`${name}: JS click fallback failed`);
    }

    try {
      await page.evaluate(() => {
        const el = document.getElementById('submit');
        if (!el) return;
        ['pointerdown','pointerup','click'].forEach(type => el.dispatchEvent(new Event(type, { bubbles: true })));
      });
      console.log(`${name}: submitted via synthetic events`);
      return;
    } catch (e) {
      console.log(`${name}: synthetic event fallback failed`);
      throw new Error('All submit fallbacks failed');
    }
  }

  const submit = page.locator('#submit');
  await robustClick(submit, 'SubmitButton');

  await captureAudit(page, 'after_submit');

  console.log(' Prototype flow completed successfully');
});