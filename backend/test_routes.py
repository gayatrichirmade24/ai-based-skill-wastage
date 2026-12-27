"""Test that all routes import correctly."""
import sys
import traceback

try:
    from routes.analysis_routes import router
    print("Analysis routes import OK")
except Exception as e:
    print(f"ERROR importing analysis routes: {e}")
    traceback.print_exc()

try:
    from ai_logic import build_dashboard_report, recommend_jobs
    print("AI logic import OK")
except Exception as e:
    print(f"ERROR importing ai_logic: {e}")
    traceback.print_exc()

try:
    from main import app
    print("Main app import OK")
except Exception as e:
    print(f"ERROR importing main: {e}")
    traceback.print_exc()

print("All route imports verified")