import os
import sys
from dotenv import load_dotenv

# Ensure src/ is on the path regardless of where the script is run from
_src_dir = os.path.dirname(os.path.abspath(__file__))
if _src_dir not in sys.path:
    sys.path.insert(0, _src_dir)

from ui_ontology import UIOnthology


class PromptBuilder:
    def __init__(self, utils_path: str = None):
        load_dotenv()

        # Resolve paths relative to project root
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

        if utils_path is None:
            utils_path = os.path.join(base_dir, "data", "redwood_utilities.js")

        self.utils_path = utils_path
        self.utilities_code = self._load_utilities()

        # Load Oracle credentials from .env
        self.oracle_url  = os.getenv("ORACLE_BASE_URL",  "https://example.oracle.com")
        self.oracle_user = os.getenv("ORACLE_USERNAME",  "test_user")
        self.oracle_pass = os.getenv("ORACLE_PASSWORD",  "test_pass")

        # Load UI Ontology
        self.ontology = UIOnthology()
        print(self.ontology.summary())

    def _load_utilities(self) -> str:
        if os.path.exists(self.utils_path):
            with open(self.utils_path, "r", encoding="utf-8") as f:
                return f.read()
        return "// No utility functions provided."

    def build_prompt(self, test_case_name: str, steps: list, context: str) -> str:
        """
        Builds the full LLM prompt combining:
        - Oracle credentials
        - Test case steps
        - RAG-retrieved navigation context
        - UI Action Ontology (component → utility function map)
        - Redwood utility library code
        - Generation rules
        """
        steps_text = "\n".join([f"{i+1}. {step}" for i, step in enumerate(steps)])
        ontology_block = self.ontology.as_prompt_block()
        wizard_steps = "\n".join(
            [f"  - {s}" for s in self.ontology.get_wizard_steps()]
        )

        prompt = f"""You are an elite Playwright automation engineer specializing in Oracle Fusion Redwood applications.
Your goal is to generate a fully functional, robust Playwright JavaScript test script (.spec.js) for the test case below.

---
### ORACLE ENVIRONMENT CREDENTIALS
- BASE_URL : {self.oracle_url}
- USERNAME : {self.oracle_user}
- PASSWORD : {self.oracle_pass}

---
### TEST CASE: {test_case_name}

{steps_text}

---
### ORACLE NAVIGATION CONTEXT (from RAG knowledge base)
{context}

---
### REQUISITION WIZARD STEPS (in order)
{wizard_steps}

---
{ontology_block}

---
### REDWOOD UTILITY LIBRARY (import and use these functions)
All utility functions are available from `./data/redwood_utilities`:

```javascript
{self.utilities_code}
```

---
### GENERATION RULES
1. Return ONLY raw valid JavaScript code. No markdown code fences. No explanations.
2. Start with these exact imports:
   ```
   import {{ test, expect }} from '@playwright/test';
   import {{ oracleLogin, navigateToModule, redwoodClick, redwoodInput,
            redwoodDropdown, redwoodSearchDropdown, clickContinue,
            selectRedwoodSelectSingle, assertSuccess,
            attachScreenshot, logStep }} from '../data/redwood_utilities';
   ```
3. Wrap the test in: `test('{test_case_name}', async ({{ page, testInfo }}) => {{ ... }});`
4. Use `logStep('...')` before each major action.
5. Use `await page.waitForTimeout(15000)` after every `clickContinue()` call.
6. NEVER write raw Playwright locators for Redwood components — use the utility functions.
7. For any missing data, choose any valid visible option and continue.
8. Wrap the test body in try/catch and call `attachScreenshot(page, testInfo, 'failure')` on error.
9. Use `oracleLogin(page, BASE_URL, USERNAME, PASSWORD)` for the login step.
"""
        return prompt
