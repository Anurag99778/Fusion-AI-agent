"""
UI Ontology Loader for Oracle Fusion Redwood Automation Framework.

Loads the ui_ontology.json file and provides helper methods to:
  1. Format the ontology as a structured LLM prompt block
  2. Lookup utility functions for a given component/action
  3. Get Playwright strategies for a component
"""

import json
import os
from typing import Optional


class UIOnthology:
    """Loads and exposes the Oracle Fusion Redwood UI Action Ontology."""

    def __init__(self, ontology_path: Optional[str] = None):
        if ontology_path is None:
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            ontology_path = os.path.join(base_dir, "data", "ui_ontology.json")

        with open(ontology_path, "r", encoding="utf-8") as f:
            self._ontology = json.load(f)

        self.components = self._ontology.get("components", {})
        self.navigation = self._ontology.get("oracle_fusion_navigation", {})
        self.timing = self._ontology.get("timing_rules", {})
        self.healing_strategies = self._ontology.get("self_healing_strategies", [])

    def get_utility_function(self, component: str, action: str) -> Optional[str]:
        """Return the utility function signature for a given component and action."""
        comp = self.components.get(component)
        if comp and action in comp.get("actions", []):
            return comp.get("utility_function")
        return None

    def get_playwright_strategies(self, component: str) -> list:
        """Return the list of Playwright strategies for a component."""
        comp = self.components.get(component)
        return comp.get("playwright_strategy", []) if comp else []

    def as_prompt_block(self) -> str:
        """
        Format the ontology into a compact, LLM-ready prompt block.
        This is injected into the script generation prompt so GPT knows
        exactly which utility function to use for each UI interaction.
        """
        lines = [
            "=== UI ACTION ONTOLOGY (Oracle Fusion Redwood) ===",
            "Use ONLY these utility functions. NEVER write raw Playwright locators.",
            "",
            "COMPONENT          | ACTIONS            | UTILITY FUNCTION",
            "-------------------|--------------------|-----------------------------------------",
        ]

        for comp_name, comp in self.components.items():
            actions = ", ".join(comp.get("actions", []))
            utility = comp.get("utility_function", "N/A")
            lines.append(f"{comp_name:<19}| {actions:<18} | {utility}")

        lines += [
            "",
            "=== ORACLE FUSION NAVIGATION PATHS ===",
            f"Login URL pattern:        {self.navigation.get('login', {}).get('url_pattern', '')}",
            f"Home URL pattern:         {self.navigation.get('home', {}).get('url_pattern', '')}",
            f"Create Requisition URL:   {self.navigation.get('create_requisition', {}).get('url_pattern', '')}",
            "",
            "=== TIMING RULES (use these exact waits) ===",
        ]

        for rule, ms in self.timing.items():
            lines.append(f"  {rule}: {ms}ms")

        lines += [
            "",
            "=== SELF-HEALING PRIORITY ===",
        ]
        for i, strategy in enumerate(self.healing_strategies, 1):
            lines.append(f"  {i}. {strategy}")

        lines += [
            "",
            "=== SCRIPT GENERATION RULES ===",
            "1. Import only from './data/redwood_utilities' — never use raw Playwright selectors.",
            "2. Wrap ALL actions in the corresponding utility function from the ontology above.",
            "3. Add `await page.waitForTimeout(15000)` after each clickContinue() wizard step.",
            "4. Use logStep('...') before each major action for traceability.",
            "5. Wrap the entire test in try/catch and call attachScreenshot() on failure.",
            "6. Use exact utility function signatures from the ontology — do not invent new ones.",
        ]

        return "\n".join(lines)

    def get_navigation_info(self, page_name: str) -> dict:
        """Return navigation metadata for a known Oracle page."""
        return self.navigation.get(page_name, {})

    def get_wizard_steps(self) -> list:
        """Return the ordered wizard steps for Create Requisition."""
        return self.navigation.get("create_requisition", {}).get("wizard_steps", [])

    def summary(self) -> str:
        """Short summary of the ontology for logging."""
        return (
            f"UI Ontology loaded: {len(self.components)} components, "
            f"{len(self.navigation)} navigation paths, "
            f"{len(self.healing_strategies)} healing strategies."
        )
