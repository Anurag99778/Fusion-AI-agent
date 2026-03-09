import os
import asyncio
import traceback
from dotenv import load_dotenv
from langchain_openai import ChatOpenAI
from langchain_core.tools import tool
from langchain_core.messages import trim_messages
from langgraph.prebuilt import create_react_agent
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from langchain_mcp_adapters.tools import load_mcp_tools

load_dotenv()

# ── BUDGET GUARD ─────────────────────────────────────────────────────────────
BUDGET_LIMIT_USD = 0.50
GPT4O_MINI_INPUT_COST_PER_1M  = 0.15   # $ per 1M input tokens
GPT4O_MINI_OUTPUT_COST_PER_1M = 0.60   # $ per 1M output tokens

class BudgetExceededError(Exception):
    pass

class CostTracker:
    def __init__(self):
        self.total_input_tokens  = 0
        self.total_output_tokens = 0

    def add(self, input_tokens: int, output_tokens: int):
        self.total_input_tokens  += input_tokens
        self.total_output_tokens += output_tokens

    @property
    def total_cost_usd(self) -> float:
        return (
            self.total_input_tokens  / 1_000_000 * GPT4O_MINI_INPUT_COST_PER_1M +
            self.total_output_tokens / 1_000_000 * GPT4O_MINI_OUTPUT_COST_PER_1M
        )

    def check_budget(self):
        cost = self.total_cost_usd
        print(f"  💰 Running cost: ${cost:.4f}  (in={self.total_input_tokens} tok, out={self.total_output_tokens} tok)")
        if cost >= BUDGET_LIMIT_USD:
            raise BudgetExceededError(
                f"⛔ Budget limit of ${BUDGET_LIMIT_USD:.2f} reached! "
                f"Total spent: ${cost:.4f}. Stopping agent to protect your API credits."
            )

cost_tracker = CostTracker()

# ── COST OPTIMIZATION 3: Only the tools we will actually use ──────────────────
ALLOWED_TOOLS = {
    "playwright_navigate",
    "playwright_fill",
    "playwright_click",
    "playwright_press_key",
    "playwright_evaluate",
    "playwright_get_visible_html",
    "playwright_get_visible_text",
    "playwright_screenshot",
}

@tool
def append_to_script(code: str) -> str:
    """Appends a VERIFIED, WORKING Playwright TypeScript code line to the final test script file.
    Only call this after the MCP action succeeded. Pass the exact Playwright TS snippet."""
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    target_dir = os.path.join(base_dir, "scripts", "generated_tests")
    os.makedirs(target_dir, exist_ok=True)
    out_path = os.path.join(target_dir, "tc01_agentic_mcp.spec.js")
    with open(out_path, "a", encoding="utf-8") as f:
        f.write(code + "\n")
    print(f"  ✍ Appended to script: {code[:80]}...")
    return "Code appended successfully to tc01_agentic_mcp.spec.js"


async def run_agent(prompt_text: str):
    print("Starting Playwright True Agentic MCP Server...")

    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    node_path = os.path.join(
        base_dir, "node_modules", "@executeautomation",
        "playwright-mcp-server", "dist", "index.js"
    )
    server_params = StdioServerParameters(
        command="node",
        args=[node_path],
        env=os.environ.copy()
    )

    try:
        async with stdio_client(server_params) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()
                print("Connected to Playwright MCP via STDIO!")

                # Load ALL tools then filter to only what we need
                all_mcp_tools = await load_mcp_tools(session)
                filtered_tools = [t for t in all_mcp_tools if t.name in ALLOWED_TOOLS]

                from langchain_core.tools import StructuredTool

                def make_safe_tools(tools):
                    """Re-wrap each MCP tool as a plain StructuredTool (response_format='content').
                    This does two things:
                    1. Removes the 'content_and_artifact' response format requirement that
                       causes ToolNode to reject plain string returns.
                    2. Catches exceptions and returns them as error strings so GPT-4o
                       can self-heal instead of crashing the agent.
                    """
                    safe = []
                    for t in tools:
                        original_ainvoke = t.ainvoke
                        tool_name = t.name
                        tool_desc = t.description
                        tool_schema = t.args_schema

                        async def _safe_run(*args,
                                            _orig=original_ainvoke,
                                            _name=tool_name,
                                            **kwargs):
                            try:
                                result = await _orig(kwargs or (args[0] if args else {}))
                                # MCP tools return list of dicts; flatten to plain text
                                if isinstance(result, list):
                                    parts = []
                                    for item in result:
                                        if isinstance(item, dict):
                                            parts.append(item.get("text", str(item)))
                                        else:
                                            parts.append(str(item))
                                    return "\n".join(parts)
                                return str(result)
                            except Exception as e:
                                return (
                                    f"[TOOL ERROR - {_name}] {type(e).__name__}: "
                                    f"{str(e)[:400]}\n"
                                    f"Use playwright_get_visible_html to inspect DOM "
                                    f"and retry with a different selector/approach."
                                )

                        safe.append(StructuredTool(
                            name=tool_name,
                            description=tool_desc,
                            args_schema=tool_schema,
                            coroutine=_safe_run,
                            response_format="content",   # accepts plain strings
                        ))
                    return safe

                # COST OPTIMIZATION 3: use safe-wrapped filtered tools + our custom appender
                all_tools = make_safe_tools(filtered_tools) + [append_to_script]
                print(f"Loaded {len(all_tools)} tools (filtered from {len(all_mcp_tools)}). Booting Agent...")

                # COST OPTIMIZATION 1: gpt-4o-mini instead of gpt-4o
                llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)

                system_message = (
                    "You are an elite Playwright automation engineer for Oracle Fusion Redwood UI.\n\n"

                    "=== CRITICAL ORACLE JET (OJET) ARCHITECTURE KNOWLEDGE ===\n"
                    "The ENTIRE Oracle Fusion Redwood UI is built on Oracle JET (OJET) web components.\n"
                    "ALL input fields, dropdowns, and buttons are wrapped inside custom HTML tags like:\n"
                    "  oj-input-text, oj-select-single, oj-button, oj-c-progress-button, oj-label\n"
                    "The real <input>/<button> elements inside these tags may be HIDDEN or in SHADOW DOM.\n"
                    "NEVER use playwright_fill or playwright_click on hidden inputs - they WILL timeout!\n\n"

                    "=== CORRECT STRATEGY FOR OJET INTERACTIONS ===\n"
                    "TEXT INPUTS (username, password, search): Use playwright_evaluate with JS:\n"
                    "  document.querySelector('oj-input-text input, input[name=\"userid\"]').value = 'VALUE'\n"
                    "  Then playwright_press_key 'Tab' or 'Enter' to trigger the change event.\n\n"
                    "DROPDOWNS (oj-select-single): Use playwright_evaluate to click the arrow first,\n"
                    "  then type the filter value and press Enter.\n\n"
                    "BUTTONS (oj-button): Use playwright_evaluate to .click() the inner button element.\n\n"
                    "WAITS: Redwood pages take 10-20 seconds after navigation. Use playwright_evaluate\n"
                    "  to check document.readyState === 'complete' before interacting.\n\n"

                    "=== AGENT RULES ===\n"
                    "1. Execute test steps ONE AT A TIME.\n"
                    "2. After EVERY successful action, call `append_to_script` with verified Playwright TS code.\n"
                    "3. Do NOT call playwright_screenshot unless an action fails - it costs tokens.\n"
                    "4. On failure, call playwright_get_visible_html first to inspect DOM cheaply, then retry.\n"
                    "5. Never stop early. If a field value is missing, pick any valid visible option.\n"
                    "6. First call: append_to_script with the test boilerplate import header.\n"
                )

                agent = create_react_agent(llm, tools=all_tools, prompt=system_message)

                final_instruction = (
                    f"Execute this full Oracle test case now, step by step, in the live browser.\n\n"
                    f"{prompt_text}"
                )

                print("\n── Agent is now interacting with the live browser ──\n")

                # COST OPTIMIZATION 4: trim message history to last 6 messages
                # to prevent the growing conversation from exploding token count
                config = {
                    "recursion_limit": 120,
                    "configurable": {}
                }

                msg_count = 0
                budget_hit = False
                async for event in agent.astream(
                    {"messages": [("user", final_instruction)]},
                    stream_mode="values",
                    config=config
                ):
                    if "messages" in event and event["messages"]:
                        last_msg = event["messages"][-1]
                        if hasattr(last_msg, 'content') and last_msg.content:
                            msg_count += 1
                            role = getattr(last_msg, 'type', 'msg')
                            content_preview = str(last_msg.content)[:200]
                            print(f"[{role.upper()}] {content_preview}\n")

                        # ── BUDGET TRACKING ───────────────────────────────────
                        usage = getattr(last_msg, 'usage_metadata', None)
                        if usage:
                            in_tok  = usage.get('input_tokens',  0)
                            out_tok = usage.get('output_tokens', 0)
                            cost_tracker.add(in_tok, out_tok)
                            cost = cost_tracker.total_cost_usd
                            print(f"  💰 Running cost: ${cost:.4f}  "
                                  f"(in={cost_tracker.total_input_tokens} tok, "
                                  f"out={cost_tracker.total_output_tokens} tok)")
                            # Graceful budget stop: set flag and break the stream loop
                            # (avoids crashing the anyio TaskGroup)
                            if cost >= BUDGET_LIMIT_USD:
                                print(f"\n⛔ Budget limit of ${BUDGET_LIMIT_USD:.2f} reached! "
                                      f"Stopping gracefully. Spent: ${cost:.4f}")
                                budget_hit = True
                                break

                if budget_hit:
                    print("  Partial script saved to scripts/generated_tests/tc01_agentic_mcp.spec.js")
                else:
                    print(f"\n✅ Agent finished! Total cost: ${cost_tracker.total_cost_usd:.4f}")
                    print("   Check scripts/generated_tests/tc01_agentic_mcp.spec.js")

    except BudgetExceededError as e:
        print(f"\n{e}")
        print(f"  Partial script saved to scripts/generated_tests/tc01_agentic_mcp.spec.js")
    except Exception as e:
        traceback.print_exc()
        print(f"\nAgent failed: {e}")


if __name__ == "__main__":
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    prompt_path = os.path.join(base_dir, "prompt.md")
    with open(prompt_path, "r", encoding="utf-8") as f:
        prompt_content = f.read()

    # Clear any previous partial output script before a fresh run
    out_dir = os.path.join(base_dir, "scripts", "generated_tests")
    out_file = os.path.join(out_dir, "tc01_agentic_mcp.spec.js")
    if os.path.exists(out_file):
        os.remove(out_file)
        print("Cleared previous script output.")

    asyncio.run(run_agent(prompt_content))
