import pandas as pd
import os

def create_mock_excel():
    steps_text = """Login (Oracle IDCS): Go to Base_URL
Fill Username & Password
Click Login
Wait for Oracle Fusion Home link visible
Go to Create Requisition: fscmUI/redwood/recruiting-hiring/requisition/create
Wait for wizard to be interactive (inputs enabled & not readonly).
Wizard Steps (use these exact labels/values): Create Requisition Using → Job → then Job → Account Executive
Basic Info → continue
Hiring Manager → Wendy Flynn → then Recruiter → Conrad Recruiter
Requisition Structure → Recruiting Type → Professional
Details → continue (ensure page fully rendered)
Work Requirements → continue (ensure page fully rendered)
Posting Description → continue
Offer Info → continue
Attachments → continue
Configuration: Candidate Selection Process → Supremo Candidate Selection Process
External Application Flow → External Apply Flow Simplified
Prescreening Questions → continue
Interview Questionnaires → continue
Background Checks → continue
Submit → click Submit → assert success"""

    data = [
        {"Test Case": "TC01 Create job requisition", "Steps": steps_text},
        {"Test Case": "TC02 Hire Employee", "Steps": "Navigate to My Client Groups\nClick New Person\nClick Hire an Employee\nEnter Personal Details\nSave"}
    ]
    
    df = pd.DataFrame(data)
    os.makedirs('data', exist_ok=True)
    df.to_excel('data/testcases_v2.xlsx', index=False)
    print("Dummy test cases created at data/testcases_v2.xlsx")

if __name__ == "__main__":
    create_mock_excel()
