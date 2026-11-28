"""의존성 조립: Session → Repository → Service.

라우터는 Depends(get_memo_service) 한 줄로 완성된 서비스를 받는다.
"""

from fastapi import Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.repositories.memo_repository import MemoRepository
from app.services.memo_service import MemoService


def get_memo_service(db: Session = Depends(get_db)) -> MemoService:
    return MemoService(MemoRepository(db))
