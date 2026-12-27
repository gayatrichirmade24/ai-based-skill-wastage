"""
Evaluate project accuracy using labelled test data.

This script measures the implemented system, not sample/manual percentages:
- Skill extraction precision, recall, F1, and exact-match accuracy
- ATS category accuracy
- Career recommendation top-1 accuracy
- Skill wastage category accuracy
- Job fit category accuracy
"""

from __future__ import annotations

import json
from pathlib import Path
from statistics import mean

from ai_logic import infer_role_skills, match_skills, recommend_jobs
from ats_scorer import calculate_ats_score
from scoring_model import calculate_job_fit_score, calculate_skill_wastage_score
from skill_extractor import extract_skills


BASE_DIR = Path(__file__).resolve().parent
TESTDATA_PATH = BASE_DIR / "testdata" / "accuracy_testdata.json"


def load_testdata() -> dict:
    with TESTDATA_PATH.open("r", encoding="utf-8") as file:
        return json.load(file)


def ats_category(score: float | None) -> str:
    if score is None:
        return "No JD"
    if score >= 75:
        return "Strong"
    if score >= 50:
        return "Moderate"
    return "Weak"


def wastage_category(score: float) -> str:
    if score <= 30:
        return "Good"
    if score <= 60:
        return "Moderate"
    return "High"


def fit_category(score: float) -> str:
    if score >= 80:
        return "Strong"
    if score >= 55:
        return "Medium"
    return "Weak"


def percent(value: float) -> float:
    return round(value * 100, 2)


def evaluate_skill_extraction(cases: list[dict]) -> dict:
    rows = []
    precision_values = []
    recall_values = []
    f1_values = []
    exact_matches = 0

    for case in cases:
        expected = set(case["expected_skills"])
        predicted = set(extract_skills(case["text"]))
        true_positive = len(expected & predicted)
        false_positive = len(predicted - expected)
        false_negative = len(expected - predicted)

        precision = true_positive / (true_positive + false_positive) if predicted else 0
        recall = true_positive / (true_positive + false_negative) if expected else 0
        f1 = (2 * precision * recall / (precision + recall)) if precision + recall else 0
        exact = expected == predicted

        precision_values.append(precision)
        recall_values.append(recall)
        f1_values.append(f1)
        exact_matches += int(exact)
        rows.append({
            "id": case["id"],
            "expected": sorted(expected),
            "predicted": sorted(predicted),
            "precision": percent(precision),
            "recall": percent(recall),
            "f1": percent(f1),
            "exact": exact,
        })

    return {
        "feature": "Skill Extraction",
        "cases": len(cases),
        "accuracy_metric": "Average F1",
        "accuracy": percent(mean(f1_values)),
        "precision": percent(mean(precision_values)),
        "recall": percent(mean(recall_values)),
        "exact_match_accuracy": percent(exact_matches / len(cases)),
        "rows": rows,
    }


def evaluate_ats(cases: list[dict]) -> dict:
    rows = []
    correct = 0

    for case in cases:
        result = calculate_ats_score(case["resume"], case["job_description"])
        score = result.get("atsScore")
        predicted = ats_category(score)
        expected = case["expected_category"]
        is_correct = predicted == expected
        correct += int(is_correct)
        rows.append({
            "id": case["id"],
            "score": score,
            "expected": expected,
            "predicted": predicted,
            "correct": is_correct,
        })

    return {
        "feature": "ATS Score Category",
        "cases": len(cases),
        "accuracy_metric": "Category Accuracy",
        "accuracy": percent(correct / len(cases)),
        "rows": rows,
    }


def evaluate_recommendations(cases: list[dict]) -> dict:
    rows = []
    correct = 0

    for case in cases:
        recommended = recommend_jobs(case["skills"])
        predicted = recommended[0]["role"] if recommended else ""
        expected = case["expected_top_role"]
        is_correct = predicted == expected
        correct += int(is_correct)
        rows.append({
            "id": case["id"],
            "expected": expected,
            "predicted": predicted,
            "match_percent": recommended[0].get("match_percent") if recommended else 0,
            "correct": is_correct,
        })

    return {
        "feature": "Career Recommendation",
        "cases": len(cases),
        "accuracy_metric": "Top-1 Accuracy",
        "accuracy": percent(correct / len(cases)),
        "rows": rows,
    }


def evaluate_scoring(cases: list[dict]) -> tuple[dict, dict]:
    wastage_rows = []
    fit_rows = []
    wastage_correct = 0
    fit_correct = 0

    for case in cases:
        role_skills = infer_role_skills(case["current_role"])
        matched = match_skills(case["resume_skills"], role_skills)
        wastage_score = calculate_skill_wastage_score(
            case["resume_skills"],
            matched,
            case["current_role"],
        )
        fit_score = calculate_job_fit_score(role_skills, matched)

        predicted_wastage = wastage_category(wastage_score)
        expected_wastage = case["expected_wastage_category"]
        predicted_fit = fit_category(fit_score)
        expected_fit = case["expected_fit_category"]

        wastage_is_correct = predicted_wastage == expected_wastage
        fit_is_correct = predicted_fit == expected_fit
        wastage_correct += int(wastage_is_correct)
        fit_correct += int(fit_is_correct)

        wastage_rows.append({
            "id": case["id"],
            "score": wastage_score,
            "expected": expected_wastage,
            "predicted": predicted_wastage,
            "correct": wastage_is_correct,
        })
        fit_rows.append({
            "id": case["id"],
            "score": fit_score,
            "expected": expected_fit,
            "predicted": predicted_fit,
            "correct": fit_is_correct,
        })

    wastage_result = {
        "feature": "Skill Wastage Score",
        "cases": len(cases),
        "accuracy_metric": "Category Accuracy",
        "accuracy": percent(wastage_correct / len(cases)),
        "rows": wastage_rows,
    }
    fit_result = {
        "feature": "Job Fit Score",
        "cases": len(cases),
        "accuracy_metric": "Category Accuracy",
        "accuracy": percent(fit_correct / len(cases)),
        "rows": fit_rows,
    }
    return wastage_result, fit_result


def print_table(results: list[dict]) -> None:
    print("\nFEATURE ACCURACY SUMMARY")
    print("| Feature | Test Cases | Metric | Accuracy |")
    print("|---|---:|---|---:|")
    for result in results:
        print(
            f"| {result['feature']} | {result['cases']} | "
            f"{result['accuracy_metric']} | {result['accuracy']}% |"
        )

    overall = round(mean(result["accuracy"] for result in results), 2)
    print(f"\nOverall average feature accuracy: {overall}%")


def main() -> None:
    data = load_testdata()

    skill_result = evaluate_skill_extraction(data["skill_extraction"])
    ats_result = evaluate_ats(data["ats"])
    rec_result = evaluate_recommendations(data["recommendations"])
    wastage_result, fit_result = evaluate_scoring(data["scoring"])

    results = [skill_result, ats_result, rec_result, wastage_result, fit_result]
    print_table(results)

    print("\nDETAILED RESULTS")
    for result in results:
        print(f"\n{result['feature']}")
        for row in result["rows"]:
            print(row)


if __name__ == "__main__":
    main()
