import subprocess
import os
import json
import base64
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage
from dotenv import load_dotenv

class PlaywrightExecutor:
    def __init__(self, scripts_dir: str = "scripts/generated_tests"):
        self.scripts_dir = scripts_dir
        load_dotenv()
        self.llm = ChatOpenAI(model_name="gpt-4o", temperature=0.1)

    def execute_script(self, script_name: str, max_retries: int = 3) -> bool:
        """
        Executes a Playwright test script. If it fails, activates the self-healing loop.
        """
        script_path = os.path.join(self.scripts_dir, script_name)
        if not os.path.exists(script_path):
            print(f"Error: Script {script_path} not found.")
            return False

        for attempt in range(1, max_retries + 1):
            print(f"\n[Execution] Attempt {attempt}/{max_retries} for {script_name}...")
            
            # Run playwright test using subprocess
            # We use --reporter=json to capture structured output and failure logs
            report_file = os.path.join(self.scripts_dir, f"report_{script_name}.json")
            cmd = f"npx playwright test {script_path} --reporter=json > {report_file}"
            
            result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
            
            # Check if successful
            if result.returncode == 0:
                print(f"✅ Success! Script '{script_name}' executed perfectly.")
                return True
                
            print(f"❌ Failure detected on attempt {attempt}.")
            
            # Extract failure reason, DOM, and Screenshot path from the Playwright trace/report
            failure_details = self._extract_failure_details(report_file)
            
            if attempt < max_retries:
                print("Initiating Self-Healing MCP Loop...")
                self._heal_script(script_path, failure_details)
            else:
                print("Max retries reached. Self-healing failed.")
                return False

    def _extract_failure_details(self, report_file: str) -> dict:
        """
        In a full MCP setup, the MCP server would actively return the DOM and Screenshot.
        Here we mock the extraction of the error message from the Playwright JSON report.
        """
        details = {
            "error_message": "Unknown Error",
            "failed_locator": None,
            "dom_snapshot": "<html>... (Mocked DOM Capture) ...</html>"
        }
        
        if os.path.exists(report_file):
            try:
                with open(report_file, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    # Traverse Playwright JSON to find the exact error snippet
                    if 'errors' in data and len(data['errors']) > 0:
                        details["error_message"] = data['errors'][0]['message']
            except Exception as e:
                pass
                
        return details

    def _heal_script(self, script_path: str, failure_details: dict):
        """
        Sends the broken script + Playwright error + DOM back to GPT-4o to rewrite.
        """
        with open(script_path, 'r', encoding='utf-8') as f:
            original_code = f.read()
            
        healing_prompt = f"""You are an autonomous AI self-healing test agent.
The following Playwright test script failed during execution.

### THE ERROR:
{failure_details['error_message']}

### THE CURRENT SCRIPT:
```typescript
{original_code}
```

### INSTRUCTIONS:
1. Analyze the error message to identify which locator or action failed.
2. Rewrite ONLY the broken section of the code to fix the issue (e.g., updating a selector).
3. Return the ENTIRE updated valid TypeScript script, ready to be executed again.
4. Do NOT use markdown code blocks (```). Return raw TypeScript code.
"""
        print("Waiting for GPT-4o to generate fix...")
        message = HumanMessage(content=healing_prompt)
        response = self.llm.invoke([message])
        
        fixed_code = response.content.strip()
        
        # Clean markdown
        if fixed_code.startswith("```typescript"): fixed_code = fixed_code[13:]
        if fixed_code.startswith("```ts"): fixed_code = fixed_code[5:]
        if fixed_code.endswith("```"): fixed_code = fixed_code[:-3]
        
        with open(script_path, 'w', encoding='utf-8') as f:
            f.write(fixed_code.strip())
            
        print("🔧 Script successfully healed and overwritten. Ready for next attempt.")
