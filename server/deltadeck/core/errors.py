"""The shared HTTP error type: modules raise a subclass of HttpError with the status to answer and
a user-facing detail; a route either catches it or lets the app's handler turn it into
{"detail": ...} with that status."""


class HttpError(Exception):
    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status = status
        self.detail = detail
