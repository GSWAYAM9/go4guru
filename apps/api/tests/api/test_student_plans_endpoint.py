"""Public student pricing endpoint (ADR-029)."""

from __future__ import annotations

from httpx import AsyncClient


async def test_student_plans_are_public_and_hide_vendor_costs(async_client: AsyncClient) -> None:
    response = await async_client.get("/api/v1/billing/student-plans")
    assert response.status_code == 200
    body = response.json()
    assert body["credits_per_lesson"] == 150
    assert [p["monthly_credits"] for p in body["plans"]] == [1500, 2400, 3600]
    assert body["free_plan"]["signup_credits"] == 200
    assert "estimated_cost_inr" not in response.text
    assert "credit_cost_ceiling" not in response.text
