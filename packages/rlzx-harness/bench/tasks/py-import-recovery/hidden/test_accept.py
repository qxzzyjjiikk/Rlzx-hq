import pytest
from inventory.orders import place
from inventory.core.stock import OutOfStock, reserve


def test_reserve_does_not_mutate():
    levels = {"a": 2}
    assert reserve(levels, "a", 1) == {"a": 1}
    assert levels == {"a": 2}


def test_place_all_lines():
    assert place({"a": 3, "b": 1}, [("a", 2), ("b", 1)]) == {"a": 1, "b": 0}


def test_place_unknown_sku_raises():
    with pytest.raises(OutOfStock):
        place({"a": 1}, [("z", 1)])
