import pytest
from inventory.orders import place
from inventory.core.stock import OutOfStock


def test_place_reserves_all_lines():
    assert place({"a": 3, "b": 1}, [("a", 2), ("b", 1)]) == {"a": 1, "b": 0}


def test_place_is_all_or_nothing():
    levels = {"a": 3, "b": 0}
    with pytest.raises(OutOfStock):
        place(levels, [("a", 2), ("b", 1)])
    assert levels == {"a": 3, "b": 0}
