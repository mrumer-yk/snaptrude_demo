from fastapi.testclient import TestClient

from app.main import app
from seed import main as seed_database


def main():
  seed_database()
  client = TestClient(app)

  login = client.post(
    "/api/auth/login",
    json={"email": "pilot@snaptrude.test", "password": "demo123"},
  )
  assert login.status_code == 200, login.text
  firm = login.json()["firm"]

  dashboard = client.get(f"/api/firms/{firm['id']}/dashboard")
  assert dashboard.status_code == 200, dashboard.text
  dashboard_payload = dashboard.json()
  assert dashboard_payload["firm"]["name"] == "ArcWorks Studio"
  assert len(dashboard_payload["documents"]) >= 3
  assert len(dashboard_payload["memories"]) >= 5

  retrieval = client.post(
    f"/api/firms/{firm['id']}/memory/retrieve",
    json={
      "task": "program_generation",
      "projectType": "school",
      "query": "Generate a school program template with classroom area rules.",
    },
  )
  assert retrieval.status_code == 200, retrieval.text
  assert "classroom_average_area" in retrieval.json()["memoryKeysUsed"]

  agent = client.post(
    f"/api/firms/{firm['id']}/agents/program/run",
    json={
      "prompt": "Create a Snaptrude-ready school program.",
      "projectType": "school",
    },
  )
  assert agent.status_code == 200, agent.text
  assert agent.json()["handoff"]["artifactsCreated"][0]["type"] == "program_template"

  print("Python backend smoke test passed.")
  print(f"Firm: {firm['name']}")
  print("Memories retrieved:", ", ".join(retrieval.json()["memoryKeysUsed"][:5]))


if __name__ == "__main__":
  main()

