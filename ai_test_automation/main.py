from src.excel_parser import ExcelParser
import json
import os

def phase_1():
    print("--- Phase 1: Data Ingestion ---")
    
    # Check if the excel file exists
    if not os.path.exists('data/testcases_v2.xlsx'):
        print("Excel file not found. Please run create_dummy_excel.py first.")
        return

    parser = ExcelParser('data/testcases_v2.xlsx')
    test_cases = parser.parse()
    
    print("\nParsed JSON Output:")
    print(json.dumps(test_cases, indent=2))
    return test_cases

from src.embedding_generator import EmbeddingGenerator
from src.retriever import Retriever

def phase_2():
    print("\n--- Phase 2: Knowledge Base Creation ---")
    
    docs_dir = "data/navigation_docs"
    db_dir = "embeddings/chroma_db_v3"
    
    generator = EmbeddingGenerator(docs_dir=docs_dir, persist_directory=db_dir)
    generator.generate_and_store_embeddings()

def phase_3(test_cases):
    print("\n--- Phase 3: Context Retrieval ---")
    db_dir = "embeddings/chroma_db_v3"
    retriever = Retriever(db_dir=db_dir)
    
    # Run retrieval for the first test case merely to demonstrate the POC logs
    first_test_case = test_cases[0]
    print(f"Retrieving context for Test Case: {first_test_case['test_case']}")
    retrieved_context = retriever.retrieve_context(first_test_case['steps'])
    
    return first_test_case, retrieved_context

from src.prompt_builder import PromptBuilder
from src.script_generator import ScriptGenerator
from src.playwright_executor import PlaywrightExecutor

def phase_4_and_5(test_case, context):
    print("\n--- Phase 4: Prompt Construction ---")
    builder = PromptBuilder()
    final_prompt = builder.build_prompt(
        test_case["test_case"], test_case["steps"], context
    )
    print("\n[LOG] Final Prompt Built. Excerpt:")
    print(final_prompt[:300] + "\n... (truncated)\n")

    print("\n--- Phase 5, 7 & 8: Script Generation + Execution + Self-Healing ---")
    print(f"    Budget limit: $0.50  |  Model: gpt-4o-mini")
    print(f"    Max self-heal attempts: 3\n")

    generator = ScriptGenerator()
    try:
        result = generator.generate_and_heal(
            test_case_name    = test_case["test_case"],
            prompt_text       = final_prompt,
            max_heal_attempts = 3,
        )

        print(f"\n{'='*60}")
        print(f"  PIPELINE COMPLETE")
        print(f"  Status       : {result['status'].upper()}")
        print(f"  Script       : {result['script_path']}")
        print(f"  Run attempts : {result['attempts']}")
        print(f"  Total cost   : ${result['total_cost']:.4f}")
        print(f"{'='*60}\n")

    except Exception as e:
        print(f"Pipeline Error: {e}")

if __name__ == "__main__":
    test_cases_json = phase_1()
    phase_2()
    if test_cases_json:
        target_tc, context = phase_3(test_cases_json)
        phase_4_and_5(target_tc, context)
