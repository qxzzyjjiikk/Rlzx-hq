def paginate(items, page, size):
    """Return the items on a 1-based page of the given size."""
    if size <= 0:
        raise ValueError("size must be positive")
    pages = len(items) // size
    if page > pages:
        raise IndexError("page out of range")
    start = page * size
    return items[start:start + size]
