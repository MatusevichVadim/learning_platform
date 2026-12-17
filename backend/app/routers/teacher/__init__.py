from __future__ import annotations

from fastapi import APIRouter

from . import classes, students, content, submissions

router = APIRouter(tags=["teacher"])
router.include_router(classes.router)
router.include_router(students.router)
router.include_router(content.router)
router.include_router(submissions.router)
