"""Cloudflare D1 database client wrapper for Pyodide Python Workers."""

from typing import Any, Dict, List, Optional, Sequence, Tuple, Union


def _normalize_py(val: Any) -> Any:
    """Recursively convert Pyodide JsNull/JsUndefined sentinels to Python None."""
    if val is None or type(val).__name__ in ("JsNull", "JsUndefined"):
        return None
    if isinstance(val, dict):
        return {k: _normalize_py(v) for k, v in val.items()}
    if isinstance(val, list):
        return [_normalize_py(v) for v in val]
    return val


def _to_python(obj: Any) -> Any:
    """Convert a Pyodide JsProxy object to native Python types if applicable."""
    if obj is None:
        return None
    if hasattr(obj, "to_py"):
        obj = obj.to_py()
    return _normalize_py(obj)


class D1Client:
    """Async wrapper around a Cloudflare D1 database binding."""

    def __init__(self, db_binding: Any) -> None:
        self.db = db_binding

    def _prepare(self, sql: str, params: Optional[Sequence[Any]] = None) -> Any:
        """Prepare a D1 statement and bind positional parameters."""
        stmt = self.db.prepare(sql)
        if params:
            stmt = stmt.bind(*params)
        return stmt

    async def execute(self, sql: str, params: Optional[Sequence[Any]] = None) -> Dict[str, Any]:
        """Execute a SELECT query and return a dict containing 'results' and 'meta'."""
        stmt = self._prepare(sql, params)
        raw = await stmt.all()
        data = _to_python(raw)
        if isinstance(data, dict):
            return data
        return {"results": list(data) if data else []}

    async def first(self, sql: str, params: Optional[Sequence[Any]] = None) -> Optional[Dict[str, Any]]:
        """Execute a query and return the first row as a dict, or None."""
        stmt = self._prepare(sql, params)
        raw = await stmt.first()
        data = _to_python(raw)
        return data if isinstance(data, dict) else None

    async def run(self, sql: str, params: Optional[Sequence[Any]] = None) -> Dict[str, Any]:
        """Execute an INSERT, UPDATE, or DELETE statement."""
        stmt = self._prepare(sql, params)
        raw = await stmt.run()
        data = _to_python(raw)
        return data if isinstance(data, dict) else {"success": True}

    async def batch(
        self,
        statements: List[Union[str, Tuple[str, Optional[Sequence[Any]]]]],
    ) -> List[Dict[str, Any]]:
        """Execute multiple statements in a single D1 transaction batch."""
        prepared = []
        for item in statements:
            if isinstance(item, str):
                prepared.append(self._prepare(item))
            else:
                sql, params = item
                prepared.append(self._prepare(sql, params))
        raw_results = await self.db.batch(prepared)
        converted = _to_python(raw_results)
        return list(converted) if converted else []


def get_db(env: Any) -> D1Client:
    """Create a D1Client from the Worker env binding."""
    return D1Client(env.DB)
