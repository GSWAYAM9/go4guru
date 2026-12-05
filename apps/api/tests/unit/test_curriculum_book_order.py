"""Books in the curriculum tree are listed class by class, subject by subject, Part 1 first."""

from types import SimpleNamespace
from uuid import uuid4

from src.modules.curriculum.service import _book_sort_key


def _grade(n):
    return SimpleNamespace(id=uuid4(), number=n)


def _subject(code, name):
    return SimpleNamespace(id=uuid4(), code=code, name=name)


def test_books_sort_by_class_then_subject_then_part():
    g7, g11, g12 = _grade(7), _grade(11), _grade(12)
    phy = _subject("PHY", "Physics")
    bio = _subject("BIO", "Biology")
    mat = _subject("MAT", "Mathematics")
    grades = {g.id: g for g in (g7, g11, g12)}
    subjects = {s.id: s for s in (phy, bio, mat)}

    def book(title, g, s):
        return SimpleNamespace(title=title, grade_id=g.id, subject_id=s.id)

    books = [
        book("NCERT Biology Class 11", g11, bio),
        book("NCERT Physics Class 12", g12, phy),
        book("NCERT Mathematics Class 7 - Part 10", g7, mat),
        book("NCERT Physics Class 11", g11, phy),
        book("NCERT Mathematics Class 7 - Part 2", g7, mat),
        book("NCERT Mathematics Class 11", g11, mat),
    ]
    books.sort(key=lambda b: _book_sort_key(b, grades, subjects))
    assert [b.title for b in books] == [
        "NCERT Mathematics Class 7 - Part 2",
        "NCERT Mathematics Class 7 - Part 10",
        "NCERT Physics Class 11",
        "NCERT Mathematics Class 11",
        "NCERT Biology Class 11",
        "NCERT Physics Class 12",
    ]


def test_unknown_subject_goes_after_known_subjects():
    g = _grade(10)
    sci, eng = _subject("SCI", "Science"), _subject("ENG", "English")
    grades, subjects = {g.id: g}, {sci.id: sci, eng.id: eng}
    a = SimpleNamespace(title="English Book", grade_id=g.id, subject_id=eng.id)
    b = SimpleNamespace(title="Science Book", grade_id=g.id, subject_id=sci.id)
    ordered = sorted([a, b], key=lambda x: _book_sort_key(x, grades, subjects))
    assert ordered == [b, a]
