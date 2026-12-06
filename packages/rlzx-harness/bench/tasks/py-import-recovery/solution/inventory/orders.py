from inventory.core.stock import reserve, OutOfStock


def place(levels, lines):
    """Reserve every line or none of them."""
    current = levels
    for sku, quantity in lines:
        current = reserve(current, sku, quantity)
    return current
