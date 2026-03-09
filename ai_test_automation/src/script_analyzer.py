"""
Script Analyzer — Extracts reusable patterns and components from
existing working Oracle Fusion HCM Playwright test scripts.

Reads all .spec.js files from Anurag_testscripts/ and produces:
  1. A pattern report (printed to console)
  2. An enriched ui_ontology.json with proven selectors
  3. A reusable_flows.json cataloguing complete reusable test flows
"""

import os
import re
import json
from pathlib import Path
from collections import defaultdict


def load_scripts(scripts_dir: str) -> dict:
    """Load all .spec.js files from the folder."""
    scripts = {}
    for path in Path(scripts_dir).glob("*.spec.js"):
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            scripts[path.name] = f.read()
    print(f"Loaded {len(scripts)} scripts from {scripts_dir}")
    return scripts


# ── PATTERN EXTRACTORS ────────────────────────────────────────────

PATTERNS = {
    "login_idcs": r"fill\('#idcs-signin-basic-signin-form-username',\s*['\"](.+?)['\"]",
    "login_role": r"getByRole\('textbox',\s*\{[^}]*name:\s*/user name/i\s*\}\)\.fill\(['\"](.+?)['\"]\)",
    "goto_url": r"page\.goto\(\s*['\"](.+?)['\"]",
    "select_single": r"selectRedwoodSelectSingle\(\s*page,\s*['\"](.+?)['\"],\s*['\"](.+?)['\"]",
    "search_select": r"selectRedwoodSearchSelect\(\s*page,\s*['\"](.+?)['\"],\s*['\"](.+?)['\"]",
    "click_continue": r"clickContinue\(page\)",
    "click_button": r"getByRole\('button',\s*\{[^}]*name:\s*['\"](.+?)['\"]\s*\}\)\.click\(\)",
    "click_button_regex": r"getByRole\('button',\s*\{[^}]*name:\s*(/[^/]+/i?)\s*\}\)\.click\(\)",
    "wait_for_heading": r"getByRole\('heading',\s*\{[^}]*name:\s*(/[^/]+/i?)[^}]*\}\)\s*\.waitFor",
    "fill_aria_label": r"locator\('input\[aria-label=[\"'](.+?)[\"']\]'\).*?\.(?:fill|type)\(['\"](.+?)['\"]",
    "submit": r"getByRole\('button',\s*\{[^}]*name:\s*'?\"?Submit'?\"?\s*\}\)\.(?:click|waitFor)",
    "test_name": r"test\(['\"](.+?)['\"]",
    "navigate_link": r"getByRole\('link',\s*\{[^}]*name:\s*['\"](.+?)['\"]\s*\}\)\.click\(\)",
    "wait_url": r"waitForURL\(\/(.+?)\/",
}


def extract_patterns(scripts: dict) -> dict:
    """Extract all patterns from all scripts."""
    results = defaultdict(list)
    
    for filename, content in scripts.items():
        # Test name / module
        test_names = re.findall(PATTERNS["test_name"], content)
        for name in test_names:
            results["test_cases"].append({"file": filename, "name": name})

        # Login patterns
        for pattern_key in ["login_idcs", "login_role"]:
            hits = re.findall(PATTERNS[pattern_key], content)
            for h in hits:
                results["login_users"].append({"file": filename, "username": h})

        # URLs navigated to
        urls = re.findall(PATTERNS["goto_url"], content)
        for url in urls:
            results["urls_used"].append({"file": filename, "url": url})

        # Dropdown interactions
        dropdowns = re.findall(PATTERNS["select_single"], content)
        for label, value in dropdowns:
            results["dropdown_selects"].append({
                "file": filename, "label": label, "value": value
            })

        search_selects = re.findall(PATTERNS["search_select"], content)
        for label, value in search_selects:
            results["search_selects"].append({
                "file": filename, "label": label, "value": value
            })

        # Continue button calls
        continues = re.findall(PATTERNS["click_continue"], content)
        if continues:
            results["uses_click_continue"].append({
                "file": filename, "count": len(continues)
            })

        # Button clicks
        btns = re.findall(PATTERNS["click_button"], content)
        for btn in btns:
            results["button_clicks"].append({"file": filename, "label": btn})

        # Heading waits (wizard steps)
        headings = re.findall(PATTERNS["wait_for_heading"], content)
        for h in headings:
            results["wizard_headings_waited"].append({
                "file": filename, "heading": h
            })

        # aria-label fills (ADF fields)
        fills = re.findall(PATTERNS["fill_aria_label"], content)
        for field, val in fills:
            results["aria_label_fills"].append({
                "file": filename, "field": field, "example_value": val
            })

        # Navigation links
        links = re.findall(PATTERNS["navigate_link"], content)
        for link in links:
            results["navigation_links"].append({
                "file": filename, "link": link
            })

        # Submit patterns
        submits = re.findall(PATTERNS["submit"], content)
        if submits:
            results["uses_submit"].append({"file": filename, "count": len(submits)})

    return dict(results)


def build_reusable_flows(patterns: dict, scripts: dict) -> list:
    """
    Identify distinct, reusable automation flows from the scripts.
    Maps module → navigation → key steps → utility functions.
    """
    flows = []

    # Map test case names to modules
    module_map = {
        "job requisition": "Recruiting",
        "create grade": "Global HR",
        "absence": "Time & Absences",
        "timecard": "Time Management",
        "download report": "OTBI / Reports",
    }

    for tc in patterns.get("test_cases", []):
        module = "Unknown"
        lower_name = tc["name"].lower()
        for keyword, mod in module_map.items():
            if keyword in lower_name:
                module = mod
                break

        # Get URLs from this file
        file_urls = [u["url"] for u in patterns.get("urls_used", [])
                     if u["file"] == tc["file"]]

        # Get dropdowns from this file
        file_dropdowns = [
            {"label": d["label"], "value": d["value"]}
            for d in patterns.get("dropdown_selects", [])
            if d["file"] == tc["file"]
        ]

        # Get search selects
        file_search = [
            {"label": d["label"], "value": d["value"]}
            for d in patterns.get("search_selects", [])
            if d["file"] == tc["file"]
        ]

        # Get button clicks
        file_buttons = [b["label"] for b in patterns.get("button_clicks", [])
                        if b["file"] == tc["file"]]

        # Get navigation links
        file_links = [l["link"] for l in patterns.get("navigation_links", [])
                      if l["file"] == tc["file"]]

        flows.append({
            "test_case": tc["name"],
            "file": tc["file"],
            "module": module,
            "urls_navigated": list(set(file_urls)),
            "dropdown_interactions": file_dropdowns,
            "search_select_interactions": file_search,
            "button_clicks": list(set(file_buttons)),
            "navigation_links": list(set(file_links)),
            "uses_click_continue": any(
                c["file"] == tc["file"]
                for c in patterns.get("uses_click_continue", [])
            )
        })

    return flows


def enrich_ontology(patterns: dict, ontology_path: str):
    """
    Add proven selectors and example values to ui_ontology.json
    based on evidence from real working scripts.
    """
    with open(ontology_path, "r", encoding="utf-8") as f:
        ontology = json.load(f)

    # Extract all unique dropdown labels used
    dropdown_labels = set()
    for d in patterns.get("dropdown_selects", []):
        dropdown_labels.add(d["label"])
    for d in patterns.get("search_selects", []):
        dropdown_labels.add(d["label"])

    # Extract common navigation patterns
    nav_links = defaultdict(int)
    for l in patterns.get("navigation_links", []):
        nav_links[l["link"]] += 1

    # Add proven evidence to ontology
    ontology["proven_dropdown_fields"] = sorted(list(dropdown_labels))
    ontology["proven_navigation_links"] = dict(
        sorted(nav_links.items(), key=lambda x: -x[1])
    )

    # Add proven selectors from actual working scripts
    ontology["proven_selectors"] = {
        "oj_select_single": {
            "label_locator": "page.locator('oj-label label', { hasText: labelText }).first()",
            "component_locator": "label.locator('xpath=ancestor::oj-select-single').first()",
            "arrow_locator": "selectSingle.locator('.oj-searchselect-arrow').first()",
            "open_method": "dispatchEvent(new MouseEvent('mousedown/mouseup/click', { bubbles: true }))",
            "filter_input": "selectSingle.locator('oj-input-text.oj-searchselect-filter input').first()",
            "commit_method": "filterInput.fill(value) + press('Enter') x3 with 300ms gaps",
            "verify_input": "selectSingle.locator('input[id$=\"|input\"]').first()",
            "source": "Confirmed in jobreq.spec.js, finaltestscript.spec.js, test1.spec.js, test2.spec.js"
        },
        "oj_c_progress_button_continue": {
            "locator": "page.locator('oj-c-progress-button[aria-label=\"Continue\"], oj-c-progress-button:has-text(\"Continue\")').first()",
            "click_method": "dispatchEvent(new CustomEvent('ojAction', { bubbles: true }))",
            "wait_after": "waitForFunction(() => !document.querySelector('.oj-progress-spinner'))",
            "source": "Confirmed in jobreq.spec.js, finaltestscript.spec.js, test1.spec.js"
        },
        "login": {
            "idcs_username": "#idcs-signin-basic-signin-form-username",
            "adf_username_role": "getByRole('textbox', { name: /user name/i })",
            "password": "input[type='password'] or getByRole('textbox', { name: /password/i })",
            "submit": "getByRole('button', { name: /sign in/i }) or press('Enter')",
            "wait_home": "page.waitForSelector('a:has-text(\"Home\")', { timeout: 180000 })",
            "source": "Confirmed in all 14 scripts"
        },
        "wizard_interactive_wait": {
            "method": "waitForFunction(() => Array.from(document.querySelectorAll('input')).some(i => i.offsetParent !== null && !i.disabled && !i.readOnly))",
            "source": "Confirmed in jobreq.spec.js, finaltestscript.spec.js"
        },
        "spinner_wait": {
            "method": "waitForFunction(() => !document.querySelector('.oj-progress-spinner') && !document.querySelector('[aria-busy=\"true\"]'))",
            "source": "Confirmed in test1.spec.js"
        },
        "adf_input_field": {
            "locator": "page.locator('input[aria-label=\"<FieldName>\"]')",
            "fill_method": "page.keyboard.type(value, { delay: 100 }) + press('Tab')",
            "source": "Confirmed in createGrade.spec.js"
        }
    }

    with open(ontology_path, "w", encoding="utf-8") as f:
        json.dump(ontology, f, indent=2)

    print(f"✅ Enriched ontology saved to {ontology_path}")
    return ontology


def print_report(patterns: dict, flows: list):
    """Print a human-readable analysis report."""
    print("\n" + "="*70)
    print("SCRIPT ANALYSIS REPORT")
    print("="*70)

    print(f"\n📋 TEST CASES ({len(flows)}):")
    for f in flows:
        print(f"  [{f['module']:20s}] {f['test_case']} ({f['file']})")

    print(f"\n🔗 URLS USED ({len(set(u['url'] for u in patterns.get('urls_used', [])))}):")
    for url in sorted(set(u['url'] for u in patterns.get('urls_used', []))):
        if 'oracle' in url.lower():
            print(f"  {url}")

    print(f"\n📦 oj-select-single DROPDOWN FIELDS (unique):")
    labels = sorted(set(d['label'] for d in patterns.get('dropdown_selects', [])))
    for label in labels:
        examples = [d['value'] for d in patterns['dropdown_selects'] if d['label'] == label]
        print(f"  '{label}' → e.g. {examples[:2]}")

    print(f"\n🔍 SEARCH SELECTS (Hiring Manager / Recruiter type):")
    for d in sorted(patterns.get('search_selects', []), key=lambda x: x['label']):
        print(f"  '{d['label']}' → '{d['value']}' ({d['file']})")

    print(f"\n🖱️ BUTTON CLICKS (unique):")
    unique_btns = sorted(set(b['label'] for b in patterns.get('button_clicks', [])))
    for btn in unique_btns:
        print(f"  '{btn}'")

    print(f"\n🧭 NAVIGATION LINKS (by frequency):")
    from collections import Counter
    link_counts = Counter(l['link'] for l in patterns.get('navigation_links', []))
    for link, count in link_counts.most_common():
        print(f"  '{link}' × {count}")

    print(f"\n🧙 WIZARD HEADINGS WAITED:")
    headings = sorted(set(h['heading'] for h in patterns.get('wizard_headings_waited', [])))
    for h in headings:
        print(f"  {h}")

    print(f"\n📝 ADF FIELD FILLS (aria-label):")
    for f in sorted(patterns.get('aria_label_fills', []), key=lambda x: x['field']):
        print(f"  input[aria-label='{f['field']}'] ← '{f['example_value']}'")

    print("\n" + "="*70)


def save_results(patterns: dict, flows: list, output_dir: str):
    """Save analysis results to JSON files."""
    os.makedirs(output_dir, exist_ok=True)

    # Save reusable flows
    flows_path = os.path.join(output_dir, "reusable_flows.json")
    with open(flows_path, "w", encoding="utf-8") as f:
        json.dump({"flows": flows, "total": len(flows)}, f, indent=2)
    print(f"✅ Saved {len(flows)} reusable flows to {flows_path}")

    # Save raw patterns
    patterns_path = os.path.join(output_dir, "extracted_patterns.json")
    with open(patterns_path, "w", encoding="utf-8") as f:
        json.dump(patterns, f, indent=2)
    print(f"✅ Saved extracted patterns to {patterns_path}")


if __name__ == "__main__":
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    scripts_dir = os.path.join(base_dir, "Anurag_testscripts")
    ontology_path = os.path.join(base_dir, "data", "ui_ontology.json")
    output_dir = os.path.join(base_dir, "data")

    # 1. Load all scripts
    scripts = load_scripts(scripts_dir)

    # 2. Extract patterns
    patterns = extract_patterns(scripts)

    # 3. Build reusable flows
    flows = build_reusable_flows(patterns, scripts)

    # 4. Print report
    print_report(patterns, flows)

    # 5. Enrich ontology with proven selectors
    enrich_ontology(patterns, ontology_path)

    # 6. Save results
    save_results(patterns, flows, output_dir)

    print("\n✅ Script analysis complete!")
    print(f"   - {len(flows)} reusable test flows catalogued")
    print(f"   - {len(set(d['label'] for d in patterns.get('dropdown_selects', [])))} unique dropdown fields identified")
    print(f"   - ui_ontology.json enriched with proven selectors")
