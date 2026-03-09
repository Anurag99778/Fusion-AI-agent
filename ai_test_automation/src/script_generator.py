"""
Script Generator with Self-Healing and Budget Guard.

Flow:
  1. Generate script from prompt (GPT-4o-mini, one-time LLM call)
  2. Run script with Playwright
  3. If FAIL → extract error + DOM snapshot → ask LLM to fix (self-heal)
  4. Repeat until PASS or budget ($0.50) exhausted
  5. Every LLM call tracked: input + output tokens → real $ cost
"""

from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage
from dotenv import load_dotenv
import os
import re
import subprocess
import sys

# ── PRICING (GPT-4o-mini, March 2025) ────────────────────────────
PRICE_INPUT_PER_1M  = 0.15   # $ per 1M input tokens
PRICE_OUTPUT_PER_1M = 0.60   # $ per 1M output tokens
BUDGET_LIMIT        = 0.50   # $ — stop if total cost exceeds this


def _calc_cost(in_tokens: int, out_tokens: int) -> float:
    return (in_tokens / 1_000_000) * PRICE_INPUT_PER_1M + \
           (out_tokens / 1_000_000) * PRICE_OUTPUT_PER_1M


class ScriptGenerator:
    def __init__(self, output_dir: str = None):
        load_dotenv()
        if not os.getenv("OPENAI_API_KEY"):
            raise ValueError("OPENAI_API_KEY is required in .env")

        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.output_dir = output_dir or os.path.join(
            base_dir, "scripts", "generated_tests"
        )
        os.makedirs(self.output_dir, exist_ok=True)

        self.llm = ChatOpenAI(model_name="gpt-4o-mini", temperature=0.1)
        self.total_cost  = 0.0
        self.total_in_tok  = 0
        self.total_out_tok = 0

    # ── INTERNAL: call LLM & track cost ─────────────────────────
    def _call_llm(self, messages: list, label: str = "LLM call") -> str | None:
        """
        Invoke the LLM, track tokens + cost, enforce budget.
        Returns the text content or None if budget exceeded.
        """
        if self.total_cost >= BUDGET_LIMIT:
            print(f"\n🚫 Budget limit ${BUDGET_LIMIT:.2f} already reached. "
                  f"Stopping before {label}.")
            return None

        response = self.llm.invoke(messages)

        # Extract token usage from response metadata
        usage      = response.response_metadata.get("token_usage", {})
        in_tokens  = usage.get("prompt_tokens", 0)
        out_tokens = usage.get("completion_tokens", 0)
        cost       = _calc_cost(in_tokens, out_tokens)

        self.total_in_tok  += in_tokens
        self.total_out_tok += out_tokens
        self.total_cost    += cost

        print(f"  💰 {label}: ${cost:.4f}  "
              f"(in={in_tokens:,} tok, out={out_tokens:,} tok)  │  "
              f"Running total: ${self.total_cost:.4f} / ${BUDGET_LIMIT:.2f}")

        if self.total_cost >= BUDGET_LIMIT:
            print(f"\n🚫 Budget limit ${BUDGET_LIMIT:.2f} reached after {label}. "
                  f"Stopping self-healing.")

        return response.content.strip()

    # ── INTERNAL: strip markdown fences from LLM response ────────
    @staticmethod
    def _clean_code(code: str) -> str:
        code = re.sub(r"^```[a-z]*\n?", "", code, flags=re.IGNORECASE)
        code = re.sub(r"\n?```$", "", code)
        return code.strip()

    # ── INTERNAL: save code to file ───────────────────────────────
    def _save(self, test_case_name: str, code: str) -> str:
        safe_name = re.sub(r"[^a-z0-9]+", "_",
                           test_case_name.lower()).strip("_")
        file_path = os.path.join(self.output_dir, f"{safe_name}.spec.js")
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(code)
        print(f"  ✍  Saved: {file_path}")
        return file_path

    # ── INTERNAL: run Playwright test, return (passed, output) ────
    def _run_playwright(self, script_path: str) -> tuple[bool, str]:
        """
        Run a single Playwright test file headlessly.
        Returns (True, stdout) on pass, (False, stderr+stdout) on fail.
        Uses shell=True on Windows so 'npx' (.cmd) is found correctly.
        Uses forward-slash relative path to avoid backslash regex issues.
        """
        script_name = os.path.basename(script_path)
        project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        print(f"  ▶  Running: npx playwright test {script_name}")

        # Convert to relative posix path (forward slashes) — avoids Windows
        # backslash being mis-read as regex escape by Playwright CLI
        rel_path = os.path.relpath(script_path, project_root).replace("\\", "/")
        cmd = f'npx playwright test "{rel_path}" --reporter=line --timeout=120000'

        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            shell=True,
            cwd=project_root,
            timeout=300,
            encoding="utf-8",
            errors="replace",
        )
        passed = result.returncode == 0
        output = (result.stdout + "\n" + result.stderr).strip()
        status = "✅ PASSED" if passed else "❌ FAILED"
        print(f"  {status}")
        if not passed:
            # Print last 20 lines of failure for visibility
            lines = output.splitlines()
            print("\n".join(lines[-20:]))
        return passed, output

    # ── PUBLIC: generate script (one LLM call) ───────────────────
    def generate_script(self, test_case_name: str, prompt_text: str) -> str | None:
        """
        Generate a Playwright script from the mega-prompt.
        Returns the saved file path or None if budget exceeded.
        """
        print(f"\n🤖 Generating script for: {test_case_name}")
        messages = [HumanMessage(content=prompt_text)]
        content = self._call_llm(messages, label="Script generation")
        if content is None:
            return None

        code = self._clean_code(content)
        return self._save(test_case_name, code)

    # ── PUBLIC: generate + run + self-heal ───────────────────────
    def generate_and_heal(
        self,
        test_case_name: str,
        prompt_text: str,
        max_heal_attempts: int = 3,
    ) -> dict:
        """
        Full hybrid pipeline:
          1. Generate script (1 LLM call)
          2. Run with Playwright
          3. If fail → self-heal (up to max_heal_attempts LLM calls)
          4. Stop if budget exceeded

        Returns a result dict with keys:
          status        : 'passed' | 'failed' | 'budget_exceeded'
          script_path   : path to final script
          attempts      : total Playwright runs
          total_cost    : $ spent
        """
        print(f"\n{'='*60}")
        print(f"  HYBRID PIPELINE: {test_case_name}")
        print(f"  Budget: ${BUDGET_LIMIT:.2f}  |  Model: gpt-4o-mini")
        print(f"{'='*60}")

        # ── STEP 1: Generate ──────────────────────────────────────
        script_path = self.generate_script(test_case_name, prompt_text)
        if script_path is None:
            return self._result("budget_exceeded", None, 0)

        # ── STEP 2: Run ───────────────────────────────────────────
        attempts = 1
        passed, output = self._run_playwright(script_path)
        if passed:
            return self._result("passed", script_path, attempts)

        # ── STEP 3: Self-heal loop ────────────────────────────────
        # Load current script code for context
        with open(script_path, "r", encoding="utf-8") as f:
            current_code = f.read()

        for attempt in range(1, max_heal_attempts + 1):
            print(f"\n🔧 Self-heal attempt {attempt}/{max_heal_attempts}")

            if self.total_cost >= BUDGET_LIMIT:
                print(f"🚫 Budget exhausted before heal attempt {attempt}. Stopping.")
                return self._result("budget_exceeded", script_path, attempts)

            # Build self-healing prompt
            heal_prompt = self._build_heal_prompt(
                test_case_name, current_code, output
            )
            messages = [HumanMessage(content=heal_prompt)]
            content = self._call_llm(messages, label=f"Self-heal #{attempt}")

            if content is None:
                # Budget exceeded during LLM call
                return self._result("budget_exceeded", script_path, attempts)

            # Save healed script
            healed_code = self._clean_code(content)
            script_path = self._save(
                f"{test_case_name}_healed_v{attempt}", healed_code
            )
            current_code = healed_code

            # Run healed script
            attempts += 1
            passed, output = self._run_playwright(script_path)

            if passed:
                print(f"\n✅ Self-healed and passing after {attempt} heal attempt(s)!")
                # Overwrite the original clean script with the fixed version
                final_path = self._save(test_case_name, healed_code)
                return self._result("passed", final_path, attempts)

        print(f"\n❌ Exhausted {max_heal_attempts} heal attempts. Script still failing.")
        return self._result("failed", script_path, attempts)

    # ── INTERNAL: build self-healing prompt ──────────────────────
    @staticmethod
    def _build_heal_prompt(test_case_name: str,
                           failing_code: str,
                           error_output: str) -> str:
        # Truncate error output to avoid token bloat
        error_trimmed = error_output[-3000:] if len(error_output) > 3000 else error_output

        return f"""You are an Oracle Fusion Playwright automation expert performing self-healing.

The following Playwright test script FAILED. Analyze the error and return a FIXED version.

=== TEST CASE ===
{test_case_name}

=== FAILING SCRIPT ===
{failing_code}

=== PLAYWRIGHT FAILURE OUTPUT ===
{error_trimmed}

=== SELF-HEALING RULES ===
1. Return ONLY the corrected JavaScript code — no markdown, no explanations.
2. Keep the same test structure (imports, test wrapper, logStep calls).
3. Common Oracle Fusion fixes:
   a. If "locator not found" → the label may have changed; try a nearby text or role
   b. If "timeout waiting for selector" → add waitForTimeout(5000) before that step
   c. If dropdown not committing → use selectRedwoodSelectSingle() with Enter x3 pattern
   d. If Continue button not responding → dispatch ojAction CustomEvent on oj-c-progress-button
   e. If login fails → try both #idcs-signin-basic-signin-form-username and getByRole('textbox')
4. Do NOT change working parts of the script — fix only what caused the failure.
5. Do NOT write raw XPath or brittle CSS — use the utility functions already imported.
"""

    # ── INTERNAL: build result dict ───────────────────────────────
    def _result(self, status: str, path: str | None, attempts: int) -> dict:
        print(f"\n{'─'*60}")
        print(f"  RESULT  : {status.upper()}")
        print(f"  Attempts: {attempts}")
        print(f"  Total Cost: ${self.total_cost:.4f}  "
              f"(in={self.total_in_tok:,} / out={self.total_out_tok:,} tokens)")
        print(f"{'─'*60}\n")
        return {
            "status": status,
            "script_path": path,
            "attempts": attempts,
            "total_cost": round(self.total_cost, 6),
            "total_input_tokens": self.total_in_tok,
            "total_output_tokens": self.total_out_tok,
        }
