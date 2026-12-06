import pytest
from app.pages import paginate

items = list(range(1, 11))


def test_first_page():
    assert paginate(items, 1, 4) == [1, 2, 3, 4]


def test_last_partial_page():
    assert paginate(items, 3, 4) == [9, 10]


def test_past_the_end_is_empty():
    assert paginate(items, 4, 4) == []


def test_page_zero_rejected():
    with pytest.raises(ValueError):
        paginate(items, 0, 4)


def test_bad_size_still_rejected():
    with pytest.raises(ValueError):
        paginate(items, 1, 0)
