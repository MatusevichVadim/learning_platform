from __future__ import annotations

from fastapi import APIRouter

from . import users, user_card, classes, submissions, languages, lessons, tasks, achievements, uploads

router = APIRouter(tags=["admin"])
router.include_router(users.router, tags=["admin"])
router.include_router(user_card.router, tags=["admin"])
router.include_router(classes.router, tags=["admin"])
router.include_router(submissions.router, tags=["admin"])
router.include_router(languages.router, tags=["admin"])
router.include_router(lessons.router, tags=["admin"])
router.include_router(tasks.router, tags=["admin"])
router.include_router(achievements.router, tags=["admin"])
router.include_router(uploads.router, tags=["admin"])
