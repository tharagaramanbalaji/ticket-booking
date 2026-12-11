import math
from typing import Annotated, Any

from pydantic import Field
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.core.schemas import RequestModel, ResponseModel


class PageParams(RequestModel):
    # The upper limit keeps the row offset within what PostgreSQL accepts.
    page: Annotated[int, Field(ge=1, le=1_000_000_000)] = 1
    page_size: Annotated[int, Field(ge=1, le=100)] = 20


class Page[Item](ResponseModel):
    items: list[Item]
    page: int
    page_size: int
    total: int
    total_pages: int


def paginate(session: Session, query: Select[Any], params: PageParams) -> dict[str, Any]:
    """Run one page of an ordered query and describe where it sits in the full result."""
    total = session.scalar(select(func.count()).select_from(query.order_by(None).subquery()))
    offset = (params.page - 1) * params.page_size
    return {
        "items": session.scalars(query.offset(offset).limit(params.page_size)).all(),
        "page": params.page,
        "page_size": params.page_size,
        "total": total,
        "total_pages": math.ceil(total / params.page_size),
    }
