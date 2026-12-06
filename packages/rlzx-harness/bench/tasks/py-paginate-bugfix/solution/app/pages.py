def paginate(items, page, size):
    """Return the items on a 1-based page of the given size."""
    if size <= 0:
        raise ValueError("size must be positive")
    if page < 1:
        raise ValueError("page must be at least 1")
    start = (page - 1) * size
    return items[start:start + size]
