from django.core.paginator import Paginator, EmptyPage


def paginate(queryset, request, default_size=20, max_size=100):
    """Returns (items, meta). `page` and `page_size` come from the query string."""
    try:
        size = max(1, min(int(request.query_params.get("page_size", default_size)), max_size))
    except (TypeError, ValueError):
        size = default_size
    try:
        page_no = max(1, int(request.query_params.get("page", 1)))
    except (TypeError, ValueError):
        page_no = 1
    paginator = Paginator(queryset, size)
    try:
        page = paginator.page(page_no)
    except EmptyPage:
        page = paginator.page(paginator.num_pages)
    meta = {
        "page": page.number,
        "page_size": size,
        "total_pages": paginator.num_pages,
        "total": paginator.count,
        "has_next": page.has_next(),
        "has_previous": page.has_previous(),
    }
    return list(page.object_list), meta
