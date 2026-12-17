from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, asc, desc, insert, delete
from sqlalchemy.orm import Session

from ...access import get_user_language_ids
from ...auth import get_password_hash
from ...deps import get_current_teacher, get_db
from ...models import User, Language, user_languages
from ...schemas import UserOut, UserCreate, TeacherStudentOut, UserLanguageAssign, UserLanguageOut
from ...stats import build_user_card

from .common import _get_teacher_class_list, _get_managed_student

router = APIRouter()


@router.get("/students", response_model=list[TeacherStudentOut])
def list_students(
    search: str = "",
    sort_by: str = "username",
    order: str = "asc",
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    classes = _get_teacher_class_list(current_user, db)
    if not classes:
        return []

    stmt = select(User).where(User.user_class.in_(classes), User.role == "user")

    if search:
        needle = search.casefold()
        users_all = db.execute(stmt).scalars().all()
        filtered = [
            u for u in users_all
            if needle in (u.username or "").casefold()
            or needle in (u.full_name or "").casefold()
        ]
        reverse = order != "asc"
        key_map = {
            "id": lambda u: u.id,
            "username": lambda u: (u.username or "").casefold(),
            "full_name": lambda u: (u.full_name or "").casefold(),
            "user_class": lambda u: (u.user_class or "").casefold(),
            "created_at": lambda u: u.created_at,
        }
        filtered.sort(key=key_map.get(sort_by, key_map["username"]), reverse=reverse)
        return filtered

    sort_columns = {
        "id": User.id,
        "username": User.username,
        "full_name": User.full_name,
        "user_class": User.user_class,
        "rating": (User.rating + User.rating_bonus),
    }
    column = sort_columns.get(sort_by, User.username)
    if order == "desc":
        stmt = stmt.order_by(desc(column))
    else:
        stmt = stmt.order_by(asc(column))

    return db.execute(stmt).scalars().all()


@router.post("/students", response_model=UserOut)
def create_student(
    payload: UserCreate,
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    classes = _get_teacher_class_list(current_user, db)
    if not classes:
        raise HTTPException(status_code=403, detail="No classes assigned to this teacher")

    # The student must be assigned to one of the teacher's classes
    if not payload.user_class or payload.user_class not in classes:
        raise HTTPException(status_code=403, detail="Student must be assigned to one of your classes")

    # Teachers can only create regular users, not admins or other teachers
    if payload.role not in ("user",):
        raise HTTPException(status_code=403, detail="Teachers can only create student accounts")

    existing = db.execute(select(User).where(User.username == payload.username)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    hashed_password = get_password_hash(payload.password)
    user = User(
        username=payload.username,
        hashed_password=hashed_password,
        full_name=payload.full_name,
        role="user",
        user_class=payload.user_class,
    )
    db.add(user)
    db.flush()
    return user


@router.get("/students/{student_id}/card")
def get_student_card(
    student_id: int,
    search: str = "",
    sort_by: str = "created_at",
    order: str = "desc",
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    classes = _get_teacher_class_list(current_user, db)
    student = db.get(User, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    if student.role != "user" or student.user_class not in classes:
        raise HTTPException(status_code=403, detail="Access denied to this student")

    # Один расчёт на все роли: см. app/stats.py. Карточка показывает те же
    # языки, что доступны ученику, — иначе «начато уроков» занижается.
    language_ids = get_user_language_ids(db, student)
    return build_user_card(
        db,
        student,
        language_ids=language_ids,
        search=search,
        sort_by=sort_by,
        order=order,
    )


@router.put("/students/{student_id}")
def update_student(
    student_id: int,
    payload: dict,
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    classes = _get_teacher_class_list(current_user, db)
    student = db.get(User, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    if student.role != "user" or student.user_class not in classes:
        raise HTTPException(status_code=403, detail="Access denied to this student")

    # Teachers can only change name, surname (full_name), and password
    if "full_name" in payload:
        student.full_name = payload["full_name"]
    if "password" in payload:
        if len(payload["password"]) < 4:
            raise HTTPException(status_code=400, detail="Password must be at least 4 characters")
        student.hashed_password = get_password_hash(payload["password"])

    db.flush()
    return {"status": "updated", "id": student_id}


@router.put("/students/{student_id}/reset-password")
def reset_student_password(
    student_id: int,
    payload: dict,
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    classes = _get_teacher_class_list(current_user, db)
    student = db.get(User, student_id)
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    if student.role != "user" or student.user_class not in classes:
        raise HTTPException(status_code=403, detail="Access denied to this student")

    password = payload.get("password", "")
    if len(password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters")
    student.hashed_password = get_password_hash(password)
    db.flush()
    return {"status": "password_reset", "id": student_id}


@router.get("/students/{student_id}/languages", response_model=UserLanguageOut)
def get_student_languages(
    student_id: int,
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    _get_managed_student(current_user, student_id, db)
    language_ids = list(
        db.execute(
            select(user_languages.c.language_id)
            .where(user_languages.c.user_id == student_id)
            .order_by(user_languages.c.language_id)
        )
        .scalars()
        .all()
    )
    return UserLanguageOut(user_id=student_id, language_ids=language_ids)


@router.put("/students/{student_id}/languages", response_model=UserLanguageOut)
def set_student_languages(
    student_id: int,
    payload: UserLanguageAssign,
    current_user: User = Depends(get_current_teacher),
    db: Session = Depends(get_db),
):
    _get_managed_student(current_user, student_id, db)

    language_ids = list(dict.fromkeys(payload.language_ids))
    if language_ids:
        existing = db.execute(select(Language.id).where(Language.id.in_(language_ids))).scalars().all()
        missing = set(language_ids) - set(existing)
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"Unknown language ids: {', '.join(sorted(missing))}",
            )

    db.execute(delete(user_languages).where(user_languages.c.user_id == student_id))
    for language_id in language_ids:
        db.execute(insert(user_languages).values(user_id=student_id, language_id=language_id))
    db.flush()
    return UserLanguageOut(user_id=student_id, language_ids=language_ids)
