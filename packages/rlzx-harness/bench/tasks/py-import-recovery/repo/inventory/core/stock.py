class OutOfStock(Exception):
    pass


def reserve(levels, sku, quantity):
    """Reserve quantity of sku, returning the new levels without changing the input."""
    have = levels.get(sku, 0)
    if quantity > have:
        raise OutOfStock(sku)
    return {**levels, sku: have - quantity}
