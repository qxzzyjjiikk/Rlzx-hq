from app.pages import paginate


def test_rejects_bad_size():
    import pytest
    with pytest.raises(ValueError):
        paginate([1], 1, 0)
