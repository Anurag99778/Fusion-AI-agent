import pandas as pd
import json

class ExcelParser:
    def __init__(self, file_path: str):
        self.file_path = file_path

    def parse(self):
        """
        Reads the Excel file and extracts test cases and their respective steps.
        Converts the data into structured JSON format.
        """
        try:
            print(f"Reading Excel file from {self.file_path}...")
            df = pd.read_excel(self.file_path)
            
            # Ensure required columns exist
            if 'Test Case' not in df.columns or 'Steps' not in df.columns:
                raise ValueError("Excel file must contain 'Test Case' and 'Steps' columns.")

            test_cases = []
            
            # Parse row by row, assuming Steps Column contains a multi-line string
            for index, row in df.iterrows():
                test_case_name = str(row['Test Case'])
                steps_cell = str(row['Steps'])
                
                # Split step cell by newline and clean up empty lines
                steps = [step.strip() for step in steps_cell.split('\n') if step.strip()]
                
                test_cases.append({
                    "test_case": test_case_name,
                    "steps": steps
                })
            
            print(f"Successfully extracted {len(test_cases)} test cases.")
            return test_cases
            
        except Exception as e:
            print(f"Error reading Excel file: {e}")
            return []

    def export_to_json(self, output_path: str):
        test_cases = self.parse()
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(test_cases, f, indent=4)
        print(f"Exported test cases to {output_path}")
        return test_cases
