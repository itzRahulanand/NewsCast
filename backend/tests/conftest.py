import pytest

from app.services import url_guard

PUBLIC_IP = "93.184.215.14"


@pytest.fixture
def fake_dns(monkeypatch: pytest.MonkeyPatch) -> dict[str, list[str]]:
    """Resolve hostnames from a dict instead of the network; unknown hosts are public."""
    table: dict[str, list[str]] = {}

    async def resolve(host: str) -> list[str]:
        return table.get(host, [PUBLIC_IP])

    monkeypatch.setattr(url_guard, "resolve", resolve)
    return table
